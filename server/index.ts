import { randomInt, timingSafeEqual } from 'node:crypto';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { db, mutate, newId, syncDb } from './db.js';
import type { BriefRecord, DbShape, EmailRecord, UserMailConfig, UserRecord } from './db.js';
import { loadEnv } from './env.js';
import { mailConfig, sendMail, verifySmtpConfig } from './mailer.js';
import {
  MAX_PASSWORD_LENGTH,
  cleanText,
  encryptSecret,
  hashPassword,
  hashToken,
  isValidEmail,
  isValidEmailList,
  isValidSenderAddress,
  parseEmailList,
  randomToken,
  rateLimit,
  sanitizeJsonValue,
  stripHeaderControlChars,
  validateExternalHost,
  verifyPassword,
} from './security.js';

loadEnv();

export const app = express();
app.disable('x-powered-by');
const TRUST_PROXY =
  process.env.TRUST_PROXY === 'true' ||
  process.env.TRUST_PROXY === '1' ||
  process.env.VERCEL === '1' ||
  process.env.RENDER === 'true';
if (TRUST_PROXY) {
  app.set('trust proxy', 1);
}
app.use(express.json({ limit: '1mb' }));

const COOKIE = 'br_session';
const configuredPort = Number(process.env.PORT);
const PORT = Number.isFinite(configuredPort) && configuredPort > 0 ? configuredPort : 8787;
const HOST = process.env.HOST?.trim() || '0.0.0.0';

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  if (!TRUST_PROXY) return false;
  const proto = String(req.headers['x-forwarded-proto'] ?? '').split(',')[0].trim().toLowerCase();
  return proto === 'https';
}

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  if (req.path === '/api' || req.path.startsWith('/api/')) {
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  } else {
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
    );
  }
  if (isHttpsRequest(req)) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    if (!key) continue;
    const rawVal = part.slice(eq + 1).trim();
    try {
      out[key] = decodeURIComponent(rawVal);
    } catch {
      out[key] = rawVal;
    }
  }
  return out;
}

function setSessionCookie(req: Request, res: Response, token: string, duration: number | 'indefinite') {
  const secure = isHttpsRequest(req);
  const maxAge = duration === 'indefinite' ? 400 * 86400 : duration * 86400;
  res.setHeader(
    'Set-Cookie',
    `${COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${
      secure ? '; Secure' : ''
    }`,
  );
}

function clearSessionCookie(req: Request, res: Response) {
  const secure = isHttpsRequest(req);
  res.setHeader(
    'Set-Cookie',
    `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`,
  );
}

function originIsAllowed(req: Request): boolean {
  const secFetchSite = String(req.headers['sec-fetch-site'] ?? '').toLowerCase();
  if (secFetchSite === 'cross-site') return false;

  const allowedHost = (() => {
    try {
      return process.env.APP_ORIGIN ? new URL(process.env.APP_ORIGIN).host : null;
    } catch {
      return null;
    }
  })();

  const matchesAllowedHost = (candidateHost: string) =>
    candidateHost === req.headers.host || (allowedHost ? candidateHost === allowedHost : false);

  const origin = req.headers.origin;
  if (origin) {
    try {
      return matchesAllowedHost(new URL(origin).host);
    } catch {
      return false;
    }
  }

  const referer = req.headers.referer;
  if (referer) {
    try {
      return matchesAllowedHost(new URL(referer).host);
    } catch {
      return false;
    }
  }

  return true;
}

app.use('/api', async (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    if (!originIsAllowed(req)) {
      res.status(403).json({ error: 'Request origin is not allowed.' });
      return;
    }
    const contentType = req.headers['content-type'];
    if (contentType && !req.is('application/json')) {
      res.status(415).json({ error: 'Requests must use application/json.' });
      return;
    }
  }
  await syncDb();
  next();
});

interface AuthedRequest extends Request {
  user?: { id: string; name: string; email: string };
}

async function findUserBySession(req: Request) {
  const token = parseCookies(req.headers.cookie)[COOKIE];
  if (!token || token.length > 200) return null;
  const hashed = hashToken(token);
  const state = db();
  const session = state.sessions.find((s) => s.tokenHash === hashed);
  if (!session) return null;
  if (!session.persistent && new Date(session.expiresAt).getTime() < Date.now()) {
    await mutate((s) => {
      s.sessions = s.sessions.filter((item) => item.tokenHash !== hashed);
    });
    return null;
  }
  const user = state.users.find((u) => u.id === session.userId);
  if (!user) return null;
  return { id: user.id, name: user.name, email: user.email, persistent: Boolean(session.persistent), token };
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const user = await findUserBySession(req);
  if (!user) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  req.user = { id: user.id, name: user.name, email: user.email };
  next();
}

function publicUser(user: UserRecord) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone ?? '',
    github: user.github ?? '',
    linkedin: user.linkedin ?? '',
    portfolio: user.portfolio ?? '',
    portfolioName: user.portfolioName ?? '',
    twoFactorEnabled: Boolean(user.twoFactorEnabled),
    createdAt: user.createdAt,
  };
}

function appendUserSession(state: DbShape, userId: string, token: string, duration: number | 'indefinite') {
  const now = Date.now();
  state.sessions = state.sessions.filter((s) => s.persistent || new Date(s.expiresAt).getTime() > now);
  const userSessions = state.sessions.filter((s) => s.userId === userId);
  if (userSessions.length >= 10) {
    const oldestHash = userSessions[0]?.tokenHash;
    state.sessions = state.sessions.filter((s) => s.tokenHash !== oldestHash);
  }
  const persistent = duration === 'indefinite';
  state.sessions.push({
    tokenHash: hashToken(token),
    userId,
    createdAt: new Date().toISOString(),
    expiresAt: persistent ? '2099-12-31T23:59:59.000Z' : new Date(now + duration * 86400_000).toISOString(),
    persistent,
  });
}

