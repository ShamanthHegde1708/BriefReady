import nodemailer from 'nodemailer';
import type { UserMailConfig } from './db.js';
import { decryptSecret, isValidEmail, parseEmailList, stripHeaderControlChars, validateExternalHost } from './security.js';

export interface MailPayload {
  to: string;
  cc?: string;
  bcc?: string;
  subject: string;
  text: string;
  replyTo?: string;
}

export interface MailResult {
  ok: boolean;
  providerId?: string;
  error?: string;
}

export interface ResolvedMailConfig {
  configured: boolean;
  provider: 'resend' | 'smtp' | null;
  from: string | undefined;
  source: 'user' | 'server' | null;
  resendApiKey?: string;
  smtpHost?: string;
  smtpPort?: number;
  smtpSecure?: boolean;
  smtpUser?: string;
  smtpPass?: string;
}

export function resolveMailConfig(userConfig?: UserMailConfig | null): ResolvedMailConfig {
  if (userConfig) {
    const from = stripHeaderControlChars(userConfig.from || '');
    const resendApiKey = decryptSecret(userConfig.resendApiKey).trim();
    if (userConfig.provider === 'resend' && from && resendApiKey) {
      return {
        configured: true,
        provider: 'resend',
        from,
        source: 'user',
        resendApiKey,
      };
    }
    const smtpPass = decryptSecret(userConfig.smtpPass);
    if (
      userConfig.provider === 'smtp' &&
      from &&
      userConfig.smtpHost?.trim() &&
      (!userConfig.smtpUser?.trim() || Boolean(smtpPass))
    ) {
      const port = Number(userConfig.smtpPort || 587);
      const validPort = Number.isFinite(port) && port > 0 && port <= 65535 ? port : 587;
      return {
        configured: true,
        provider: 'smtp',
        from,
        source: 'user',
        smtpHost: userConfig.smtpHost.trim(),
        smtpPort: validPort,
        smtpSecure: typeof userConfig.smtpSecure === 'boolean' ? userConfig.smtpSecure : validPort === 465,
        smtpUser: userConfig.smtpUser?.trim() || undefined,
        smtpPass: smtpPass || undefined,
      };
    }
  }

  const resendKey = process.env.RESEND_API_KEY?.trim();
  const smtpHost = process.env.SMTP_HOST?.trim();
  const from = process.env.MAIL_FROM ? stripHeaderControlChars(process.env.MAIL_FROM) : undefined;
  const smtpPortRaw = Number(process.env.SMTP_PORT || 587);
  const smtpPort = Number.isFinite(smtpPortRaw) && smtpPortRaw > 0 && smtpPortRaw <= 65535 ? smtpPortRaw : 587;
  const smtpSecureEnv = process.env.SMTP_SECURE;
  const smtpSecure =
    smtpSecureEnv !== undefined && smtpSecureEnv.trim() !== ''
      ? String(smtpSecureEnv).toLowerCase() === 'true'
      : smtpPort === 465;

  if (from && resendKey) {
    return {
      configured: true,
      provider: 'resend',
      from,
      source: 'server',
      resendApiKey: resendKey,
    };
  }
  if (from && smtpHost) {
    return {
      configured: true,
      provider: 'smtp',
      from,
      source: 'server',
      smtpHost,
      smtpPort,
      smtpSecure,
      smtpUser: process.env.SMTP_USER?.trim() || undefined,
      smtpPass: process.env.SMTP_PASS || undefined,
    };
  }

  return {
    configured: false,
    provider: null,
    from: from || undefined,
    source: null,
  };
}

