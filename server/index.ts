import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { db, mutate, newId, syncDb } from './db.js';
import type {
  ApprovalEventRecord,
  ApprovalRecord,
  BriefRecord,
  CourtroomCaseRecord,
  DbShape,
  EmailRecord,
  ProjectTimelineRecord,
  ReminderRecord,
  ReminderSettings,
  UserMailConfig,
  UserRecord,
} from './db.js';
import { loadEnv } from './env.js';
import { mailConfig, sendMail, verifySmtpConfig } from './mailer.js';
import { runCourtroomSimulation } from './courtroom.js';
import { buildTimelineIcs, generateTimelineFromBrief } from '../src/engine/timelineGenerator.js';
import {
  MAX_PASSWORD_LENGTH,
  cleanText,
  decryptSecret,
  encryptSecret,
  hashPassword,
  hashToken,
  isValidEmail,
  isValidEmailList,
  isValidSenderAddress,
  normalizeAvatarPhoto,
  normalizeCardPrompts,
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

  const isLoopbackHostname = (hostname: string) =>
    hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1' || hostname === '[::1]';

  const matchesAllowedHost = (candidateUrl: URL) => {
    const candidateHost = candidateUrl.host;
    if (candidateHost === req.headers.host || (allowedHost ? candidateHost === allowedHost : false)) {
      return true;
    }
    const reqHostHeader = String(req.headers.host ?? '');
    try {
      const reqUrl = new URL(`http://${reqHostHeader}`);
      if (isLoopbackHostname(candidateUrl.hostname) && isLoopbackHostname(reqUrl.hostname)) {
        return true;
      }
    } catch {
      /* ignore malformed host header */
    }
    return false;
  };

  const origin = req.headers.origin;
  if (origin) {
    try {
      return matchesAllowedHost(new URL(origin));
    } catch {
      return false;
    }
  }

  const referer = req.headers.referer;
  if (referer) {
    try {
      return matchesAllowedHost(new URL(referer));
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
  user?: { id: string; name: string; email: string; tokenHash?: string };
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
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    persistent: Boolean(session.persistent),
    token,
    tokenHash: hashed,
  };
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const user = await findUserBySession(req);
  if (!user) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  req.user = { id: user.id, name: user.name, email: user.email, tokenHash: user.tokenHash };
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
    avatarPhoto: user.avatarPhoto ?? '',
    cardPrompts: Array.isArray(user.cardPrompts) ? user.cardPrompts : [],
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
  const hasAvatarPhotoField = req.body?.avatarPhoto !== undefined;
  const avatarPhotoCheck = hasAvatarPhotoField
    ? normalizeAvatarPhoto(req.body.avatarPhoto)
    : ({ ok: true, value: '' } as const);
  if (!avatarPhotoCheck.ok) {
    res.status(400).json({ error: avatarPhotoCheck.error });
    return;
  }
  const hasCardPromptsField = req.body?.cardPrompts !== undefined;
  const cardPrompts = hasCardPromptsField ? normalizeCardPrompts(req.body.cardPrompts) : undefined;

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
    if (hasAvatarPhotoField) target.avatarPhoto = avatarPhotoCheck.value;
    if (cardPrompts !== undefined) target.cardPrompts = cardPrompts;
    updatedUser = { ...target };
  });

  if (!updatedUser) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  res.json({ user: publicUser(updatedUser) });
});

