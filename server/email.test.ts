import { mkdtempSync, rmSync } from 'node:fs';
import { createServer as createHttpServer, type Server as HttpServer } from 'node:http';
import { createServer as createNetServer, type Server as NetServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const tempDir = mkdtempSync(join(tmpdir(), 'briefready-email-test-'));
process.env.DATA_DIR = tempDir;
process.env.ALLOW_PRIVATE_SMTP = 'true';
delete process.env.MAIL_FROM;
delete process.env.RESEND_API_KEY;
delete process.env.SMTP_HOST;

interface ReceivedMail {
  from: string;
  rcpt: string[];
  data: string;
}

function startMockSmtp(): Promise<{ server: NetServer; port: number; received: ReceivedMail[] }> {
  const received: ReceivedMail[] = [];
  const server = createNetServer((socket) => {
    let buffer = '';
    let inData = false;
    let currentFrom = '';
    let currentRcpt: string[] = [];
    let currentData = '';

    socket.write('220 localhost ESMTP Mock\r\n');

    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      while (true) {
        if (inData) {
          const endIdx = buffer.indexOf('\r\n.\r\n');
          if (endIdx === -1) break;
          currentData += buffer.slice(0, endIdx);
          buffer = buffer.slice(endIdx + 5);
          inData = false;
          received.push({ from: currentFrom, rcpt: [...currentRcpt], data: currentData });
          currentFrom = '';
          currentRcpt = [];
          currentData = '';
          socket.write('250 2.0.0 Ok: queued as mock123\r\n');
          continue;
        }

        const lineEnd = buffer.indexOf('\r\n');
        if (lineEnd === -1) break;
        const line = buffer.slice(0, lineEnd);
        buffer = buffer.slice(lineEnd + 2);
        const upper = line.toUpperCase();

        if (upper.startsWith('EHLO') || upper.startsWith('HELO')) {
          socket.write('250-localhost\r\n250 AUTH PLAIN LOGIN\r\n');
        } else if (upper.startsWith('AUTH PLAIN')) {
          socket.write('235 2.7.0 Authentication successful\r\n');
        } else if (upper.startsWith('AUTH LOGIN')) {
          socket.write('334 VXNlcm5hbWU6\r\n');
        } else if (upper.startsWith('MAIL FROM:')) {
          currentFrom = line.slice(10).trim();
          currentRcpt = [];
          currentData = '';
          socket.write('250 2.1.0 Ok\r\n');
        } else if (upper.startsWith('RCPT TO:')) {
          currentRcpt.push(line.slice(8).trim());
          socket.write('250 2.1.5 Ok\r\n');
        } else if (upper === 'DATA') {
          inData = true;
          socket.write('354 End data with <CR><LF>.<CR><LF>\r\n');
        } else if (upper === 'QUIT') {
          socket.write('221 2.0.0 Bye\r\n');
          socket.end();
        } else if (upper === 'NOOP' || upper === 'RSET') {
          socket.write('250 2.0.0 Ok\r\n');
        } else {
          // Username/password steps for AUTH LOGIN
          if (line.length > 0 && !line.includes(' ')) {
            socket.write(line.includes('=') ? '235 2.7.0 Authentication successful\r\n' : '334 UGFzc3dvcmQ6\r\n');
          } else {
            socket.write('250 Ok\r\n');
          }
        }
      }
    });
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      resolve({ server, port, received });
    });
  });
}