export function mailConfig(userConfig?: UserMailConfig | null) {
  const resolved = resolveMailConfig(userConfig);
  return {
    from: resolved.from,
    configured: resolved.configured,
    provider: resolved.provider,
    source: resolved.source,
  };
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function textToHtml(text: string): string {
  const paragraphs = escapeHtml(text)
    .split(/\n{2,}/)
    .map((block) => `<p style="margin:0 0 14px 0;line-height:1.65">${block.replace(/\n/g, '<br />')}</p>`)
    .join('');
  return `<div style="font-family:Helvetica,Arial,sans-serif;font-size:15px;color:#24232B;max-width:600px">${paragraphs}</div>`;
}

function formatProviderError(error: unknown, host?: string): string {
  const message = error instanceof Error ? error.message : 'The email provider could not accept the message.';
  if (/535|invalid login|username and password not accepted|badcredentials/i.test(message)) {
    if (host && /gmail/i.test(host)) {
      return 'Gmail rejected the sign-in. Make sure 2-Step Verification is enabled and use a 16-character Google App Password (not your regular Gmail password).';
    }
    return 'SMTP authentication failed. Double-check your username and password / app password.';
  }
  if (/econnrefused|etimedout|enotfound|ehostunreach|econnreset/i.test(message)) {
    return 'Could not reach the SMTP server. Check the host, port, and SSL/TLS setting.';
  }
  return 'The email provider could not accept the message.';
}

function createSmtpTransporter(config: ResolvedMailConfig) {
  const port = config.smtpPort ?? 587;
  const secure = typeof config.smtpSecure === 'boolean' ? config.smtpSecure : port === 465;
  return nodemailer.createTransport({
    host: config.smtpHost,
    port,
    secure,
    disableFileAccess: true,
    disableUrlAccess: true,
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 20000,
    auth:
      config.smtpUser && config.smtpPass
        ? { user: config.smtpUser, pass: config.smtpPass }
        : undefined,
  });
}

export async function verifySmtpConfig(userConfig?: UserMailConfig | null): Promise<MailResult> {
  const config = resolveMailConfig(userConfig);
  if (!config.configured) {
    return { ok: false, error: 'Email service not configured.' };
  }
  if (config.provider === 'resend') {
    return { ok: true };
  }
  const hostCheck = await validateExternalHost(config.smtpHost ?? '');
  if (!hostCheck.ok) {
    return { ok: false, error: hostCheck.error };
  }
  try {
    const transporter = createSmtpTransporter(config);
    await transporter.verify();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatProviderError(error, config.smtpHost) };
  }
}

export async function sendMail(payload: MailPayload, userConfig?: UserMailConfig | null): Promise<MailResult> {
  const config = resolveMailConfig(userConfig);
  if (!config.configured || !config.from) {
    return { ok: false, error: 'Email service not configured' };
  }

  const toList = parseEmailList(payload.to).filter(isValidEmail);
  const ccList = payload.cc ? parseEmailList(payload.cc).filter(isValidEmail) : [];
  const bccList = payload.bcc ? parseEmailList(payload.bcc).filter(isValidEmail) : [];
  const subject = stripHeaderControlChars(payload.subject);
  const replyTo = payload.replyTo ? stripHeaderControlChars(payload.replyTo) : undefined;

  if (toList.length === 0) {
    return { ok: false, error: 'Enter at least one valid recipient email address.' };
  }

  try {
    if (config.provider === 'resend') {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        signal: AbortSignal.timeout(15000),
        headers: {
          Authorization: `Bearer ${config.resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: config.from,
          to: toList,
          cc: ccList.length > 0 ? ccList : undefined,
          bcc: bccList.length > 0 ? bccList : undefined,
          reply_to: replyTo,
          subject,
          text: payload.text,
          html: textToHtml(payload.text),
        }),
      });

      const data = (await response.json().catch(() => ({}))) as { id?: string; message?: string };
      if (!response.ok) {
        return {
          ok: false,
          error: data.message || `Email provider rejected the message (${response.status}).`,
        };
      }
      return { ok: true, providerId: data.id ?? 'accepted' };
    }

    if (config.provider === 'smtp') {
      const hostCheck = await validateExternalHost(config.smtpHost ?? '');
      if (!hostCheck.ok) {
        return { ok: false, error: hostCheck.error };
      }
      const transporter = createSmtpTransporter(config);

      const info = await transporter.sendMail({
        from: config.from,
        to: toList.join(', '),
        cc: ccList.length > 0 ? ccList.join(', ') : undefined,
        bcc: bccList.length > 0 ? bccList.join(', ') : undefined,
        replyTo,
        subject,
        text: payload.text,
        html: textToHtml(payload.text),
      });
      return { ok: true, providerId: info.messageId };
    }

    return { ok: false, error: 'Email service not configured' };
  } catch (error) {
    return {
      ok: false,
      error: formatProviderError(error, config.smtpHost),
    };
  }
}