app.post('/api/auth/change-password', requireAuth, async (req: AuthedRequest, res) => {
  if (!rateLimit(`change-pw:${req.user!.id}`, 10, 15 * 60_000)) {
    res.status(429).json({ error: 'Too many password change attempts. Please wait a few minutes.' });
    return;
  }
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  if (!currentPassword) {
    res.status(400).json({ error: 'Enter your current password.' });
    return;
  }
  if (newPassword.length < 8) {
    res.status(400).json({ error: 'Your new password needs at least 8 characters.' });
    return;
  }
  if (newPassword.length > MAX_PASSWORD_LENGTH) {
    res.status(400).json({ error: 'Your new password is too long.' });
    return;
  }

  const user = db().users.find((u) => u.id === req.user!.id);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  if (!verifyPassword(currentPassword, user.salt, user.passwordHash)) {
    res.status(401).json({ error: 'Your current password is incorrect.' });
    return;
  }
  if (verifyPassword(newPassword, user.salt, user.passwordHash)) {
    res.status(400).json({ error: 'Choose a new password that is different from your current password.' });
    return;
  }

  const { salt, hash } = hashPassword(newPassword);
  const currentHash = req.user!.tokenHash;
  await mutate((state) => {
    const target = state.users.find((u) => u.id === user.id);
    if (target) {
      target.salt = salt;
      target.passwordHash = hash;
    }
    if (currentHash) {
      state.sessions = state.sessions.filter(
        (s) => s.userId !== user.id || s.tokenHash === currentHash,
      );
    }
  });

  res.json({ ok: true });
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

app.post('/api/auth/change-password', requireAuth, async (req: AuthedRequest, res) => {
  if (!rateLimit(`change-pw:${req.user!.id}`, 10, 15 * 60_000)) {
    res.status(429).json({ error: 'Too many password change attempts. Please wait a few minutes.' });
    return;
  }
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  if (!currentPassword) {
    res.status(400).json({ error: 'Enter your current password.' });
    return;
  }
  if (newPassword.length < 8) {
    res.status(400).json({ error: 'Your new password needs at least 8 characters.' });
    return;
  }
  if (newPassword.length > MAX_PASSWORD_LENGTH) {
    res.status(400).json({ error: 'Your new password is too long.' });
    return;
  }

  const user = db().users.find((u) => u.id === req.user!.id);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  if (!verifyPassword(currentPassword, user.salt, user.passwordHash)) {
    res.status(401).json({ error: 'Your current password is incorrect.' });
    return;
  }
  if (verifyPassword(newPassword, user.salt, user.passwordHash)) {
    res.status(400).json({ error: 'Choose a new password that is different from your current password.' });
    return;
  }

  const { salt, hash } = hashPassword(newPassword);
  const currentHash = req.user!.tokenHash;
  await mutate((state) => {
    const target = state.users.find((u) => u.id === user.id);
    if (target) {
      target.salt = salt;
      target.passwordHash = hash;
    }
    if (currentHash) {
      state.sessions = state.sessions.filter(
        (s) => s.userId !== user.id || s.tokenHash === currentHash,
      );
    }
  });

  res.json({ ok: true });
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
    state.reminders = state.reminders.filter((r) => r.userId !== userId);
    state.timelines = state.timelines.filter((t) => t.userId !== userId);
    state.approvals = state.approvals.filter((a) => a.userId !== userId);
    state.courtroomCases = state.courtroomCases.filter((c) => c.userId !== userId);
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
    state.reminders = state.reminders.filter((r) => r.briefId !== existing.id);
    state.timelines = state.timelines.filter((t) => t.briefId !== existing.id);
    state.approvals = state.approvals.map((a) => (a.briefId === existing.id ? { ...a, briefId: null } : a));
    state.courtroomCases = state.courtroomCases.map((c) => (c.briefId === existing.id ? { ...c, briefId: null } : c));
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

/* ----------------------------------------------------- auto reminders */

const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  autoRemindEnabled: true,
  cadenceDays: 3,
  remindApprovals: true,
  remindQuestions: true,
  remindOverdue: true,
  lastSweepAt: null,
};

function effectiveReminderSettings(user?: UserRecord): ReminderSettings {
  return {
    ...DEFAULT_REMINDER_SETTINGS,
    ...(user?.reminderSettings ?? {}),
  };
}

function syncUserRemindersInState(state: DbShape, userId: string): { settings: ReminderSettings; reminders: ReminderRecord[] } {
  const user = state.users.find((u) => u.id === userId);
  const settings = effectiveReminderSettings(user);
  const now = Date.now();
  const cadenceMs = Math.max(1, settings.cadenceDays) * 86400_000;
  const userBriefs = state.briefs.filter((b) => b.userId === userId);
  const userEmails = state.emails.filter((e) => e.userId === userId);
  const userApprovals = state.approvals.filter((a) => a.userId === userId);

  const activeTargets = new Map<
    string,
    {
      briefId: string | null;
      projectTitle: string;
      kind: ReminderRecord['kind'];
      clientName: string;
      clientEmail: string;
      summary: string;
      openCount: number;
      originTime: number;
    }
  >();

  if (settings.remindApprovals) {
    for (const appRecord of userApprovals.filter((a) => a.status === 'pending')) {
      const originTime = new Date(appRecord.updatedAt || appRecord.createdAt).getTime();
      const elapsed = now - originTime;
      const isOverdue = settings.remindOverdue && elapsed >= cadenceMs;
      activeTargets.set(`app:${appRecord.id}`, {
        briefId: appRecord.briefId,
        projectTitle: appRecord.projectTitle,
        kind: isOverdue ? 'overdue_feedback' : 'pending_approval',
        clientName: appRecord.clientName,
        clientEmail: appRecord.clientEmail,
        summary: isOverdue
          ? `Overdue sign-off for ${appRecord.kind.replace('_', ' ')} (${appRecord.version}) — pending ${Math.max(1, Math.floor(elapsed / 86400_000))}d.`
          : `Pending client digital sign-off for ${appRecord.kind.replace('_', ' ')} (${appRecord.version}).`,
        openCount: 1,
        originTime,
      });
    }
  }

  for (const brief of userBriefs) {
    const qList = Array.isArray(brief.questions) ? brief.questions : [];
    const linkedEmail = userEmails
      .filter((e) => e.briefId === brief.id && e.to)
      .sort((a, b) => (b.sentAt ?? b.updatedAt).localeCompare(a.sentAt ?? a.updatedAt))[0];

    if (settings.remindQuestions && qList.length > 0) {
      const lastActivity = new Date(linkedEmail?.sentAt ?? brief.updatedAt).getTime();
      const elapsed = now - lastActivity;
      const isOverdue = Boolean(linkedEmail?.sentAt) && settings.remindOverdue && elapsed >= cadenceMs;
      activeTargets.set(`q:${brief.id}`, {
        briefId: brief.id,
        projectTitle: brief.title,
        kind: isOverdue ? 'overdue_feedback' : 'unanswered_questions',
        clientName: linkedEmail?.clientName ?? '',
        clientEmail: linkedEmail?.to ?? '',
        summary: isOverdue
          ? `Overdue client feedback on ${qList.length} unanswered question${qList.length === 1 ? '' : 's'} (sent ${Math.max(1, Math.floor(elapsed / 86400_000))}d ago).`
          : `${qList.length} unanswered clarification question${qList.length === 1 ? '' : 's'} still open.`,
        openCount: qList.length,
        originTime: lastActivity,
      });
    }
  }

  // Reconcile existing reminders cleanly while keeping sent/dismissed history intact
  const existingByTarget = new Map(
    state.reminders.filter((r) => r.userId === userId).map((r) => [r.targetRefId, r]),
  );

  for (const [targetKey, info] of activeTargets.entries()) {
    const dueIso = new Date(info.originTime + cadenceMs).toISOString();
    const isOverdue = new Date(dueIso).getTime() <= now;
    const prev = existingByTarget.get(targetKey);
    const nowIso = new Date(now).toISOString();
    if (prev) {
      if (prev.status !== 'dismissed') {
        prev.projectTitle = info.projectTitle;
        prev.kind = info.kind;
        prev.clientName = info.clientName || prev.clientName;
        prev.clientEmail = info.clientEmail || prev.clientEmail;
        prev.summary = info.summary;
        prev.openCount = info.openCount;
        if (prev.status !== 'sent' || isOverdue) {
          prev.dueAt = dueIso;
          prev.status = isOverdue && prev.status === 'pending' ? 'overdue' : prev.status;
        }
        prev.updatedAt = nowIso;
      }
    } else {
      state.reminders.push({
        id: newId('rem'),
        userId,
        briefId: info.briefId,
        projectTitle: info.projectTitle,
        kind: info.kind,
        targetRefId: targetKey,
        clientName: info.clientName,
        clientEmail: info.clientEmail,
        summary: info.summary,
        openCount: info.openCount,
        dueAt: dueIso,
        status: isOverdue ? 'overdue' : 'pending',
        autoSend: settings.autoRemindEnabled,
        sentCount: 0,
        lastSentAt: null,
        lastError: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
  }

  // Clear pending/overdue items whose underlying approval/questions are now resolved
  state.reminders = state.reminders.filter((r) => {
    if (r.userId !== userId) return true;
    if (r.status === 'sent' || r.status === 'dismissed') return true;
    return activeTargets.has(r.targetRefId);
  });

  const userReminders = state.reminders
    .filter((r) => r.userId === userId)
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));

  return { settings, reminders: userReminders };
}

async function sendReminderEmailForRecord(
  origin: string,
  user: UserRecord,
  reminder: ReminderRecord,
): Promise<{ ok: boolean; error?: string }> {
  if (!isValidEmail(reminder.clientEmail)) {
    return { ok: false, error: 'Add a valid client email address before sending a reminder.' };
  }
  const config = mailConfig(user.mailConfig);
  if (!config.configured) {
    return { ok: false, error: 'Configure email delivery in Settings first to send automated reminders.' };
  }

  let extraDetails = '';
  if (reminder.targetRefId.startsWith('app:')) {
    const appId = reminder.targetRefId.slice(4);
    const approval = db().approvals.find((a) => a.id === appId && a.userId === user.id);
    if (approval?.encryptedShareToken) {
      try {
        const rawTok = decryptSecret(approval.encryptedShareToken);
        extraDetails = `\nReview and sign off here: ${origin}/approve/${rawTok}\n`;
      } catch {
        /* ignore */
      }
    }
  } else if (reminder.briefId) {
    const brief = db().briefs.find((b) => b.id === reminder.briefId && b.userId === user.id);
    const qs = (Array.isArray(brief?.questions) ? brief.questions : []) as Array<{ question?: string }>;
    if (qs.length > 0) {
      extraDetails = `\nOpen questions:\n${qs.slice(0, 6).map((q, idx) => `${idx + 1}. ${q.question ?? ''}`).join('\n')}\n`;
    }
  }

  const greetingName = reminder.clientName.trim() || 'there';
  const subject =
    reminder.kind === 'pending_approval'
      ? `Friendly reminder: Sign-off pending for ${reminder.projectTitle}`
      : reminder.kind === 'overdue_feedback'
        ? `Following up: Feedback needed on ${reminder.projectTitle}`
        : `Quick reminder: Open questions for ${reminder.projectTitle}`;

  const text = `Hi ${greetingName},\n\nJust checking in regarding "${reminder.projectTitle}".\n\n${reminder.summary}${extraDetails}\nOnce confirmed, we can lock the milestone dates and move right ahead.\n\nBest regards,\n${user.name}`;

  return sendMail(
    {
      to: reminder.clientEmail,
      subject,
      text,
      replyTo: isValidEmail(user.email) ? user.email : undefined,
    },
    user.mailConfig,
  );
}

app.get('/api/reminders', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const result = await mutate((state) => syncUserRemindersInState(state, userId));
  res.json(result);
});

app.patch('/api/reminders/settings', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const cadenceRaw = Number(req.body?.cadenceDays);
  const cadenceDays = Number.isFinite(cadenceRaw) ? Math.max(1, Math.min(30, Math.round(cadenceRaw))) : 3;

  const result = await mutate((state) => {
    const user = state.users.find((u) => u.id === userId);
    if (!user) return null;
    const prev = effectiveReminderSettings(user);
    user.reminderSettings = {
      ...prev,
      autoRemindEnabled:
        typeof req.body?.autoRemindEnabled === 'boolean' ? req.body.autoRemindEnabled : prev.autoRemindEnabled,
      cadenceDays: 'cadenceDays' in (req.body ?? {}) ? cadenceDays : prev.cadenceDays,
      remindApprovals:
        typeof req.body?.remindApprovals === 'boolean' ? req.body.remindApprovals : prev.remindApprovals,
      remindQuestions:
        typeof req.body?.remindQuestions === 'boolean' ? req.body.remindQuestions : prev.remindQuestions,
      remindOverdue:
        typeof req.body?.remindOverdue === 'boolean' ? req.body.remindOverdue : prev.remindOverdue,
    };
    return syncUserRemindersInState(state, userId);
  });

  if (!result) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  res.json(result);
});

app.patch('/api/reminders/:id', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const id = String(req.params.id ?? '');
  if (!isValidRecordId(id)) {
    res.status(400).json({ error: 'Invalid reminder ID.' });
    return;
  }

  let updated: ReminderRecord | null = null;
  await mutate((state) => {
    const target = state.reminders.find((r) => r.id === id && r.userId === userId);
    if (!target) return;
    if (typeof req.body?.autoSend === 'boolean') target.autoSend = req.body.autoSend;
    if (typeof req.body?.clientEmail === 'string') {
      const email = cleanText(req.body.clientEmail, 320).trim();
      if (!email || isValidEmail(email)) target.clientEmail = email;
    }
    if (typeof req.body?.clientName === 'string') target.clientName = cleanText(req.body.clientName, 120).trim();
    if (req.body?.status === 'dismissed') target.status = 'dismissed';
    if (typeof req.body?.snoozeDays === 'number' && req.body.snoozeDays > 0) {
      target.dueAt = new Date(Date.now() + Math.min(30, req.body.snoozeDays) * 86400_000).toISOString();
      if (target.status === 'overdue') target.status = 'pending';
    }
    target.updatedAt = new Date().toISOString();
    updated = { ...target };
  });

  if (!updated) {
    res.status(404).json({ error: 'Reminder not found.' });
    return;
  }
  res.json({ reminder: updated });
});

app.post('/api/reminders/:id/send', requireAuth, async (req: AuthedRequest, res) => {
  if (!rateLimit(`rem-send:${req.user!.id}`, 20, 10 * 60_000)) {
    res.status(429).json({ error: 'Too many reminders sent recently. Please wait a moment.' });
    return;
  }
  const userId = req.user!.id;
  const id = String(req.params.id ?? '');
  const user = getUserRecord(userId);
  const target = db().reminders.find((r) => r.id === id && r.userId === userId);
  if (!user || !target) {
    res.status(404).json({ error: 'Reminder not found.' });
    return;
  }

  const candidateEmail = cleanText(req.body?.clientEmail ?? target.clientEmail, 320).trim();
  const candidateName = cleanText(req.body?.clientName ?? target.clientName, 120).trim();
  const prepared: ReminderRecord = { ...target, clientEmail: candidateEmail, clientName: candidateName };

  const mailRes = await sendReminderEmailForRecord(safeResetOrigin(req), user, prepared);
  const nowIso = new Date().toISOString();

  await mutate((state) => {
    const rec = state.reminders.find((r) => r.id === id && r.userId === userId);
    if (!rec) return;
    rec.clientEmail = candidateEmail;
    rec.clientName = candidateName;
    rec.updatedAt = nowIso;
    if (mailRes.ok) {
      rec.status = 'sent';
      rec.sentCount += 1;
      rec.lastSentAt = nowIso;
      rec.lastError = null;
    } else {
      rec.lastError = mailRes.error ?? 'Could not deliver reminder.';
    }
  });

  const saved = db().reminders.find((r) => r.id === id && r.userId === userId);
  if (!mailRes.ok) {
    res.status(400).json({ error: mailRes.error || 'Could not send reminder.', reminder: saved });
    return;
  }
  res.json({ reminder: saved });
});

app.post('/api/reminders/sweep', requireAuth, async (req: AuthedRequest, res) => {
  if (!rateLimit(`rem-sweep:${req.user!.id}`, 6, 10 * 60_000)) {
    res.status(429).json({ error: 'Please wait a few minutes before running another reminder sweep.' });
    return;
  }
  const userId = req.user!.id;
  const user = getUserRecord(userId);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  if (!mailConfig(user.mailConfig).configured) {
    res.status(400).json({ error: 'Configure email delivery in Settings first before sending automatic reminders.' });
    return;
  }

  const synced = await mutate((state) => syncUserRemindersInState(state, userId));
  const due = synced.reminders.filter(
    (r) => r.autoSend && (r.status === 'overdue' || r.status === 'pending') && isValidEmail(r.clientEmail) && (!r.lastSentAt || Date.now() - new Date(r.lastSentAt).getTime() >= 86400_000),
  );

  let sentCount = 0;
  let failedCount = 0;
  const origin = safeResetOrigin(req);

  for (const item of due.slice(0, 10)) {
    const mailRes = await sendReminderEmailForRecord(origin, user, item);
    const nowIso = new Date().toISOString();
    await mutate((state) => {
      const rec = state.reminders.find((r) => r.id === item.id && r.userId === userId);
      if (!rec) return;
      rec.updatedAt = nowIso;
      if (mailRes.ok) {
        rec.status = 'sent';
        rec.sentCount += 1;
        rec.lastSentAt = nowIso;
        rec.lastError = null;
      } else {
        rec.lastError = mailRes.error ?? 'Failed to send.';
      }
    });
    if (mailRes.ok) sentCount += 1;
    else failedCount += 1;
  }

  const after = await mutate((state) => {
    const targetUser = state.users.find((u) => u.id === userId);
    if (targetUser) {
      targetUser.reminderSettings = {
        ...effectiveReminderSettings(targetUser),
        lastSweepAt: new Date().toISOString(),
      };
    }
    return syncUserRemindersInState(state, userId);
  });

  res.json({ ...after, sentCount, failedCount });
});

/* ------------------------------------------- timelines & google calendar */

function normalizeIsoCalendarDate(candidate: unknown, fallback: string): string {
  if (typeof candidate !== 'string') return fallback;
  const trimmed = candidate.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return fallback;
  const dt = new Date(`${trimmed}T00:00:00Z`);
  return !Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === trimmed ? trimmed : fallback;
}

function normalizeTimelinePhases(
  rawPhases: unknown[],
  fallbackPhases: ProjectTimelineRecord['phases'],
): ProjectTimelineRecord['phases'] {
  const safeDefaultDate = fallbackPhases[0]?.targetDate || new Date().toISOString().slice(0, 10);
  return rawPhases
    .filter((p): p is Record<string, unknown> => Boolean(p) && typeof p === 'object')
    .slice(0, 16)
    .map((phase, idx) => {
      const fb = fallbackPhases[idx];
      const targetDate = normalizeIsoCalendarDate(phase.targetDate, fb?.targetDate ?? safeDefaultDate);
      const rawTasks = Array.isArray(phase.tasks) ? phase.tasks : [];
      const tasks = rawTasks
        .filter((t): t is Record<string, unknown> => Boolean(t) && typeof t === 'object')
        .slice(0, 40)
        .map((task, tIdx) => {
          const est = Number(task.estimatedHours);
          const rem = Number(task.reminderMinutes);
          return {
            id: cleanText(task.id, 60).trim() || `tsk-${idx + 1}-${tIdx + 1}`,
            title: cleanText(task.title, 200).trim() || 'Project task',
            owner: (task.owner === 'Client' ? 'Client' : 'Developer') as 'Developer' | 'Client',
            dueDate: normalizeIsoCalendarDate(task.dueDate, targetDate),
            completed: Boolean(task.completed),
            estimatedHours: Number.isFinite(est) ? Math.max(0.5, Math.min(500, est)) : 4,
            reminderMinutes: Number.isFinite(rem) ? Math.max(15, Math.min(43200, Math.round(rem))) : 1440,
          };
        });
      return {
        id: cleanText(phase.id, 60).trim() || `ph-${idx + 1}`,
        number: cleanText(phase.number, 10).trim() || String(idx + 1).padStart(2, '0'),
        title: cleanText(phase.title, 160).trim() || `Phase ${idx + 1}`,
        milestoneTitle: cleanText(phase.milestoneTitle, 160).trim() || `Phase ${idx + 1} milestone`,
        targetDate,
        summary: cleanText(phase.summary, 400).trim(),
        tasks,
      };
    });
}

function ensureCalendarFeedToken(state: DbShape, userId: string): string {
  const user = state.users.find((u) => u.id === userId);
  if (!user) return '';
  if (user.encryptedCalendarFeedToken && user.calendarFeedTokenHash) {
    try {
      const decrypted = decryptSecret(user.encryptedCalendarFeedToken);
      if (decrypted) return decrypted;
    } catch {
      /* regenerate cleanly if decrypt fails */
    }
  }
  // Migrate legacy plaintext calendarFeedToken into hash + encrypted storage
  const rawToken = user.calendarFeedToken?.trim() || randomToken();
  user.calendarFeedTokenHash = hashToken(rawToken);
  user.encryptedCalendarFeedToken = encryptSecret(rawToken);
  delete user.calendarFeedToken;
  return rawToken;
}

app.get('/api/calendar/status', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const feedToken = await mutate((state) => ensureCalendarFeedToken(state, userId));
  const origin = safeResetOrigin(req);
  const user = getUserRecord(userId);
  res.json({
    googleOAuthConfigured: Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()),
    connectedEmail: user?.googleCalendar?.connectedEmail ?? null,
    feedUrl: feedToken ? `${origin}/api/calendar/feed/${encodeURIComponent(feedToken)}.ics` : null,
  });
});