function maskEmailAddress(email: string): string {
  const [local = '', domain = ''] = email.split('@');
  if (!domain) return email;
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}***@${domain}`;
}

function normalizeSocialLink(raw: unknown, kind: 'github' | 'linkedin'): { ok: true; value: string } | { ok: false; error: string } {
  const value = cleanText(raw, 200).trim();
  if (!value) return { ok: true, value: '' };
  if (/^(?:javascript|data|vbscript):/i.test(value)) {
    return { ok: false, error: `Enter a valid ${kind === 'github' ? 'GitHub' : 'LinkedIn'} username or https:// URL.` };
  }
  if (/^https?:\/\//i.test(value)) {
    try {
      const parsed = new URL(value);
      const host = parsed.hostname.toLowerCase();
      const validHost =
        kind === 'github'
          ? host === 'github.com' || host === 'www.github.com'
          : host === 'linkedin.com' || host.endsWith('.linkedin.com');
      if (!validHost) {
        return { ok: false, error: `Please enter a ${kind === 'github' ? 'github.com' : 'linkedin.com'} link or handle.` };
      }
      return { ok: true, value: `https://${host}${parsed.pathname}${parsed.search}`.replace(/\/+$/, '') };
    } catch {
      return { ok: false, error: `Enter a valid ${kind === 'github' ? 'GitHub' : 'LinkedIn'} URL.` };
    }
  }
  const handle = value.replace(/^@+/, '').replace(/^\/+|\/+$/g, '');
  if (!/^[a-zA-Z0-9._/-]{1,100}$/.test(handle)) {
    return { ok: false, error: `Enter a valid ${kind === 'github' ? 'GitHub' : 'LinkedIn'} username or URL.` };
  }
  if (kind === 'github') {
    return { ok: true, value: `https://github.com/${handle.replace(/^github\.com\//i, '')}` };
  }
  const stripped = handle.replace(/^(?:www\.)?linkedin\.com\//i, '').replace(/^in\//i, '');
  return { ok: true, value: `https://linkedin.com/in/${stripped}` };
}

function normalizePortfolioUrl(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  const value = cleanText(raw, 300).trim();
  if (!value) return { ok: true, value: '' };
  if (/^(?:javascript|data|vbscript):/i.test(value) || /\s/.test(value)) {
    return { ok: false, error: 'Enter a valid portfolio website URL (for example https://yoursite.com).' };
  }
  const candidate = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.toLowerCase();
    if (
      (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') ||
      !host ||
      !host.includes('.') ||
      parsed.username ||
      parsed.password
    ) {
      return { ok: false, error: 'Enter a valid public portfolio website URL (for example https://yoursite.com).' };
    }
    return { ok: true, value: parsed.toString().replace(/\/+$/, '') };
  } catch {
    return { ok: false, error: 'Enter a valid portfolio website URL (for example https://yoursite.com).' };
  }
}

