import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer as createHttpServer, type Server as HttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { decryptSecret, encryptSecret, sanitizeJsonValue, validateExternalHost } from './security.ts';

const tempDir = mkdtempSync(join(tmpdir(), 'briefready-security-test-'));
process.env.DATA_DIR = tempDir;

describe('Security & source-protection controls', () => {
  let apiServer: HttpServer;
  let baseUrl = '';
  let cookie = '';

  beforeAll(async () => {
    delete process.env.ALLOW_PRIVATE_SMTP;
    const { app } = await import('./index.ts');
    apiServer = createHttpServer(app);
    await new Promise<void>((resolveListen) => {
      apiServer.listen(0, '127.0.0.1', () => {
        const addr = apiServer.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        baseUrl = `http://127.0.0.1:${port}`;
        resolveListen();
      });
    });

    const reg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Security Tester',
        email: 'sec@studio.test',
        password: 'StrongPassword99!',
        acceptedTerms: true,
      }),
    });
    expect(reg.status).toBe(201);
    cookie = reg.headers.get('set-cookie')?.split(';')[0] ?? '';
  }, 30000);

  afterAll(async () => {
    if (apiServer) {
      await new Promise<void>((resolveClose) => apiServer.close(() => resolveClose()));
    }
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('sets strict security headers and omits X-Powered-By', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    expect(res.headers.get('x-powered-by')).toBeNull();
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-frame-options')).toBe('DENY');
    expect(res.headers.get('cross-origin-opener-policy')).toBe('same-origin');
    expect(res.headers.get('cross-origin-resource-policy')).toBe('same-origin');
    expect(res.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");

    const pageRes = await fetch(`${baseUrl}/`);
    const pageCsp = pageRes.headers.get('content-security-policy') ?? '';
    expect(pageCsp).toContain("script-src 'self'");
    expect(pageCsp).not.toContain("script-src 'self' 'unsafe-inline'");
  });

  it('returns 404 when probing dotfiles, server files, source files, or source maps', async () => {
    const probes = [
      '/.env',
      '/.git/config',
      '/server/index.ts',
      '/server/data/briefready.json',
      '/src/App.tsx',
      '/package.json',
      '/vercel.json',
      '/render.yaml',
      '/README.md',
      '/start-briefready.bat',
      '/assets/index.js.map',
    ];
    for (const path of probes) {
      const res = await fetch(`${baseUrl}${path}`);
      expect(res.status, `expected 404 for ${path}`).toBe(404);
    }
  });

  it('blocks CSRF cross-site requests and non-JSON mutation payloads', async () => {
    const crossOrigin = await fetch(`${baseUrl}/api/briefs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil.example',
        Cookie: cookie,
      },
      body: JSON.stringify({ title: 'Injected' }),
    });
    expect(crossOrigin.status).toBe(403);

    const crossFetch = await fetch(`${baseUrl}/api/briefs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Sec-Fetch-Site': 'cross-site',
        Cookie: cookie,
      },
      body: JSON.stringify({ title: 'Injected' }),
    });
    expect(crossFetch.status).toBe(403);

    const formPost = await fetch(`${baseUrl}/api/briefs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: cookie,
      },
      body: 'title=Injected',
    });
    expect(formPost.status).toBe(415);
  });

  it('handles malformed cookie encoding and invalid JSON without 500 crashes', async () => {
    const badCookie = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: 'br_session=%E0%A4%A' },
    });
    expect(badCookie.status).toBe(401);

    const badJson = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"broken":',
    });
    expect(badJson.status).toBe(400);
  });

  it('blocks SSRF targets in SMTP configuration', async () => {
    const blockedHosts = ['127.0.0.1', 'localhost', '169.254.169.254', '10.0.0.5', '[::1]', 'mail.internal'];
    for (const host of blockedHosts) {
      const check = await validateExternalHost(host);
      expect(check.ok, `expected host ${host} to be rejected`).toBe(false);
    }

    const res = await fetch(`${baseUrl}/api/email/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        provider: 'smtp',
        from: 'sec@studio.test',
        smtpHost: '169.254.169.254',
        smtpPort: 25,
        smtpUser: 'user',
        smtpPass: 'secret',
      }),
    });
    expect(res.status).toBe(400);
  });

  it('encrypts secrets at rest and strips prototype pollution keys', async () => {
    const secret = 're_test_super_secret_key_12345';
    const encrypted = encryptSecret(secret);
    expect(encrypted.startsWith('enc:v1:')).toBe(true);
    expect(encrypted).not.toContain(secret);
    expect(decryptSecret(encrypted)).toBe(secret);

    const saveRes = await fetch(`${baseUrl}/api/email/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        provider: 'resend',
        from: 'sec@studio.test',
        resendApiKey: secret,
      }),
    });
    expect(saveRes.status).toBe(200);

    const dbRaw = readFileSync(resolve(tempDir, 'briefready.json'), 'utf8');
    expect(dbRaw).not.toContain(secret);
    expect(dbRaw).toContain('enc:v1:');

    const polluted = sanitizeJsonValue(JSON.parse('{"ok":true,"__proto__":{"polluted":true},"constructor":{"bad":1}}')) as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(polluted, '__proto__')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(polluted, 'constructor')).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('validates profile links and saves safe phone/social fields', async () => {
    const badGithub = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        name: 'Security Tester',
        email: 'sec@studio.test',
        github: 'javascript:alert(1)',
      }),
    });
    expect(badGithub.status).toBe(400);

    const badLinkedin = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        name: 'Security Tester',
        email: 'sec@studio.test',
        linkedin: 'https://evil.example/in/bob',
      }),
    });
    expect(badLinkedin.status).toBe(400);

    const badPortfolio = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        name: 'Security Tester',
        email: 'sec@studio.test',
        portfolio: 'javascript:alert(1)',
      }),
    });
    expect(badPortfolio.status).toBe(400);

    const badAvatarSvg = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        name: 'Security Tester',
        email: 'sec@studio.test',
        avatarPhoto: 'data:image/svg+xml;base64,PHN2Zz48c2NyaXB0Lz48L3N2Zz4=',
      }),
    });
    expect(badAvatarSvg.status).toBe(400);

    const samplePng =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const goodProfile = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        name: 'Security Tester',
        email: 'sec@studio.test',
        phone: '+1 555 0100',
        github: 'octocat',
        linkedin: 'security-tester',
        portfolio: 'jordan.design',
        portfolioName: 'Jordan Studio',
        avatarPhoto: samplePng,
        cardPrompts: ['Product engineer', 'Book discovery call', 'Weekdays 9-5', 'Fourth ignored prompt'],
      }),
    });
    expect(goodProfile.status).toBe(200);
    const json = await goodProfile.json();
    expect(json.user).toMatchObject({
      phone: '+1 555 0100',
      github: 'https://github.com/octocat',
      linkedin: 'https://linkedin.com/in/security-tester',
      portfolio: 'https://jordan.design',
      portfolioName: 'Jordan Studio',
      avatarPhoto: samplePng,
      cardPrompts: ['Product engineer', 'Book discovery call', 'Weekdays 9-5'],
    });
  });

  it('encrypts/hashes calendar feed tokens at rest and sanitizes malformed timeline dates', async () => {
    const calRes = await fetch(`${baseUrl}/api/calendar/status`, {
      headers: { Cookie: cookie },
    });
    expect(calRes.status).toBe(200);
    const { feedUrl } = await calRes.json();
    expect(feedUrl).toContain('/api/calendar/feed/');
    const rawFeedToken = new URL(feedUrl).pathname.split('/').pop()!.replace(/\.ics$/, '');

    const dbRaw = readFileSync(resolve(tempDir, 'briefready.json'), 'utf8');
    expect(dbRaw).not.toContain(rawFeedToken);
    expect(dbRaw).toContain('calendarFeedTokenHash');
    expect(dbRaw).toContain('encryptedCalendarFeedToken');

    const tlGen = await fetch(`${baseUrl}/api/timelines/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ projectTitle: 'Resilience Test Project' }),
    });
    expect(tlGen.status).toBe(201);
    const { timeline } = await tlGen.json();

    const malformedPatch = await fetch(`${baseUrl}/api/timelines/${timeline.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        phases: [
          {
            id: 'ph-1',
            number: '01',
            title: 'Corrupted Date Test',
            milestoneTitle: 'Safe Milestone',
            targetDate: 'not-a-valid-date\r\nINJECTED:LINE',
            summary: 'Check ICS safety',
            tasks: [{ id: 't1', title: 'Bad Task', owner: 'Developer', dueDate: '2026-99-99', reminderMinutes: -50 }],
          },
        ],
      }),
    });
    expect(malformedPatch.status).toBe(200);

    const icsRes = await fetch(`${baseUrl}/api/timelines/${timeline.id}/ics`, {
      headers: { Cookie: cookie },
    });
    expect(icsRes.status).toBe(200);
    const icsBody = await icsRes.text();
    expect(icsBody).toContain('BEGIN:VCALENDAR');
    expect(icsBody).not.toContain('not-a-valid-date');
    expect(icsBody).not.toContain('INJECTED:LINE');
    expect(icsBody).not.toContain('20269999');
  });

  it('supports change-password validation, keeps current session active, and verifies new password sign-in', async () => {
    const wrongCurrent = await fetch(`${baseUrl}/api/auth/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        currentPassword: 'WrongPassword1!',
        newPassword: 'BrandNewPassword99!',
      }),
    });
    expect(wrongCurrent.status).toBe(401);

    const changed = await fetch(`${baseUrl}/api/auth/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        currentPassword: 'StrongPassword99!',
        newPassword: 'BrandNewPassword99!',
      }),
    });
    expect(changed.status).toBe(200);

    // Current session stays valid
    const meRes = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: cookie } });
    expect(meRes.status).toBe(200);

    // Old password rejected, new password succeeds (including localhost <-> 127.0.0.1 loopback origin)
    const oldLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'sec@studio.test', password: 'StrongPassword99!' }),
    });
    expect(oldLogin.status).toBe(401);

    const newLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5174' },
      body: JSON.stringify({ email: 'sec@studio.test', password: 'BrandNewPassword99!', remember: true }),
    });
    expect(newLogin.status).toBe(200);
    cookie = newLogin.headers.get('set-cookie')?.split(';')[0] ?? cookie;
  });

  it('rejects crafted email delimiter characters and oversized recipient lists', async () => {
    const { isValidEmail, isValidEmailList, parseEmailList } = await import('./security.ts');
    expect(isValidEmail('valid.client@studio.com')).toBe(true);
    expect(isValidEmail('bad;group@studio.com')).toBe(false);
    expect(isValidEmail('bad<angle>@studio.com')).toBe(false);
    expect(isValidEmail('bad(comment)@studio.com')).toBe(false);
    expect(isValidEmail('bad"quote"@studio.com')).toBe(false);
    expect(isValidEmailList('client@studio.com, bad;angle@studio.com')).toBe(false);

    const many = Array.from({ length: 40 }, (_, idx) => `u${idx}@studio.com`).join(', ');
    expect(parseEmailList(many)).toHaveLength(25);
  });
});