app.get('/api/calendar/feed/:tokenFile', async (req, res) => {
  if (!rateLimit(`cal-feed:${req.ip}`, 60, 10 * 60_000)) {
    res.status(429).end();
    return;
  }
  const rawParam = String(req.params.tokenFile ?? '').replace(/\.ics$/i, '');
  if (!rawParam || rawParam.length > 200) {
    res.status(404).end();
    return;
  }
  const hashed = hashToken(rawParam);
  const user = db().users.find(
    (u) =>
      (u.calendarFeedTokenHash && constantTimeHexMatch(u.calendarFeedTokenHash, hashed)) ||
      (!u.calendarFeedTokenHash && u.calendarFeedToken === rawParam),
  );
  if (!user) {
    res.status(404).end();
    return;
  }
  const userTimelines = db().timelines.filter((t) => t.userId === user.id);
  const combinedPhases = userTimelines.flatMap((tl) =>
    tl.phases.map((p) => ({
      ...p,
      milestoneTitle: `${tl.projectTitle}: ${p.milestoneTitle}`,
      id: `${tl.id}-${p.id}`,
    })),
  );
  const ics = buildTimelineIcs({
    id: user.id,
    projectTitle: `${user.name}'s BriefReady Schedule`,
    phases: combinedPhases,
  });
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', 'inline; filename="briefready-schedule.ics"');
  res.send(ics);
});