function constantTimeHexMatch(aHex: string, bHex: string): boolean {
  try {
    const a = Buffer.from(aHex, 'hex');
    const b = Buffer.from(bHex, 'hex');
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ auth */

app.post('/api/auth/register', async (req, res) => {
  if (!rateLimit(`register:${req.ip}`, 8, 10 * 60_000)) {
    res.status(429).json({ error: 'Too many attempts. Please try again in a few minutes.' });
    return;
  }
  const name = cleanText(req.body?.name, 120).trim();
  const email = cleanText(req.body?.email, 320).trim().toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const acceptedTerms = Boolean(req.body?.acceptedTerms);

  if (name.length < 2) {
    res.status(400).json({ error: 'Please enter your full name.' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Your password needs at least 8 characters.' });
    return;
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    res.status(400).json({ error: 'Your password is too long.' });
    return;
  }
  if (!acceptedTerms) {
    res.status(400).json({ error: 'Please accept the terms to create your account.' });
    return;
  }
  if (db().users.some((u) => u.email === email)) {
    res.status(409).json({ error: 'An account with this email already exists. Try signing in instead.' });
    return;
  }

  const { salt, hash } = hashPassword(password);
  const user = {
    id: newId('usr'),
    name,
    email,
    passwordHash: hash,
    salt,
    createdAt: new Date().toISOString(),
  };
  const token = randomToken();
  await mutate((state) => {
    state.users.push(user);
    appendUserSession(state, user.id, token, 30);
  });
  setSessionCookie(req, res, token, 30);
  res.status(201).json({ user: publicUser(user) });
});

app.post('/api/auth/login', async (req, res) => {
  if (!rateLimit(`login:${req.ip}`, 12, 10 * 60_000)) {
    res.status(429).json({ error: 'Too many sign-in attempts. Please wait a few minutes.' });
    return;
  }
  const email = cleanText(req.body?.email, 320).trim().toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const remember = Boolean(req.body?.remember);

  const user = db().users.find((u) => u.email === email);
  if (!user || !verifyPassword(password, user.salt, user.passwordHash)) {
    res.status(401).json({ error: 'Email or password is incorrect.' });
    return;
  }

  if (user.twoFactorEnabled) {
    const config = mailConfig(user.mailConfig);
    if (!config.configured) {
      res.status(503).json({
        error: 'Email delivery is not configured to send your 2-factor verification code.',
      });
      return;
    }
    const code = String(randomInt(100000, 1000000));
    const challengeToken = randomToken();
    const tokenHash = hashToken(challengeToken);
    const codeHash = hashToken(`${challengeToken}:${code}`);
    const expiresAt = new Date(Date.now() + 10 * 60_000).toISOString();

    await mutate((state) => {
      const now = Date.now();
      state.twoFactorChallenges = state.twoFactorChallenges.filter(
        (c) => new Date(c.expiresAt).getTime() > now && c.userId !== user.id,
      );
      state.twoFactorChallenges.push({
        tokenHash,
        userId: user.id,
        codeHash,
        remember,
        attempts: 0,
        expiresAt,
      });
    });

    const mailRes = await sendMail(
      {
        to: user.email,
        subject: 'Your BriefReady sign-in code',
        text: `Hi ${user.name},\n\nYour 6-digit BriefReady verification code is: ${code}\n\nThis code expires in 10 minutes. If you did not try to sign in, you can ignore this email and change your password.`,
      },
      user.mailConfig,
    );
    if (!mailRes.ok) {
      await mutate((state) => {
        state.twoFactorChallenges = state.twoFactorChallenges.filter((c) => c.tokenHash !== tokenHash);
      });
      res.status(502).json({
        error: mailRes.error || 'Could not send the 2-factor verification email. Please try again.',
      });
      return;
    }

    res.json({
      requiresTwoFactor: true,
      challengeToken,
      emailHint: maskEmailAddress(user.email),
    });
    return;
  }

  const token = randomToken();
  const duration: number | 'indefinite' = remember ? 'indefinite' : 1;
  await mutate((state) => {
    appendUserSession(state, user.id, token, duration);
  });
  setSessionCookie(req, res, token, duration);
  res.json({ user: publicUser(user) });
});

app.post('/api/auth/login/verify-2fa', async (req, res) => {
  if (!rateLimit(`2fa-verify:${req.ip}`, 15, 10 * 60_000)) {
    res.status(429).json({ error: 'Too many verification attempts. Please wait a few minutes.' });
    return;
  }
  const challengeToken = cleanText(req.body?.challengeToken, 200).trim();
  const code = cleanText(req.body?.code, 20).replace(/\s+/g, '');
  if (!challengeToken || !/^\d{6}$/.test(code)) {
    res.status(400).json({ error: 'Enter the 6-digit verification code from your email.' });
    return;
  }

  const tokenHash = hashToken(challengeToken);
  const challenge = db().twoFactorChallenges.find((c) => c.tokenHash === tokenHash);
  if (!challenge || new Date(challenge.expiresAt).getTime() < Date.now()) {
    await mutate((state) => {
      state.twoFactorChallenges = state.twoFactorChallenges.filter((c) => c.tokenHash !== tokenHash);
    });
    res.status(401).json({ error: 'Verification code expired. Please sign in again.' });
    return;
  }

  if (challenge.attempts >= 5) {
    await mutate((state) => {
      state.twoFactorChallenges = state.twoFactorChallenges.filter((c) => c.tokenHash !== tokenHash);
    });
    res.status(429).json({ error: 'Too many incorrect codes. Please sign in again.' });
    return;
  }

  const expectedHash = hashToken(`${challengeToken}:${code}`);
  if (!constantTimeHexMatch(expectedHash, challenge.codeHash)) {
    await mutate((state) => {
      const target = state.twoFactorChallenges.find((c) => c.tokenHash === tokenHash);
      if (target) target.attempts += 1;
    });
    res.status(401).json({ error: 'That verification code is incorrect.' });
    return;
  }

  const user = db().users.find((u) => u.id === challenge.userId);
  if (!user) {
    res.status(401).json({ error: 'Account not found. Please sign in again.' });
    return;
  }

  const sessionToken = randomToken();
  const duration: number | 'indefinite' = challenge.remember ? 'indefinite' : 1;
  await mutate((state) => {
    state.twoFactorChallenges = state.twoFactorChallenges.filter((c) => c.tokenHash !== tokenHash);
    appendUserSession(state, user.id, sessionToken, duration);
  });
  setSessionCookie(req, res, sessionToken, duration);
  res.json({ user: publicUser(user) });
});

app.post('/api/auth/login/resend-2fa', async (req, res) => {
  if (!rateLimit(`2fa-resend:${req.ip}`, 5, 10 * 60_000)) {
    res.status(429).json({ error: 'Please wait a few minutes before requesting another code.' });
    return;
  }
  const challengeToken = cleanText(req.body?.challengeToken, 200).trim();
  if (!challengeToken) {
    res.status(400).json({ error: 'Verification session expired. Please sign in again.' });
    return;
  }
  const tokenHash = hashToken(challengeToken);
  const challenge = db().twoFactorChallenges.find((c) => c.tokenHash === tokenHash);
  if (!challenge || new Date(challenge.expiresAt).getTime() < Date.now()) {
    res.status(401).json({ error: 'Verification session expired. Please sign in again.' });
    return;
  }
  const user = db().users.find((u) => u.id === challenge.userId);
  if (!user) {
    res.status(401).json({ error: 'Account not found.' });
    return;
  }

  const code = String(randomInt(100000, 1000000));
  const codeHash = hashToken(`${challengeToken}:${code}`);
  const expiresAt = new Date(Date.now() + 10 * 60_000).toISOString();
  await mutate((state) => {
    const target = state.twoFactorChallenges.find((c) => c.tokenHash === tokenHash);
    if (target) {
      target.codeHash = codeHash;
      target.attempts = 0;
      target.expiresAt = expiresAt;
    }
  });

  const mailRes = await sendMail(
    {
      to: user.email,
      subject: 'Your new BriefReady sign-in code',
      text: `Hi ${user.name},\n\nYour new 6-digit BriefReady verification code is: ${code}\n\nThis code expires in 10 minutes.`,
    },
    user.mailConfig,
  );
  if (!mailRes.ok) {
    res.status(502).json({ error: mailRes.error || 'Could not resend the verification code.' });
    return;
  }
  res.json({ ok: true, emailHint: maskEmailAddress(user.email) });
});

app.patch('/api/auth/profile', requireAuth, async (req: AuthedRequest, res) => {
  if (!rateLimit(`profile:${req.user!.id}`, 30, 10 * 60_000)) {
    res.status(429).json({ error: 'Too many profile updates. Please wait a moment.' });
    return;
  }
  const userId = req.user!.id;
  const name = cleanText(req.body?.name, 120).trim();
  const email = cleanText(req.body?.email, 320).trim().toLowerCase();
  const phone = stripHeaderControlChars(cleanText(req.body?.phone, 40));

  if (name.length < 2) {
    res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (phone && !/^[+()0-9.\s-]{5,35}$/.test(phone)) {
    res.status(400).json({ error: 'Enter a valid phone number (digits, spaces, +, -, or parentheses).' });
    return;
  }

  const githubCheck = normalizeSocialLink(req.body?.github, 'github');
  if (!githubCheck.ok) {
    res.status(400).json({ error: githubCheck.error });
    return;
  }
  const linkedinCheck = normalizeSocialLink(req.body?.linkedin, 'linkedin');
  if (!linkedinCheck.ok) {
    res.status(400).json({ error: linkedinCheck.error });
    return;
  }
  const portfolioCheck = normalizePortfolioUrl(req.body?.portfolio);
  if (!portfolioCheck.ok) {
    res.status(400).json({ error: portfolioCheck.error });
    return;
  }
  const portfolioName = stripHeaderControlChars(cleanText(req.body?.portfolioName, 80)).trim();

  if (db().users.some((u) => u.id !== userId && u.email === email)) {
    res.status(409).json({ error: 'Another account already uses that email address.' });
    return;
  }

  let updatedUser: UserRecord | null = null;
  await mutate((state) => {
    const target = state.users.find((u) => u.id === userId);
    if (!target) return;
    target.name = name;
    target.email = email;
    target.phone = phone;
    target.github = githubCheck.value;
    target.linkedin = linkedinCheck.value;
    target.portfolio = portfolioCheck.value;
    target.portfolioName = portfolioName;
    updatedUser = { ...target };
  });

  if (!updatedUser) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  res.json({ user: publicUser(updatedUser) });
});

app.put('/api/auth/2fa', requireAuth, async (req: AuthedRequest, res) => {
  if (!rateLimit(`2fa-toggle:${req.user!.id}`, 20, 10 * 60_000)) {
    res.status(429).json({ error: 'Too many security changes. Please wait a few minutes.' });
    return;
  }
  const enabled = Boolean(req.body?.enabled);
  const userRecord = db().users.find((u) => u.id === req.user!.id);
  if (!userRecord) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  if (enabled && !mailConfig(userRecord.mailConfig).configured) {
    res.status(400).json({
      error: 'Configure email delivery in Settings first before enabling 2-factor email authentication.',
    });
    return;
  }

  let updatedUser: UserRecord | null = null;
  await mutate((state) => {
    const target = state.users.find((u) => u.id === userRecord.id);
    if (!target) return;
    target.twoFactorEnabled = enabled;
    if (!enabled) {
      state.twoFactorChallenges = state.twoFactorChallenges.filter((c) => c.userId !== target.id);
    }
    updatedUser = { ...target };
  });

  if (!updatedUser) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  res.json({ user: publicUser(updatedUser) });
});

app.post('/api/auth/delete-account/request', requireAuth, async (req: AuthedRequest, res) => {
  if (!rateLimit(`delete-req:${req.user!.id}`, 5, 10 * 60_000)) {
    res.status(429).json({ error: 'Too many deletion code requests. Please wait a few minutes.' });
    return;
  }
  const user = db().users.find((u) => u.id === req.user!.id);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  if (!mailConfig(user.mailConfig).configured) {
    res.status(400).json({
      error: 'Configure email delivery in Settings first so we can send your one-time deletion code.',
    });
    return;
  }

  const code = String(randomInt(100000, 1000000));
  const challengeToken = randomToken();
  const tokenHash = hashToken(challengeToken);
  const codeHash = hashToken(`${challengeToken}:${code}`);
  const expiresAt = new Date(Date.now() + 10 * 60_000).toISOString();

  await mutate((state) => {
    const now = Date.now();
    state.deleteChallenges = state.deleteChallenges.filter(
      (c) => new Date(c.expiresAt).getTime() > now && c.userId !== user.id,
    );
    state.deleteChallenges.push({
      tokenHash,
      userId: user.id,
      codeHash,
      attempts: 0,
      expiresAt,
    });
  });

  const mailRes = await sendMail(
    {
      to: user.email,
      subject: 'Your BriefReady account deletion code',
      text: `Hi ${user.name},\n\nYour 6-digit BriefReady account deletion code is: ${code}\n\nThis code expires in 10 minutes. Entering this code will permanently delete your account, briefs, and saved emails. If you did not request this, ignore this email and change your password.`,
    },
    user.mailConfig,
  );
  if (!mailRes.ok) {
    await mutate((state) => {
      state.deleteChallenges = state.deleteChallenges.filter((c) => c.tokenHash !== tokenHash);
    });
    res.status(502).json({ error: mailRes.error || 'Could not send the account deletion code.' });
    return;
  }

  res.json({ ok: true, challengeToken, emailHint: maskEmailAddress(user.email) });
});

app.post('/api/auth/delete-account/confirm', requireAuth, async (req: AuthedRequest, res) => {
  if (!rateLimit(`delete-confirm:${req.user!.id}`, 10, 10 * 60_000)) {
    res.status(429).json({ error: 'Too many confirmation attempts. Please wait a few minutes.' });
    return;
  }
  const challengeToken = cleanText(req.body?.challengeToken, 200).trim();
  const code = cleanText(req.body?.code, 20).replace(/\s+/g, '');
  if (!challengeToken || !/^\d{6}$/.test(code)) {
    res.status(400).json({ error: 'Enter the 6-digit verification code sent to your email.' });
    return;
  }

  const tokenHash = hashToken(challengeToken);
  const challenge = db().deleteChallenges.find((c) => c.tokenHash === tokenHash && c.userId === req.user!.id);
  if (!challenge || new Date(challenge.expiresAt).getTime() < Date.now()) {
    await mutate((state) => {
      state.deleteChallenges = state.deleteChallenges.filter((c) => c.tokenHash !== tokenHash);
    });
    res.status(401).json({ error: 'Verification code expired. Request a new code to continue.' });
    return;
  }

  if (challenge.attempts >= 5) {
    await mutate((state) => {
      state.deleteChallenges = state.deleteChallenges.filter((c) => c.tokenHash !== tokenHash);
    });
    res.status(429).json({ error: 'Too many incorrect codes. Request a new code.' });
    return;
  }

  const expectedHash = hashToken(`${challengeToken}:${code}`);
  if (!constantTimeHexMatch(expectedHash, challenge.codeHash)) {
    await mutate((state) => {
      const target = state.deleteChallenges.find((c) => c.tokenHash === tokenHash);
      if (target) target.attempts += 1;
    });
    res.status(401).json({ error: 'That verification code is incorrect.' });
    return;
  }

  const userId = req.user!.id;
  await mutate((state) => {
    state.users = state.users.filter((u) => u.id !== userId);
    state.sessions = state.sessions.filter((s) => s.userId !== userId);
    state.resets = state.resets.filter((r) => r.userId !== userId);
    state.twoFactorChallenges = state.twoFactorChallenges.filter((c) => c.userId !== userId);
    state.deleteChallenges = state.deleteChallenges.filter((c) => c.userId !== userId);
    state.briefs = state.briefs.filter((b) => b.userId !== userId);
    state.emails = state.emails.filter((e) => e.userId !== userId);
  });

  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.post('/api/auth/logout', async (req, res) => {
  const token = parseCookies(req.headers.cookie)[COOKIE];
  if (token) {
    const hashed = hashToken(token);
    await mutate((state) => {
      state.sessions = state.sessions.filter((s) => s.tokenHash !== hashed);
    });
  }
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.get('/api/auth/me', async (req, res) => {
  const user = await findUserBySession(req);
  if (!user) {
    res.status(401).json({ user: null });
    return;
  }
  if (user.persistent) {
    setSessionCookie(req, res, user.token, 'indefinite');
  }
  const full = db().users.find((u) => u.id === user.id);
  res.json({ user: full ? publicUser(full) : null });
});

function safeResetOrigin(req: Request): string {
  const configured = process.env.APP_ORIGIN?.trim();
  if (configured) {
    try {
      const url = new URL(configured);
      if (url.protocol === 'http:' || url.protocol === 'https:') {
        return url.origin;
      }
    } catch {
      /* ignore malformed APP_ORIGIN */
    }
  }
  const host = String(req.headers.host ?? '').trim();
  if (/^[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(host)) {
    return `${isHttpsRequest(req) ? 'https' : 'http'}://${host}`;
  }
  return 'http://localhost:5173';
}

app.post('/api/auth/forgot-password', async (req, res) => {
  if (!rateLimit(`forgot:${req.ip}`, 5, 15 * 60_000)) {
    res.status(429).json({ error: 'Too many reset requests. Please wait a little while.' });
    return;
  }
  const email = cleanText(req.body?.email, 320).trim().toLowerCase();
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  const config = mailConfig();
  if (!config.configured) {
    res.status(503).json({ error: 'Email service not configured. Password reset email cannot be sent yet.' });
    return;
  }
  const user = db().users.find((u) => u.email === email);
  if (user) {
    const token = randomToken();
    await mutate((state) => {
      state.resets = state.resets.filter((r) => new Date(r.expiresAt).getTime() > Date.now());
      state.resets.push({
        tokenHash: hashToken(token),
        userId: user.id,
        expiresAt: new Date(Date.now() + 60 * 60_000).toISOString(),
      });
    });
    const link = `${safeResetOrigin(req)}/reset-password?token=${encodeURIComponent(token)}`;
    const result = await sendMail({
      to: email,
      subject: 'Reset your BriefReady password',
      text: `Hi ${user.name},\n\nWe received a request to reset your BriefReady password. This link expires in one hour:\n\n${link}\n\nIf you did not request this, you can ignore this email.`,
    });
    if (!result.ok) {
      console.warn('[auth] Password reset email failed:', result.error);
    }
  }
  res.json({ ok: true, message: 'If that address has an account, a reset link is on its way.' });
});

app.post('/api/auth/reset-password', async (req, res) => {
  if (!rateLimit(`reset:${req.ip}`, 10, 15 * 60_000)) {
    res.status(429).json({ error: 'Too many reset attempts. Please try again later.' });
    return;
  }
  const token = cleanText(req.body?.token, 200).trim();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (token.length < 16) {
    res.status(400).json({ error: 'This reset link is invalid or has expired.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Your password needs at least 8 characters.' });
    return;
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    res.status(400).json({ error: 'Your password is too long.' });
    return;
  }
  const hashed = hashToken(token);
  const state = db();
  const reset = state.resets.find((r) => r.tokenHash === hashed);
  if (!reset || new Date(reset.expiresAt).getTime() < Date.now()) {
    res.status(400).json({ error: 'This reset link is invalid or has expired.' });
    return;
  }
  const { salt, hash } = hashPassword(password);
  await mutate((s) => {
    const user = s.users.find((u) => u.id === reset.userId);
    if (user) {
      user.salt = salt;
      user.passwordHash = hash;
    }
    s.resets = s.resets.filter((r) => r.tokenHash !== hashed);
    s.sessions = s.sessions.filter((item) => item.userId !== reset.userId);
  });
  res.json({ ok: true });
});

/* ----------------------------------------------------------------- briefs */

function isValidRecordId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{4,80}$/.test(id);
}

function ownedBrief(userId: string, id: string) {
  if (!isValidRecordId(id)) return undefined;
  return db().briefs.find((b) => b.id === id && b.userId === userId);
}

app.get('/api/briefs', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const search = cleanText(req.query.q, 200).toLowerCase();
  const briefs = db()
    .briefs.filter((b) => b.userId === userId)
    .filter((b) => !search || b.title.toLowerCase().includes(search) || b.originalRequest.toLowerCase().includes(search))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  res.json({ briefs });
});

app.get('/api/briefs/:id', requireAuth, (req: AuthedRequest, res) => {
  const brief = ownedBrief(req.user!.id, String(req.params.id ?? ''));
  if (!brief) {
    res.status(404).json({ error: 'Brief not found.' });
    return;
  }
  res.json({ brief });
});

function normalizeBrief(userId: string, body: Record<string, unknown>, existing?: BriefRecord): BriefRecord {
  const now = new Date().toISOString();
  const title = cleanText(body.title, 200).trim() || 'Untitled project';
  return {
    id: existing?.id ?? newId('brf'),
    userId,
    title,
    originalRequest: cleanText(body.originalRequest, 20000),
    analysis: body.analysis !== undefined ? sanitizeJsonValue(body.analysis) : null,
    briefSections: Array.isArray(body.briefSections) ? sanitizeJsonValue(body.briefSections) : [],
    deliverables: Array.isArray(body.deliverables) ? sanitizeJsonValue(body.deliverables) : [],
    pendingDeliverables: Array.isArray(body.pendingDeliverables)
      ? sanitizeJsonValue(body.pendingDeliverables)
      : [],
    questions: Array.isArray(body.questions) ? sanitizeJsonValue(body.questions) : [],
    status: (['draft', 'in_review', 'ready', 'sent'] as const).includes(body.status as never)
      ? (body.status as BriefRecord['status'])
      : 'draft',
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
}

function pickBriefUpdate(body: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of [
    'title',
    'originalRequest',
    'analysis',
    'briefSections',
    'deliverables',
    'pendingDeliverables',
    'questions',
    'status',
  ]) {
    if (key in body) out[key] = body[key];
  }
  return out;
}

app.post('/api/briefs', requireAuth, async (req: AuthedRequest, res) => {
  if (!rateLimit(`briefs-write:${req.user!.id}`, 60, 10 * 60_000)) {
    res.status(429).json({ error: 'Too many brief updates. Please wait a moment.' });
    return;
  }
  const brief = normalizeBrief(req.user!.id, pickBriefUpdate(req.body ?? {}));
  await mutate((state) => {
    state.briefs.push(brief);
  });
  res.status(201).json({ brief });
});

app.patch('/api/briefs/:id', requireAuth, async (req: AuthedRequest, res) => {
  if (!rateLimit(`briefs-write:${req.user!.id}`, 120, 10 * 60_000)) {
    res.status(429).json({ error: 'Too many brief updates. Please wait a moment.' });
    return;
  }
  const existing = ownedBrief(req.user!.id, String(req.params.id ?? ''));
  if (!existing) {
    res.status(404).json({ error: 'Brief not found.' });
    return;
  }
  const updated = normalizeBrief(
    req.user!.id,
    { ...existing, ...pickBriefUpdate(req.body ?? {}) },
    existing,
  );
  await mutate((state) => {
    state.briefs = state.briefs.map((b) => (b.id === updated.id ? updated : b));
  });
  res.json({ brief: updated });
});

app.delete('/api/briefs/:id', requireAuth, async (req: AuthedRequest, res) => {
  const existing = ownedBrief(req.user!.id, String(req.params.id ?? ''));
  if (!existing) {
    res.status(404).json({ error: 'Brief not found.' });
    return;
  }
  await mutate((state) => {
    state.briefs = state.briefs.filter((b) => b.id !== existing.id);
    state.emails = state.emails.map((e) => (e.briefId === existing.id ? { ...e, briefId: null } : e));
  });
  res.json({ ok: true });
});

/* ----------------------------------------------------------------- emails */

const inFlightSends = new Set<string>();

function getUserRecord(userId: string) {
  return db().users.find((u) => u.id === userId);
}

function safeMailConfigView(saved: UserMailConfig | null | undefined) {
  if (!saved) return null;
  return {
    provider: saved.provider,
    from: saved.from,
    smtpHost: saved.smtpHost ?? '',
    smtpPort: saved.smtpPort ?? 587,
    smtpSecure: Boolean(saved.smtpSecure),
    smtpUser: saved.smtpUser ?? '',
    hasSmtpPass: Boolean(saved.smtpPass),
    hasResendKey: Boolean(saved.resendApiKey),
    updatedAt: saved.updatedAt,
  };
}

app.get('/api/email/status', requireAuth, (req: AuthedRequest, res) => {
  const userRecord = getUserRecord(req.user!.id);
  const config = mailConfig(userRecord?.mailConfig);
  res.json({
    configured: config.configured,
    provider: config.provider,
    from: config.from ?? null,
    source: config.source,
  });
});

app.get('/api/email/config', requireAuth, (req: AuthedRequest, res) => {
  const userRecord = getUserRecord(req.user!.id);
  const active = mailConfig(userRecord?.mailConfig);
  const serverFallback = mailConfig(null);
  res.json({
    active: {
      configured: active.configured,
      provider: active.provider,
      from: active.from ?? null,
      source: active.source,
    },
    saved: safeMailConfigView(userRecord?.mailConfig),
    serverFallback: {
      configured: serverFallback.configured,
      provider: serverFallback.provider,
      from: serverFallback.from ?? null,
    },
  });
});

app.put('/api/email/config', requireAuth, async (req: AuthedRequest, res) => {
  if (!rateLimit(`email-config:${req.user!.id}`, 15, 10 * 60_000)) {
    res.status(429).json({ error: 'Too many configuration attempts. Please wait a few minutes.' });
    return;
  }
  const userRecord = getUserRecord(req.user!.id);
  if (!userRecord) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  const existingSaved = userRecord.mailConfig ?? null;
  const provider = req.body?.provider === 'resend' ? 'resend' : req.body?.provider === 'smtp' ? 'smtp' : null;
  if (!provider) {
    res.status(400).json({ error: 'Choose either SMTP or Resend as your email provider.' });
    return;
  }

  const from = stripHeaderControlChars(cleanText(req.body?.from, 320));
  if (!isValidSenderAddress(from)) {
    res.status(400).json({ error: 'Enter a valid From email address (for example, briefs@yourdomain.com or Name <you@gmail.com>).' });
    return;
  }

  let nextConfig: UserMailConfig;
  if (provider === 'resend') {
    const incomingKey = cleanText(req.body?.resendApiKey, 500).trim();
    const resendApiKey = incomingKey
      ? encryptSecret(incomingKey)
      : existingSaved?.provider === 'resend' && existingSaved.resendApiKey
        ? encryptSecret(existingSaved.resendApiKey)
        : '';
    if (!resendApiKey) {
      res.status(400).json({ error: 'Enter your Resend API key.' });
      return;
    }
    nextConfig = {
      provider: 'resend',
      from,
      resendApiKey,
      updatedAt: new Date().toISOString(),
    };
  } else {
    const smtpHostRaw = stripHeaderControlChars(cleanText(req.body?.smtpHost, 200));
    const portNum = Number(req.body?.smtpPort || 587);
    const smtpSecure = Boolean(req.body?.smtpSecure);
    const smtpUser = stripHeaderControlChars(cleanText(req.body?.smtpUser, 320));
    const incomingPassRaw = cleanText(req.body?.smtpPass, 500);
    const normalizedPass =
      /gmail|googlemail/i.test(smtpHostRaw) && incomingPassRaw.replace(/\s+/g, '').length === 16
        ? incomingPassRaw.replace(/\s+/g, '')
        : incomingPassRaw;
    const smtpPass = normalizedPass
      ? encryptSecret(normalizedPass)
      : existingSaved?.provider === 'smtp' && existingSaved.smtpPass
        ? encryptSecret(existingSaved.smtpPass)
        : '';

    const hostCheck = await validateExternalHost(smtpHostRaw);
    if (!hostCheck.ok) {
      res.status(400).json({ error: hostCheck.error });
      return;
    }
    if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
      res.status(400).json({ error: 'Enter a valid SMTP port between 1 and 65535.' });
      return;
    }
    if (!smtpUser) {
      res.status(400).json({ error: 'Enter your SMTP username or email address.' });
      return;
    }
    if (!smtpPass) {
      res.status(400).json({ error: 'Enter your SMTP password or app password.' });
      return;
    }

    nextConfig = {
      provider: 'smtp',
      from,
      smtpHost: hostCheck.host,
      smtpPort: portNum,
      smtpSecure,
      smtpUser,
      smtpPass,
      updatedAt: new Date().toISOString(),
    };

    const verified = await verifySmtpConfig(nextConfig);
    if (!verified.ok) {
      res.status(400).json({
        error: verified.error || 'Could not verify SMTP credentials. Check your host, port, and password.',
      });
      return;
    }
  }

  await mutate((state) => {
    const target = state.users.find((u) => u.id === userRecord.id);
    if (target) target.mailConfig = nextConfig;
  });

  const active = mailConfig(nextConfig);
  res.json({
    ok: true,
    active: {
      configured: active.configured,
      provider: active.provider,
      from: active.from ?? null,
      source: active.source,
    },
    saved: safeMailConfigView(nextConfig),
  });
});

app.delete('/api/email/config', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  await mutate((state) => {
    const target = state.users.find((u) => u.id === userId);
    if (target) target.mailConfig = null;
  });
  const active = mailConfig(null);
  res.json({
    ok: true,
    active: {
      configured: active.configured,
      provider: active.provider,
      from: active.from ?? null,
      source: active.source,
    },
  });
});

app.post('/api/email/test', requireAuth, async (req: AuthedRequest, res) => {
  if (!rateLimit(`email-test:${req.user!.id}`, 10, 10 * 60_000)) {
    res.status(429).json({ error: 'Too many test attempts. Please wait a few minutes.' });
    return;
  }
  const userRecord = getUserRecord(req.user!.id);
  const config = mailConfig(userRecord?.mailConfig);
  if (!config.configured) {
    res.status(400).json({ error: 'Save your email provider settings before testing.' });
    return;
  }

  const verifyOnly = Boolean(req.body?.verifyOnly);
  if (config.provider === 'smtp') {
    const verified = await verifySmtpConfig(userRecord?.mailConfig);
    if (!verified.ok) {
      res.status(502).json({ error: verified.error || 'Could not connect to the SMTP server.' });
      return;
    }
    if (verifyOnly) {
      res.json({ ok: true, message: 'SMTP connection verified.' });
      return;
    }
  }

  const targetTo = stripHeaderControlChars(cleanText(req.body?.to, 320)) || req.user!.email;
  if (!isValidEmail(targetTo)) {
    res.status(400).json({ error: 'Enter a valid email address for the test email.' });
    return;
  }

  const result = await sendMail(
    {
      to: targetTo,
      subject: 'BriefReady email delivery test',
      text: `Hi ${req.user!.name},\n\nThis is a real test email from BriefReady confirming that your ${config.provider?.toUpperCase()} delivery settings are working.\n\nFrom: ${config.from}`,
      replyTo: isValidEmail(req.user!.email) ? req.user!.email : undefined,
    },
    userRecord?.mailConfig,
  );

  if (!result.ok) {
    res.status(502).json({ error: result.error || 'The test email could not be sent.' });
    return;
  }

  res.json({
    ok: true,
    providerId: result.providerId ?? 'accepted',
    message: `Test email accepted for delivery to ${targetTo}.`,
  });
});

function normalizeEmail(
  userId: string,
  body: Record<string, unknown>,
  existing?: EmailRecord,
): EmailRecord {
  const now = new Date().toISOString();
  const status = (['draft', 'sent', 'failed'] as const).includes(body.status as never)
    ? (body.status as EmailRecord['status'])
    : 'draft';
  const lastError =
    body.lastError === null
      ? null
      : typeof body.lastError === 'string'
        ? cleanText(body.lastError, 500) || null
        : existing?.lastError ?? null;
  return {
    id: existing?.id ?? newId('eml'),
    userId,
    briefId: cleanText(body.briefId, 100) || null,
    projectTitle: cleanText(body.projectTitle, 200),
    from: stripHeaderControlChars(cleanText(body.from, 320)),
    to: stripHeaderControlChars(cleanText(body.to, 320)),
    cc: stripHeaderControlChars(cleanText(body.cc, 320)),
    bcc: stripHeaderControlChars(cleanText(body.bcc, 320)),
    clientName: cleanText(body.clientName, 120),
    subject: stripHeaderControlChars(cleanText(body.subject, 300)),
    body: cleanText(body.body, 40000),
    tone: cleanText(body.tone, 40),
    length: cleanText(body.length, 40),
    attachBrief: Boolean(body.attachBrief),
    status,
    sentAt: existing?.sentAt ?? null,
    providerId: existing?.providerId ?? null,
    lastError,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
}

app.get('/api/emails', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const q = cleanText(req.query.q, 200).toLowerCase();
  const status = cleanText(req.query.status, 20);
  const briefId = cleanText(req.query.briefId, 100);
  const emails = db()
    .emails.filter((e) => e.userId === userId)
    .filter((e) => {
      if (status === 'draft' || status === 'sent' || status === 'failed') return e.status === status;
      if (status === 'unsent') return e.status !== 'sent';
      return true;
    })
    .filter((e) => !briefId || e.briefId === briefId)
    .filter(
      (e) =>
        !q ||
        e.subject.toLowerCase().includes(q) ||
        e.to.toLowerCase().includes(q) ||
        e.projectTitle.toLowerCase().includes(q) ||
        e.body.toLowerCase().includes(q),
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  res.json({ emails });
});

function pickEmailDraftUpdate(body: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of [
    'briefId',
    'projectTitle',
    'from',
    'to',
    'cc',
    'bcc',
    'clientName',
    'subject',
    'body',
    'tone',
    'length',
    'attachBrief',
  ]) {
    if (key in body) out[key] = body[key];
  }
  return out;
}

app.post('/api/emails', requireAuth, async (req: AuthedRequest, res) => {
  if (!rateLimit(`emails-write:${req.user!.id}`, 60, 10 * 60_000)) {
    res.status(429).json({ error: 'Too many email draft actions. Please wait a moment.' });
    return;
  }
  const email = normalizeEmail(req.user!.id, pickEmailDraftUpdate(req.body ?? {}));
  if (!email.to && !email.subject && !email.body) {
    res.status(400).json({ error: 'Add a recipient, subject, and message before saving.' });
    return;
  }
  await mutate((state) => {
    state.emails.push(email);
  });
  res.status(201).json({ email });
});

app.patch('/api/emails/:id', requireAuth, async (req: AuthedRequest, res) => {
  if (!rateLimit(`emails-write:${req.user!.id}`, 120, 10 * 60_000)) {
    res.status(429).json({ error: 'Too many email draft updates. Please wait a moment.' });
    return;
  }
  const id = String(req.params.id ?? '');
  const existing = isValidRecordId(id)
    ? db().emails.find((e) => e.id === id && e.userId === req.user!.id)
    : undefined;
  if (!existing) {
    res.status(404).json({ error: 'Email not found.' });
    return;
  }
  if (existing.status === 'sent') {
    res.status(409).json({ error: 'Sent emails are kept as a record and cannot be edited.' });
    return;
  }
  const updated = normalizeEmail(
    req.user!.id,
    { ...existing, ...pickEmailDraftUpdate(req.body ?? {}), status: 'draft', lastError: null },
    existing,
  );
  await mutate((state) => {
    state.emails = state.emails.map((e) => (e.id === updated.id ? updated : e));
  });
  res.json({ email: updated });
});

app.delete('/api/emails/:id', requireAuth, async (req: AuthedRequest, res) => {
  const id = String(req.params.id ?? '');
  const existing = isValidRecordId(id)
    ? db().emails.find((e) => e.id === id && e.userId === req.user!.id)
    : undefined;
  if (!existing) {
    res.status(404).json({ error: 'Email not found.' });
    return;
  }
  if (existing.status === 'sent') {
    res.status(409).json({ error: 'Sent emails cannot be deleted from your history.' });
    return;
  }
  await mutate((state) => {
    state.emails = state.emails.filter((e) => e.id !== existing.id);
  });
  res.json({ ok: true });
});

app.post('/api/emails/send', requireAuth, async (req: AuthedRequest, res) => {
  if (!rateLimit(`send:${req.user!.id}`, 20, 10 * 60_000)) {
    res.status(429).json({ error: 'You have sent a lot of email recently. Please wait a few minutes.' });
    return;
  }

  const user = req.user!;
  const userRecord = getUserRecord(user.id);
  const config = mailConfig(userRecord?.mailConfig);
  if (!config.configured) {
    res.status(503).json({ error: 'Email service not configured. Configure email delivery in Settings or copy/save the draft instead.' });
    return;
  }

  const toRaw = stripHeaderControlChars(cleanText(req.body?.to, 320));
  const subject = stripHeaderControlChars(cleanText(req.body?.subject, 300));
  const body = cleanText(req.body?.body, 40000);
  const ccRaw = stripHeaderControlChars(cleanText(req.body?.cc, 320));
  const bccRaw = stripHeaderControlChars(cleanText(req.body?.bcc, 320));

  if (!isValidEmailList(toRaw)) {
    res.status(400).json({ error: 'Enter a valid recipient email address.' });
    return;
  }
  if (!subject) {
    res.status(400).json({ error: 'Add a subject before sending.' });
    return;
  }
  if (body.trim().length < 10) {
    res.status(400).json({ error: 'The message is too short to send.' });
    return;
  }
  if ((ccRaw && !isValidEmailList(ccRaw)) || (bccRaw && !isValidEmailList(bccRaw))) {
    res.status(400).json({ error: 'CC and BCC need valid email addresses.' });
    return;
  }

  const to = parseEmailList(toRaw).join(', ');
  const cc = ccRaw ? parseEmailList(ccRaw).join(', ') : '';
  const bcc = bccRaw ? parseEmailList(bccRaw).join(', ') : '';

  const attachBrief = Boolean(req.body?.attachBrief);
  const briefId = cleanText(req.body?.briefId, 100).trim();
  const brief = briefId ? ownedBrief(user.id, briefId) : null;

  const rawSections = Array.isArray(req.body?.briefSections)
    ? req.body.briefSections
    : Array.isArray(brief?.briefSections)
      ? brief!.briefSections
      : [];
  const sections = (rawSections as Array<{ title?: unknown; items?: unknown }>)
    .filter((s) => s && typeof s === 'object')
    .slice(0, 30)
    .map((s) => ({
      title: cleanText(s.title, 200) || 'Section',
      items: Array.isArray(s.items)
        ? s.items.slice(0, 50).map((item) => cleanText(item, 1000)).filter(Boolean)
        : [],
    }));
  const briefTitle = brief?.title ?? cleanText(req.body?.projectTitle, 200).trim();
  const attachmentText =
    briefTitle && sections.length > 0
      ? `\n\n---\nPROJECT BRIEF: ${briefTitle}\n\n${sections
          .map((s) => `${s.title}\n${s.items.map((i) => `- ${i}`).join('\n')}`)
          .join('\n\n')}`
      : '';
  const text = attachBrief && attachmentText ? `${body}${attachmentText}` : body;

  const draftId = cleanText(req.body?.emailId, 100).trim();
  const existing =
    draftId && isValidRecordId(draftId)
      ? db().emails.find((e) => e.id === draftId && e.userId === user.id)
      : undefined;

  if (existing?.status === 'sent') {
    res.status(409).json({ error: 'This email has already been sent.' });
    return;
  }

  const sendKey = draftId ? `draft:${draftId}` : `user:${user.id}:${to}:${subject}`;
  if (inFlightSends.has(sendKey)) {
    res.status(409).json({ error: 'This email is already being sent. Please wait a moment.' });
    return;
  }

  inFlightSends.add(sendKey);
  let result;
  try {
    result = await sendMail(
      {
        to,
        cc,
        bcc,
        subject,
        text,
        replyTo: isValidEmail(user.email) ? user.email : undefined,
      },
      userRecord?.mailConfig,
    );
  } finally {
    inFlightSends.delete(sendKey);
  }

  const record = normalizeEmail(
    user.id,
    {
      ...(existing ?? {}),
      briefId: brief?.id ?? null,
      projectTitle: briefTitle,
      from: config.from ?? '',
      to,
      cc,
      bcc,
      clientName: cleanText(req.body?.clientName, 120),
      subject,
      body,
      tone: cleanText(req.body?.tone, 40),
      length: cleanText(req.body?.length, 40),
      attachBrief,
      status: result.ok ? 'sent' : 'failed',
      lastError: result.ok ? null : result.error ?? 'Delivery failed.',
    },
    existing,
  );

  if (result.ok) {
    record.sentAt = new Date().toISOString();
    record.providerId = result.providerId ?? 'accepted';
    record.lastError = null;
  }

  const authRejected = !result.ok && /rejected the sign-in|authentication failed|535/i.test(result.error ?? '');

  await mutate((state) => {
    if (existing) {
      state.emails = state.emails.map((e) => (e.id === record.id ? record : e));
    } else {
      state.emails.push(record);
    }
    if (authRejected) {
      const target = state.users.find((u) => u.id === user.id);
      if (target?.mailConfig?.provider === 'smtp') {
        target.mailConfig.smtpPass = '';
      }
    }
  });

  if (!result.ok) {
    res.status(502).json({
      error: result.error || 'The email provider did not accept the message.',
      email: record,
    });
    return;
  }

  res.json({ email: record, acceptedAt: record.sentAt });
});

/* ------------------------------------------------------------------ misc */

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, email: mailConfig().configured });
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found.' });
});

const BLOCKED_PROBE_PATTERNS = [
  /^\/\./,
  /\/\./,
  /^\/(?:server|src|scripts|node_modules)(?:\/|$)/i,
  /\.(?:map|ts|tsx|mts|cts|env|pem|key|log|ya?ml|bat)$/i,
  /^\/(?:package(?:-lock)?\.json|tsconfig[^/]*\.json|vite\.config\.[^/]+|vercel\.json|render\.yaml|README\.md|briefready\.json)$/i,
];

app.use((req, res, next) => {
  const path = req.path;
  if (BLOCKED_PROBE_PATTERNS.some((pattern) => pattern.test(path))) {
    res.status(404).end();
    return;
  }
  next();
});

// Serve the built SPA when it exists (single-process production preview).
const distDir = resolve(process.cwd(), 'dist');
if (!process.env.VERCEL && existsSync(distDir)) {
  app.use(express.static(distDir, { index: false, maxAge: '1h', dotfiles: 'deny' }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }
    res.sendFile(resolve(distDir, 'index.html'));
  });
}

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof SyntaxError && 'status' in error && (error as { status?: number }).status === 400) {
    if (!res.headersSent) {
      res.status(400).json({ error: 'Invalid JSON request payload.' });
    }
    return;
  }
  console.error('[api] Unhandled error:', error);
  if (!res.headersSent) {
    res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
  }
});

if (!process.env.VITEST && !process.env.VERCEL) {
  app.listen(PORT, HOST, () => {
    console.log(`BriefReady API listening on http://${HOST}:${PORT}`);
    console.log(`Email delivery: ${mailConfig().configured ? mailConfig().provider : 'not configured'}`);
  });
}