describe('Email API & SMTP delivery', () => {
  let apiServer: HttpServer;
  let apiBase = '';
  let smtpServer: NetServer;
  let smtpPort = 0;
  let received: ReceivedMail[] = [];
  let cookie = '';

  beforeAll(async () => {
    const smtp = await startMockSmtp();
    smtpServer = smtp.server;
    smtpPort = smtp.port;
    received = smtp.received;

    const { app } = await import('./index.ts');
    apiServer = createHttpServer(app);
    await new Promise<void>((resolve) => {
      apiServer.listen(0, '127.0.0.1', () => {
        const addr = apiServer.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        apiBase = `http://127.0.0.1:${port}/api`;
        resolve();
      });
    });

    const reg = await fetch(`${apiBase}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Jordan Ellis',
        email: 'jordan@studio.test',
        password: 'CorrectHorse9!',
        acceptedTerms: true,
      }),
    });
    expect(reg.status).toBe(201);
    cookie = reg.headers.get('set-cookie')?.split(';')[0] ?? '';
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => apiServer.close(() => resolve()));
    await new Promise<void>((resolve) => smtpServer.close(() => resolve()));
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('rejects unreachable SMTP credentials on PUT /api/email/config', async () => {
    const badRes = await fetch(`${apiBase}/email/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        provider: 'smtp',
        from: 'Jordan Ellis <jordan@studio.test>',
        smtpHost: '127.0.0.1',
        smtpPort: 1,
        smtpSecure: false,
        smtpUser: 'jordan@studio.test',
        smtpPass: 'wrong-password',
      }),
    });
    expect(badRes.status).toBe(400);
    const statusAfter = await fetch(`${apiBase}/email/status`, { headers: { Cookie: cookie } });
    expect((await statusAfter.json()).configured).toBe(false);
  });

  it('configures user SMTP, tests delivery, saves a draft and sends it immediately', async () => {
    const statusBefore = await fetch(`${apiBase}/email/status`, { headers: { Cookie: cookie } });
    expect(await statusBefore.json()).toMatchObject({ configured: false, provider: null });

    const saveConfig = await fetch(`${apiBase}/email/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        provider: 'smtp',
        from: 'Jordan Ellis <jordan@studio.test>',
        smtpHost: '127.0.0.1',
        smtpPort,
        smtpSecure: false,
        smtpUser: 'jordan@studio.test',
        smtpPass: 'app-password-secret',
      }),
    });
    expect(saveConfig.status).toBe(200);
    const savedPayload = await saveConfig.json();
    expect(savedPayload.active).toMatchObject({ configured: true, provider: 'smtp', source: 'user' });
    expect(savedPayload.saved.hasSmtpPass).toBe(true);
    expect(JSON.stringify(savedPayload)).not.toContain('app-password-secret');

    const configView = await fetch(`${apiBase}/email/config`, { headers: { Cookie: cookie } });
    const configJson = await configView.json();
    expect(JSON.stringify(configJson)).not.toContain('app-password-secret');

    const testRes = await fetch(`${apiBase}/email/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({}),
    });
    expect(testRes.status).toBe(200);
    expect(received.length).toBe(1);
    expect(received[0].rcpt.some((r) => r.includes('jordan@studio.test'))).toBe(true);

    const briefRes = await fetch(`${apiBase}/briefs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        title: 'Northline store',
        originalRequest: 'Need an online store.',
        briefSections: [{ id: 's1', key: 'scope', number: '01', title: 'Scope', items: ['Online store'] }],
      }),
    });
    const { brief } = await briefRes.json();

    const draftRes = await fetch(`${apiBase}/emails`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        briefId: brief.id,
        projectTitle: brief.title,
        to: 'client@company.test',
        cc: 'lead@company.test',
        subject: 'Quick questions about Northline store',
        body: 'Hi Alex,\n\nCould you confirm your target launch date and budget range?',
        attachBrief: true,
      }),
    });
    expect(draftRes.status).toBe(201);
    const { email: draft } = await draftRes.json();

    // Immediately send the saved draft (must not be blocked by a 4-second updatedAt check)
    const sendRes = await fetch(`${apiBase}/emails/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        emailId: draft.id,
        briefId: brief.id,
        projectTitle: brief.title,
        to: 'client@company.test',
        cc: 'lead@company.test',
        subject: 'Quick questions about Northline store',
        body: 'Hi Alex,\n\nCould you confirm your target launch date and budget range?',
        attachBrief: true,
      }),
    });
    expect(sendRes.status).toBe(200);
    const sendJson = await sendRes.json();
    expect(sendJson.email.status).toBe('sent');
    expect(sendJson.email.sentAt).toBeTruthy();

    expect(received.length).toBe(2);
    expect(received[1].data).toContain('PROJECT BRIEF: Northline store');
    expect(received[1].rcpt.some((r) => r.includes('client@company.test'))).toBe(true);
    expect(received[1].rcpt.some((r) => r.includes('lead@company.test'))).toBe(true);

    // Re-sending or editing a sent email must return 409
    const resendRes = await fetch(`${apiBase}/emails/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        emailId: draft.id,
        to: 'client@company.test',
        subject: 'Quick questions about Northline store',
        body: 'Hi Alex,\n\nCould you confirm your target launch date and budget range?',
      }),
    });
    expect(resendRes.status).toBe(409);

    const disconnectRes = await fetch(`${apiBase}/email/config`, {
      method: 'DELETE',
      headers: { Cookie: cookie },
    });
    expect(disconnectRes.status).toBe(200);
    expect((await disconnectRes.json()).active.configured).toBe(false);
  });
});