app.get('/api/timelines', requireAuth, (req: AuthedRequest, res) => {
  const timelines = db()
    .timelines.filter((t) => t.userId === req.user!.id)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  res.json({ timelines });
});

app.post('/api/timelines/generate', requireAuth, async (req: AuthedRequest, res) => {
  if (!rateLimit(`timeline-gen:${req.user!.id}`, 30, 10 * 60_000)) {
    res.status(429).json({ error: 'Too many timeline requests. Please wait a moment.' });
    return;
  }
  const userId = req.user!.id;
  const briefId = cleanText(req.body?.briefId, 100).trim();
  const brief = briefId ? ownedBrief(userId, briefId) : undefined;
  const projectTitle = cleanText(req.body?.projectTitle ?? brief?.title, 200).trim() || 'Untitled project';
  const startDate = cleanText(req.body?.startDate, 20).trim();
  const targetLaunchDate = cleanText(req.body?.targetLaunchDate, 20).trim();
  const analysis = (brief?.analysis ?? {}) as { confirmed?: Array<Record<string, unknown>> };

  const generated = generateTimelineFromBrief({
    projectTitle,
    originalRequest: brief?.originalRequest ?? '',
    confirmed: Array.isArray(analysis.confirmed) ? (analysis.confirmed as never) : [],
    briefSections: (brief?.briefSections as never) ?? [],
    deliverables: (brief?.deliverables as never) ?? [],
    startDate: /^\d{4}-\d{2}-\d{2}$/.test(startDate) ? startDate : undefined,
    targetLaunchDate: /^\d{4}-\d{2}-\d{2}$/.test(targetLaunchDate) ? targetLaunchDate : undefined,
  });

  const nowIso = new Date().toISOString();
  const existing = brief ? db().timelines.find((t) => t.userId === userId && t.briefId === brief.id) : undefined;
  const record: ProjectTimelineRecord = {
    id: existing?.id ?? newId('tml'),
    userId,
    briefId: brief?.id ?? null,
    projectTitle: generated.projectTitle,
    startDate: generated.startDate,
    targetLaunchDate: generated.targetLaunchDate,
    phases: generated.phases,
    googleSyncedAt: existing?.googleSyncedAt ?? null,
    createdAt: existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
  };

  await mutate((state) => {
    if (existing) {
      state.timelines = state.timelines.map((t) => (t.id === record.id ? record : t));
    } else {
      state.timelines.push(record);
    }
  });

  res.status(existing ? 200 : 201).json({ timeline: record });
});

app.patch('/api/timelines/:id', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const id = String(req.params.id ?? '');
  if (!isValidRecordId(id)) {
    res.status(400).json({ error: 'Invalid timeline ID.' });
    return;
  }

  let updated: ProjectTimelineRecord | null = null;
  await mutate((state) => {
    const target = state.timelines.find((t) => t.id === id && t.userId === userId);
    if (!target) return;
    if (typeof req.body?.projectTitle === 'string') {
      target.projectTitle = cleanText(req.body.projectTitle, 200).trim() || target.projectTitle;
    }
    if (typeof req.body?.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.startDate)) {
      target.startDate = req.body.startDate;
    }
    if (typeof req.body?.targetLaunchDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.targetLaunchDate)) {
      target.targetLaunchDate = req.body.targetLaunchDate;
    }
    if (Array.isArray(req.body?.phases)) {
      const sanitized = sanitizeJsonValue(req.body.phases);
      if (Array.isArray(sanitized)) {
        target.phases = normalizeTimelinePhases(sanitized, target.phases);
      }
    }
    if (req.body?.markGoogleSynced) {
      target.googleSyncedAt = new Date().toISOString();
    }
    target.updatedAt = new Date().toISOString();
    updated = { ...target };
  });

  if (!updated) {
    res.status(404).json({ error: 'Timeline not found.' });
    return;
  }
  res.json({ timeline: updated });
});

app.delete('/api/timelines/:id', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const id = String(req.params.id ?? '');
  const existing = isValidRecordId(id) && db().timelines.find((t) => t.id === id && t.userId === userId);
  if (!existing) {
    res.status(404).json({ error: 'Timeline not found.' });
    return;
  }
  await mutate((state) => {
    state.timelines = state.timelines.filter((t) => t.id !== id);
  });
  res.json({ ok: true });
});

app.get('/api/timelines/:id/ics', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const id = String(req.params.id ?? '');
  const target = isValidRecordId(id) ? db().timelines.find((t) => t.id === id && t.userId === userId) : undefined;
  if (!target) {
    res.status(404).json({ error: 'Timeline not found.' });
    return;
  }
  const ics = buildTimelineIcs(target);
  const slug =
    target.projectTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'timeline';
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${slug}-schedule.ics"`);
  res.send(ics);
});

/* ------------------------------------------- digital sign-offs & approvals */

function publicApprovalOwnerView(record: ApprovalRecord, origin: string) {
  let shareToken = '';
  try {
    shareToken = decryptSecret(record.encryptedShareToken);
  } catch {
    shareToken = '';
  }
  return {
    id: record.id,
    briefId: record.briefId,
    projectTitle: record.projectTitle,
    kind: record.kind,
    version: record.version,
    title: record.title,
    summary: record.summary,
    quotationAmount: record.quotationAmount,
    items: record.items,
    snapshotHash: record.snapshotHash,
    shareUrl: shareToken ? `${origin}/approve/${shareToken}` : '',
    status: record.status,
    clientName: record.clientName,
    clientEmail: record.clientEmail,
    acknowledgementText: record.acknowledgementText,
    signedByName: record.signedByName,
    signedByEmail: record.signedByEmail,
    signedAt: record.signedAt,
    clientComment: record.clientComment,
    events: record.events,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

app.get('/api/approvals', requireAuth, (req: AuthedRequest, res) => {
  const origin = safeResetOrigin(req);
  const approvals = db()
    .approvals.filter((a) => a.userId === req.user!.id)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((a) => publicApprovalOwnerView(a, origin));
  res.json({ approvals });
});

app.post('/api/approvals', requireAuth, async (req: AuthedRequest, res) => {
  if (!rateLimit(`approvals:${req.user!.id}`, 30, 10 * 60_000)) {
    res.status(429).json({ error: 'Too many sign-off requests created recently.' });
    return;
  }
  const userId = req.user!.id;
  const user = getUserRecord(userId);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }

  const briefId = cleanText(req.body?.briefId, 100).trim();
  const brief = briefId ? ownedBrief(userId, briefId) : undefined;
  const kind: ApprovalRecord['kind'] =
    req.body?.kind === 'quotation' || req.body?.kind === 'scope_change' ? req.body.kind : 'brief';
  const projectTitle = cleanText(req.body?.projectTitle ?? brief?.title, 200).trim() || 'Untitled project';
  const title =
    cleanText(req.body?.title, 200).trim() ||
    (kind === 'quotation'
      ? `${projectTitle} — Quotation`
      : kind === 'scope_change'
        ? `${projectTitle} — Scope Change`
        : `${projectTitle} — Project Brief`);
  const summary = cleanText(req.body?.summary, 4000).trim();
  const quotationAmount = cleanText(req.body?.quotationAmount, 80).trim();
  const clientName = cleanText(req.body?.clientName, 120).trim();
  const clientEmail = cleanText(req.body?.clientEmail, 320).trim().toLowerCase();
  if (clientEmail && !isValidEmail(clientEmail)) {
    res.status(400).json({ error: 'Enter a valid client email address.' });
    return;
  }

  const rawItems: unknown[] = Array.isArray(req.body?.items)
    ? req.body.items
    : (brief?.deliverables as Array<{ name?: string }> | undefined)?.map((d) => d.name ?? '') ?? [];
  const items = rawItems
    .map((i) => cleanText(i, 300).trim())
    .filter(Boolean)
    .slice(0, 40);

  if (!summary && items.length === 0) {
    res.status(400).json({ error: 'Add a summary or deliverables list before creating a sign-off record.' });
    return;
  }

  const existingCount = db().approvals.filter(
    (a) => a.userId === userId && a.briefId === (brief?.id ?? null) && a.kind === kind,
  ).length;
  const version = cleanText(req.body?.version, 20).trim() || `v${existingCount + 1}.0`;
  const acknowledgementText =
    cleanText(req.body?.acknowledgementText, 500).trim() ||
    `I confirm I have reviewed ${title} (${version}) and approve the listed scope, deliverables, and terms.`;

  const snapshotPayload = JSON.stringify({ projectTitle, kind, version, title, summary, quotationAmount, items });
  const snapshotHash = createHash('sha256').update(snapshotPayload).digest('hex');

  const rawShareToken = randomToken();
  const shareTokenHash = hashToken(rawShareToken);
  const encryptedShareToken = encryptSecret(rawShareToken);
  const nowIso = new Date().toISOString();
  const origin = safeResetOrigin(req);
  const shareUrl = `${origin}/approve/${rawShareToken}`;

  const events: ApprovalEventRecord[] = [
    {
      id: newId('evt'),
      type: 'created',
      actor: user.name,
      timestamp: nowIso,
      version,
      note: `Created ${kind.replace('_', ' ')} sign-off snapshot (${snapshotHash.slice(0, 12)}).`,
    },
  ];

  const sendInvite = Boolean(req.body?.sendInvite) && Boolean(clientEmail);
  let inviteError: string | null = null;
  if (sendInvite) {
    if (mailConfig(user.mailConfig).configured) {
      const mailRes = await sendMail(
        {
          to: clientEmail,
          subject: `Action needed: Review & approve ${title} (${version})`,
          text: `Hi ${clientName || 'there'},\n\nPlease review and record your digital acknowledgement for "${title}" (${version}).\n${quotationAmount ? `\nQuotation amount: ${quotationAmount}\n` : ''}\nReview & approve here: ${shareUrl}\n\nThank you,\n${user.name}`,
          replyTo: isValidEmail(user.email) ? user.email : undefined,
        },
        user.mailConfig,
      );
      if (mailRes.ok) {
        events.push({
          id: newId('evt'),
          type: 'shared',
          actor: user.name,
          timestamp: new Date().toISOString(),
          version,
          note: `Sign-off invitation emailed to ${clientEmail}.`,
        });
      } else {
        inviteError = mailRes.error ?? 'Could not email sign-off invite.';
      }
    } else {
      inviteError = 'Email delivery is not configured — share the generated link manually.';
    }
  }

  const record: ApprovalRecord = {
    id: newId('apr'),
    userId,
    briefId: brief?.id ?? null,
    projectTitle,
    kind,
    version,
    title,
    summary,
    quotationAmount,
    items,
    snapshotHash,
    shareTokenHash,
    encryptedShareToken,
    status: 'pending',
    clientName,
    clientEmail,
    acknowledgementText,
    signedByName: null,
    signedByEmail: null,
    signedAt: null,
    clientComment: null,
    events,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await mutate((state) => {
    state.approvals.push(record);
  });

  res.status(201).json({
    approval: publicApprovalOwnerView(record, origin),
    inviteError,
  });
});

app.delete('/api/approvals/:id', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const id = String(req.params.id ?? '');
  const existing = isValidRecordId(id) && db().approvals.find((a) => a.id === id && a.userId === userId);
  if (!existing) {
    res.status(404).json({ error: 'Approval record not found.' });
    return;
  }
  await mutate((state) => {
    state.approvals = state.approvals.filter((a) => a.id !== id);
    state.reminders = state.reminders.filter((r) => r.targetRefId !== `app:${id}`);
  });
  res.json({ ok: true });
});

app.get('/api/approvals/public/:token', async (req, res) => {
  if (!rateLimit(`apr-view:${req.ip}`, 120, 10 * 60_000)) {
    res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
    return;
  }
  const token = cleanText(req.params.token, 200).trim();
  if (!token) {
    res.status(404).json({ error: 'Sign-off link not found.' });
    return;
  }
  const hashed = hashToken(token);
  const record = db().approvals.find((a) => a.shareTokenHash === hashed);
  if (!record) {
    res.status(404).json({ error: 'This sign-off link is invalid or has been removed.' });
    return;
  }
  const owner = getUserRecord(record.userId);
  res.json({
    approval: {
      projectTitle: record.projectTitle,
      kind: record.kind,
      version: record.version,
      title: record.title,
      summary: record.summary,
      quotationAmount: record.quotationAmount,
      items: record.items,
      snapshotHash: record.snapshotHash,
      status: record.status,
      clientName: record.clientName,
      acknowledgementText: record.acknowledgementText,
      signedByName: record.signedByName,
      signedAt: record.signedAt,
      clientComment: record.clientComment,
      events: record.events,
      developerName: owner?.name ?? 'BriefReady Studio',
      createdAt: record.createdAt,
    },
  });
});

app.post('/api/approvals/public/:token/respond', async (req, res) => {
  if (!rateLimit(`apr-sign:${req.ip}`, 20, 10 * 60_000)) {
    res.status(429).json({ error: 'Too many submissions. Please wait a moment.' });
    return;
  }
  const token = cleanText(req.params.token, 200).trim();
  const hashed = hashToken(token);
  const existing = db().approvals.find((a) => a.shareTokenHash === hashed);
  if (!existing) {
    res.status(404).json({ error: 'Sign-off link not found.' });
    return;
  }
  if (existing.status === 'approved') {
    res.status(409).json({ error: 'This version has already been digitally approved.' });
    return;
  }

  const decision = req.body?.decision === 'changes_requested' ? 'changes_requested' : 'approved';
  const signedByName = cleanText(req.body?.signedByName, 120).trim();
  const signedByEmail = cleanText(req.body?.signedByEmail, 320).trim().toLowerCase();
  const comment = cleanText(req.body?.comment, 1000).trim();

  if (signedByName.length < 2) {
    res.status(400).json({ error: 'Enter your full name to record your digital acknowledgement.' });
    return;
  }
  if (signedByEmail && !isValidEmail(signedByEmail)) {
    res.status(400).json({ error: 'Enter a valid email address.' });
    return;
  }
  if (decision === 'changes_requested' && !comment) {
    res.status(400).json({ error: 'Add a brief note describing the requested changes.' });
    return;
  }

  const nowIso = new Date().toISOString();
  let updated: ApprovalRecord | null = null;
  await mutate((state) => {
    const target = state.approvals.find((a) => a.id === existing.id);
    if (!target) return;
    target.status = decision;
    target.signedByName = signedByName;
    target.signedByEmail = signedByEmail || target.clientEmail || null;
    target.signedAt = nowIso;
    target.clientComment = comment || null;
    target.updatedAt = nowIso;
    target.events.push({
      id: newId('evt'),
      type: decision,
      actor: signedByName,
      timestamp: nowIso,
      version: target.version,
      note:
        decision === 'approved'
          ? `Digitally approved by ${signedByName}${comment ? ` — "${comment}"` : ''}.`
          : `Changes requested by ${signedByName}: "${comment}".`,
    });
    updated = { ...target };
  });

  if (!updated) {
    res.status(404).json({ error: 'Sign-off record not found.' });
    return;
  }
  const finalRecord = updated as ApprovalRecord;
  res.json({
    approval: {
      status: finalRecord.status,
      signedByName: finalRecord.signedByName,
      signedAt: finalRecord.signedAt,
      clientComment: finalRecord.clientComment,
      events: finalRecord.events,
    },
  });
});

/* ------------------------------------------- simulated courtroom dispute */

app.get('/api/courtroom/cases', requireAuth, (req: AuthedRequest, res) => {
  const cases = db()
    .courtroomCases.filter((c) => c.userId === req.user!.id)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  res.json({ cases });
});

app.post('/api/courtroom/cases', requireAuth, async (req: AuthedRequest, res) => {
  if (!rateLimit(`courtroom:${req.user!.id}`, 20, 10 * 60_000)) {
    res.status(429).json({ error: 'Too many courtroom simulations run recently. Please wait a moment.' });
    return;
  }
  const userId = req.user!.id;
  const briefId = cleanText(req.body?.briefId, 100).trim();
  const brief = ownedBrief(userId, briefId);
  if (!brief) {
    res.status(404).json({ error: 'Select an existing saved project to start a courtroom simulation.' });
    return;
  }

  const disputedFeature = cleanText(req.body?.disputedFeature, 240).trim();
  if (disputedFeature.length < 2) {
    res.status(400).json({ error: 'Identify the disputed feature or deliverable.' });
    return;
  }

  const user = getUserRecord(userId);
  const relatedEmails = db().emails.filter((e) => e.userId === userId && e.briefId === brief.id);
  const relatedApprovals = db().approvals.filter((a) => a.userId === userId && a.briefId === brief.id);
  const clientName =
    cleanText(req.body?.clientName, 120).trim() ||
    relatedApprovals[0]?.clientName ||
    relatedEmails.find((e) => e.clientName)?.clientName ||
    'Client';
  const developerName = cleanText(req.body?.developerName, 120).trim() || user?.name || 'Developer';
  const caseTitle =
    cleanText(req.body?.caseTitle, 200).trim() || `${brief.title} — "${disputedFeature}" Scope Review`;
  const claimSummary = cleanText(req.body?.claimSummary, 1000).trim();

  const rawDocs: Array<{ title?: unknown; content?: unknown }> = Array.isArray(req.body?.supportingDocs)
    ? req.body.supportingDocs
    : [];
  const nowIso = new Date().toISOString();
  const supportingDocs = rawDocs
    .map((doc) => ({
      id: newId('doc'),
      title: cleanText(doc?.title, 140).trim() || 'Supporting note',
      content: cleanText(doc?.content, 4000).trim(),
      addedAt: nowIso,
    }))
    .filter((doc) => doc.content.length > 0)
    .slice(0, 8);

  const sim = await runCourtroomSimulation({
    brief,
    emails: relatedEmails,
    approvals: relatedApprovals,
    caseMeta: {
      caseTitle,
      projectTitle: brief.title,
      clientName,
      developerName,
      disputedFeature,
      claimSummary,
    },
    supportingDocs,
  });

  const record: CourtroomCaseRecord = {
    id: newId('crt'),
    userId,
    briefId: brief.id,
    projectTitle: brief.title,
    caseTitle,
    clientName,
    developerName,
    disputedFeature,
    claimSummary,
    supportingDocs,
    aiMode: sim.aiMode,
    aiNotice: sim.aiNotice,
    status: 'in_session',
    currentStage: 1,
    evidence: sim.evidence,
    turns: sim.turns,
    benchAnswers: [],
    verdict: sim.verdict,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await mutate((state) => {
    state.courtroomCases.push(record);
  });

  res.status(201).json({ caseRecord: record });
});

app.post('/api/courtroom/cases/:id/advance', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const id = String(req.params.id ?? '');
  if (!isValidRecordId(id)) {
    res.status(400).json({ error: 'Invalid case ID.' });
    return;
  }

  let updated: CourtroomCaseRecord | null = null;
  await mutate((state) => {
    const target = state.courtroomCases.find((c) => c.id === id && c.userId === userId);
    if (!target) return;
    const requested = Number(req.body?.stage);
    const nextStage = Number.isFinite(requested) && requested >= 1 && requested <= 7
      ? (Math.round(requested) as CourtroomCaseRecord['currentStage'])
      : (Math.min(7, target.currentStage + 1) as CourtroomCaseRecord['currentStage']);
    target.currentStage = nextStage;
    if (nextStage === 7) target.status = 'verdict_delivered';
    target.updatedAt = new Date().toISOString();
    updated = { ...target };
  });

  if (!updated) {
    res.status(404).json({ error: 'Courtroom case not found.' });
    return;
  }
  res.json({ caseRecord: updated });
});

app.post('/api/courtroom/cases/:id/respond', requireAuth, async (req: AuthedRequest, res) => {
  if (!rateLimit(`courtroom-respond:${req.user!.id}`, 30, 10 * 60_000)) {
    res.status(429).json({ error: 'Too many courtroom submissions. Please wait a moment.' });
    return;
  }
  const userId = req.user!.id;
  const id = String(req.params.id ?? '');
  const existing = isValidRecordId(id) ? db().courtroomCases.find((c) => c.id === id && c.userId === userId) : undefined;
  if (!existing) {
    res.status(404).json({ error: 'Courtroom case not found.' });
    return;
  }
  const brief = existing.briefId ? ownedBrief(userId, existing.briefId) : undefined;
  if (!brief) {
    res.status(404).json({ error: 'Original project brief was removed.' });
    return;
  }

  const question = cleanText(req.body?.question, 300).trim() || 'Bench inquiry';
  const answer = cleanText(req.body?.answer, 2000).trim();
  const docTitle = cleanText(req.body?.docTitle, 140).trim();
  const docContent = cleanText(req.body?.docContent, 4000).trim();

  if (!answer && !docContent) {
    res.status(400).json({ error: 'Enter a response or supporting evidence to admit to the record.' });
    return;
  }

  const nowIso = new Date().toISOString();
  const nextDocs = docContent
    ? [...existing.supportingDocs, { id: newId('doc'), title: docTitle || 'Submitted Exhibit', content: docContent, addedAt: nowIso }].slice(-12)
    : existing.supportingDocs;
  const nextAnswers = answer
    ? [...existing.benchAnswers, { question, answer, answeredAt: nowIso }].slice(-20)
    : existing.benchAnswers;

  const relatedEmails = db().emails.filter((e) => e.userId === userId && e.briefId === brief.id);
  const relatedApprovals = db().approvals.filter((a) => a.userId === userId && a.briefId === brief.id);
  const sim = await runCourtroomSimulation({
    brief,
    emails: relatedEmails,
    approvals: relatedApprovals,
    caseMeta: {
      caseTitle: existing.caseTitle,
      projectTitle: existing.projectTitle,
      clientName: existing.clientName,
      developerName: existing.developerName,
      disputedFeature: existing.disputedFeature,
      claimSummary: existing.claimSummary,
    },
    supportingDocs: nextDocs,
    benchAnswers: nextAnswers,
  });

  let updated: CourtroomCaseRecord | null = null;
  await mutate((state) => {
    const target = state.courtroomCases.find((c) => c.id === existing.id && c.userId === userId);
    if (!target) return;
    target.supportingDocs = nextDocs;
    target.benchAnswers = nextAnswers;
    target.aiMode = sim.aiMode;
    target.aiNotice = sim.aiNotice;
    target.evidence = sim.evidence;
    target.turns = sim.turns;
    target.verdict = sim.verdict;
    target.currentStage = 7;
    target.status = 'verdict_delivered';
    target.updatedAt = nowIso;
    updated = { ...target };
  });

  res.json({ caseRecord: updated });
});

app.delete('/api/courtroom/cases/:id', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const id = String(req.params.id ?? '');
  const existing = isValidRecordId(id) && db().courtroomCases.find((c) => c.id === id && c.userId === userId);
  if (!existing) {
    res.status(404).json({ error: 'Courtroom case not found.' });
    return;
  }
  await mutate((state) => {
    state.courtroomCases = state.courtroomCases.filter((c) => c.id !== id);
  });
  res.json({ ok: true });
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
