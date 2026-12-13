import { Check, Contact, Copy, Download, Expand, FileText, Github, Globe, Linkedin, Mail, Phone, X } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Wordmark } from './Brand';
import { MorphIcon } from './MotionPrimitives';
import { ProfileAvatar } from './ui';
import type { AuthUser } from '../lib/auth';
import { runWithViewTransition } from '../lib/motion';
import { useToast } from '../lib/toast';
import {
  buildSinglePageImagePdf,
  drawFittedText,
  exportCanvasAsPdf,
  roundedRectPath,
  slugifyFilename,
  triggerDownload,
} from '../utils/cardExport';
import { copyTextToClipboard } from '../utils/clipboard';

export { buildSinglePageImagePdf };

export interface BusinessCardData {
  name: string;
  email: string;
  phone?: string;
  github?: string;
  linkedin?: string;
  portfolio?: string;
  portfolioName?: string;
  avatarPhoto?: string;
  cardPrompts?: string[];
}

function normalizePrompts(prompts?: string[]): string[] {
  if (!Array.isArray(prompts)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of prompts) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim().slice(0, 90);
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length >= 3) break;
  }
  return out;
}

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function shortLinkLabel(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
}

function safeExternalUrl(raw: string, platform: 'github' | 'linkedin'): string | null {
  const trimmed = raw.trim();
  if (!trimmed || /^(javascript|data|vbscript):/i.test(trimmed)) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (platform === 'github') {
    const clean = trimmed.replace(/^@/, '').replace(/^github\.com\//i, '').replace(/^\/+/, '');
    return clean ? `https://github.com/${clean}` : null;
  }
  const clean = trimmed
    .replace(/^@/, '')
    .replace(/^(www\.)?linkedin\.com\/in\//i, '')
    .replace(/^(www\.)?linkedin\.com\//i, '')
    .replace(/^\/+/, '');
  return clean ? `https://linkedin.com/in/${clean}` : null;
}

function safePortfolioUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || /^(javascript|data|vbscript):/i.test(trimmed) || /\s/.test(trimmed)) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !parsed.hostname.includes('.')) {
      return null;
    }
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}

function escapeVCard(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

export function buildVCardContent(card: BusinessCardData, portfolioHref: string | null): string {
  const portfolioLabel = card.portfolioName?.trim();
  const prompts = normalizePrompts(card.cardPrompts);
  const noteParts = [
    portfolioLabel && portfolioHref ? `Portfolio (${portfolioLabel})` : '',
    ...prompts,
  ].filter(Boolean);
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${escapeVCard(card.name.trim() || 'BriefReady User')}`,
    card.email.trim() ? `EMAIL;TYPE=INTERNET:${escapeVCard(card.email.trim())}` : '',
    card.phone?.trim() ? `TEL;TYPE=CELL:${escapeVCard(card.phone.trim())}` : '',
    portfolioHref ? `URL;TYPE=Portfolio:${escapeVCard(portfolioHref)}` : '',
    card.github?.trim() ? `URL;TYPE=GitHub:${escapeVCard(card.github.trim())}` : '',
    card.linkedin?.trim() ? `URL;TYPE=LinkedIn:${escapeVCard(card.linkedin.trim())}` : '',
    noteParts.length > 0 ? `NOTE:${escapeVCard(noteParts.join(' · '))}` : '',
    'END:VCARD',
  ].filter(Boolean);
  return `${lines.join('\r\n')}\r\n`;
}

async function renderCardCanvas(
  card: BusinessCardData,
  safePortfolioHref: string | null,
  safeGithubUrl: string | null,
  safeLinkedinUrl: string | null,
): Promise<HTMLCanvasElement | null> {
  const styles = getComputedStyle(document.documentElement);
  const readVar = (name: string, fallback: string) => styles.getPropertyValue(name).trim() || fallback;

  const bgSurface = readVar('--surface', '#ffffff');
  const bgSurface2 = readVar('--surface-2', '#f7f7f6');
  const ink = readVar('--ink', '#18181b');
  const muted = readVar('--muted', '#52525b');
  const faint = readVar('--faint', '#71717a');
  const accent = readVar('--accent', '#0d9488');
  const accentStrong = readVar('--accent-strong', accent);
  const accentTint = readVar('--accent-tint', 'rgba(13, 148, 136, 0.14)');
  const line = readVar('--line', '#e4e4e7');
  const headingFont = readVar('--font-heading', 'Inter, system-ui, sans-serif');
  const uiFont = readVar('--font-ui', 'Inter, system-ui, sans-serif');

  const width = 1040;
  const height = 600;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = bgSurface2;
  ctx.fillRect(0, 0, width, height);

  const pad = 28;
  const cardW = width - pad * 2;
  const cardH = height - pad * 2;
  roundedRectPath(ctx, pad, pad, cardW, cardH, 32);
  ctx.fillStyle = bgSurface;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = line;
  ctx.stroke();

  ctx.save();
  roundedRectPath(ctx, pad, pad, cardW, cardH, 32);
  ctx.clip();
  const glow = ctx.createRadialGradient(width - 140, 120, 20, width - 140, 120, 340);
  glow.addColorStop(0, accentTint);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(pad, pad, cardW, cardH);
  ctx.restore();

  const markX = pad + 44;
  const markY = pad + 42;
  roundedRectPath(ctx, markX, markY, 34, 34, 10);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  roundedRectPath(ctx, markX + 8, markY + 9, 12, 4, 2);
  ctx.fill();
  roundedRectPath(ctx, markX + 8, markY + 16, 17, 4, 2);
  ctx.fill();
  roundedRectPath(ctx, markX + 8, markY + 23, 9, 4, 2);
  ctx.fill();

  ctx.fillStyle = ink;
  ctx.font = `700 22px ${headingFont}`;
  ctx.fillText('BriefReady', markX + 46, markY + 25);

  ctx.fillStyle = faint;
  ctx.font = `600 13px ${uiFont}`;
  ctx.textAlign = 'right';
  ctx.fillText('BUSINESS CARD', width - pad - 44, markY + 22);
  ctx.textAlign = 'left';

  const avatarCx = markX + 42;
  const avatarCy = markY + 122;
  const avatarR = 42;
  const loadedAvatar = card.avatarPhoto ? await loadImageElement(card.avatarPhoto) : null;

  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR, 0, Math.PI * 2);
  ctx.fillStyle = accentTint;
  ctx.fill();
  ctx.clip();

  if (loadedAvatar && loadedAvatar.naturalWidth > 0 && loadedAvatar.naturalHeight > 0) {
    const srcSize = Math.min(loadedAvatar.naturalWidth, loadedAvatar.naturalHeight);
    const sx = (loadedAvatar.naturalWidth - srcSize) / 2;
    const sy = (loadedAvatar.naturalHeight - srcSize) / 2;
    ctx.drawImage(
      loadedAvatar,
      sx,
      sy,
      srcSize,
      srcSize,
      avatarCx - avatarR,
      avatarCy - avatarR,
      avatarR * 2,
      avatarR * 2,
    );
  } else {
    ctx.fillStyle = accentStrong;
    ctx.beginPath();
    ctx.arc(avatarCx, avatarCy - 11, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(avatarCx, avatarCy + 30, 24, Math.PI, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = accent;
  ctx.stroke();

  const prompts = normalizePrompts(card.cardPrompts);
  const nameX = avatarCx + avatarR + 28;
  const textMaxW = width - nameX - pad - 44;
  ctx.fillStyle = ink;
  ctx.font = `700 40px ${headingFont}`;
  drawFittedText(ctx, card.name, nameX, prompts[0] ? avatarCy - 2 : avatarCy + 12, textMaxW);

  if (prompts[0]) {
    ctx.fillStyle = muted;
    ctx.font = `500 18px ${uiFont}`;
    drawFittedText(ctx, prompts[0], nameX, avatarCy + 30, textMaxW);
  }

  let dividerY = avatarCy + 72;
  const extraPrompts = prompts.slice(1);
  if (extraPrompts.length > 0) {
    const badgeY = avatarCy + 54;
    let cursorX = markX;
    ctx.font = `600 12px ${uiFont}`;
    for (const badge of extraPrompts) {
      const textW = Math.min(ctx.measureText(badge).width, 400);
      const pillW = textW + 22;
      if (cursorX + pillW > width - pad - 44) break;
      roundedRectPath(ctx, cursorX, badgeY, pillW, 24, 12);
      ctx.fillStyle = accentTint;
      ctx.fill();
      ctx.fillStyle = ink;
      drawFittedText(ctx, badge, cursorX + 11, badgeY + 16, textW);
      cursorX += pillW + 8;
    }
    dividerY = avatarCy + 90;
  }

  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(markX, dividerY);
  ctx.lineTo(width - pad - 44, dividerY);
  ctx.stroke();

  const portfolioTitle = card.portfolioName?.trim();
  const contactEntries: { label: string; value: string }[] = [{ label: 'EMAIL', value: card.email }];
  if (card.phone) contactEntries.push({ label: 'PHONE', value: card.phone });
  if (safePortfolioHref) {
    const domain = shortLinkLabel(safePortfolioHref);
    contactEntries.push({
      label: portfolioTitle ? `PORTFOLIO · ${portfolioTitle.toUpperCase()}` : 'PORTFOLIO',
      value: domain,
    });
  }
  if (safeGithubUrl) contactEntries.push({ label: 'GITHUB', value: shortLinkLabel(safeGithubUrl) });
  if (safeLinkedinUrl) contactEntries.push({ label: 'LINKEDIN', value: shortLinkLabel(safeLinkedinUrl) });

  if (safePortfolioHref) {
    const qrBoxSize = 166;
    const qrBoxX = width - pad - 44 - qrBoxSize;
    const qrBoxY = dividerY + 26;
    const leftWidth = qrBoxX - markX - 36;

    contactEntries.forEach((entry, index) => {
      const y = dividerY + 42 + index * 46;
      ctx.fillStyle = accentStrong;
      ctx.font = `700 11px ${uiFont}`;
      drawFittedText(ctx, entry.label, markX, y, leftWidth);

      ctx.fillStyle = ink;
      ctx.font = `500 18px ${uiFont}`;
      drawFittedText(ctx, entry.value, markX, y + 21, leftWidth);
    });

    const qrCanvas = document.createElement('canvas');
    try {
      await QRCode.toCanvas(qrCanvas, safePortfolioHref, {
        width: 146,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: { dark: '#18181b', light: '#ffffff' },
      });
      roundedRectPath(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize + 28, 18);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = line;
      ctx.stroke();

      ctx.drawImage(qrCanvas, qrBoxX + 10, qrBoxY + 10, 146, 146);
      ctx.fillStyle = '#52525b';
      ctx.font = `600 11px ${uiFont}`;
      ctx.textAlign = 'center';
      ctx.fillText('SCAN PORTFOLIO', qrBoxX + qrBoxSize / 2, qrBoxY + qrBoxSize + 15);
      ctx.textAlign = 'left';
    } catch {
      // Fallback silently if QR rendering fails unexpectedly
    }
  } else {
    const colWidth = (cardW - 88 - 32) / 2;
    const startY = dividerY + 46;
    contactEntries.forEach((entry, index) => {
      const col = index % 2;
      const row = Math.floor(index / 2);
      const x = markX + col * (colWidth + 32);
      const y = startY + row * 74;

      ctx.fillStyle = accentStrong;
      ctx.font = `700 12px ${uiFont}`;
      ctx.fillText(entry.label, x, y);

      ctx.fillStyle = ink;
      ctx.font = `500 20px ${uiFont}`;
      drawFittedText(ctx, entry.value, x, y + 28, colWidth);
    });
  }

  return canvas;
}

export function BusinessCard({ user }: { user: AuthUser | BusinessCardData }) {
  const { notify } = useToast();
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!expanded) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        runWithViewTransition(() => setExpanded(false));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [expanded]);

  const card: BusinessCardData = {
    name: user.name || 'BriefReady User',
    email: user.email || '',
    phone: user.phone?.trim() || '',
    github: user.github?.trim() || '',
    linkedin: user.linkedin?.trim() || '',
    portfolio: user.portfolio?.trim() || '',
    portfolioName: user.portfolioName?.trim() || '',
    avatarPhoto: user.avatarPhoto?.trim() || '',
    cardPrompts: normalizePrompts(user.cardPrompts),
  };
  const cardPrompts = card.cardPrompts ?? [];

  const safeGithubUrl = safeExternalUrl(card.github || '', 'github');
  const safeLinkedinUrl = safeExternalUrl(card.linkedin || '', 'linkedin');
  const safePortfolioHref = safePortfolioUrl(card.portfolio || '');

  useEffect(() => {
    if (!safePortfolioHref) {
      setQrDataUrl(null);
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(safePortfolioHref, {
      width: 192,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#18181b',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [safePortfolioHref]);

  const handleDownloadPng = async () => {
    const canvas = await renderCardCanvas(card, safePortfolioHref, safeGithubUrl, safeLinkedinUrl);
    if (!canvas) {
      notify('Could not prepare image download.', 'error');
      return;
    }
    canvas.toBlob((blob) => {
      if (!blob) {
        notify('Could not export card image.', 'error');
        return;
      }
      triggerDownload(blob, `${slugifyFilename(card.name)}-briefready-card.png`);
      notify('Business card PNG downloaded.', 'success');
    }, 'image/png');
  };

  const handleDownloadPdf = async () => {
    const canvas = await renderCardCanvas(card, safePortfolioHref, safeGithubUrl, safeLinkedinUrl);
    if (!canvas) {
      notify('Could not prepare PDF download.', 'error');
      return;
    }
    exportCanvasAsPdf(canvas, `${slugifyFilename(card.name)}-briefready-card.pdf`, 520, 300);
    notify('Business card PDF downloaded.', 'success');
  };

  const handleDownloadVCard = () => {
    const vcf = buildVCardContent(card, safePortfolioHref);
    const blob = new Blob([vcf], { type: 'text/vcard;charset=utf-8' });
    triggerDownload(blob, `${slugifyFilename(card.name)}.vcf`);
    notify('Contact card (.vcf) downloaded.', 'success');
  };

  const handleCopyCard = async () => {
    const portfolioText = safePortfolioHref
      ? card.portfolioName
        ? `Portfolio (${card.portfolioName}): ${safePortfolioHref}`
        : `Portfolio: ${safePortfolioHref}`
      : '';
    const lines = [
      card.name,
      ...cardPrompts,
      `Email: ${card.email}`,
      card.phone ? `Phone: ${card.phone}` : '',
      portfolioText,
      safeGithubUrl ? `GitHub: ${safeGithubUrl}` : '',
      safeLinkedinUrl ? `LinkedIn: ${safeLinkedinUrl}` : '',
    ].filter(Boolean);
    const ok = await copyTextToClipboard(lines.join('\n'));
    if (ok) {
      setCopied(true);
      notify('Card details copied to clipboard.', 'success');
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const renderCardFace = (fullPresentation: boolean) => (
    <div
      style={{
        viewTransitionName:
          (fullPresentation && expanded) || (!fullPresentation && !expanded)
            ? 'business-card-morph'
            : undefined,
      }}
      className={`relative overflow-hidden rounded-2xl border border-[color:var(--alpha-border)] bg-surface2 transition-shadow ${
        fullPresentation ? 'p-6 sm:p-8 shadow-2xl' : 'p-4'
      }`}
    >
      <div
        className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full opacity-55 blur-2xl"
        style={{ background: 'var(--accent-tint)' }}
        aria-hidden="true"
      />

      <div className="relative flex items-center justify-between gap-3">
        <Wordmark className={fullPresentation ? 'h-7' : 'h-6'} />
        <div className="flex items-center gap-1.5">
          <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-faint">
            Business card
          </span>
          {!fullPresentation ? (
            <button
              type="button"
              onClick={() => runWithViewTransition(() => setExpanded(true))}
              aria-label="Expand business card preview"
              title="Open full card presentation"
              className="rounded-full border border-line bg-surface p-1 text-muted transition-colors hover:border-[color:var(--accent-line)] hover:text-ink"
            >
              <Expand className="h-3 w-3" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => runWithViewTransition(() => setExpanded(false))}
              aria-label="Close expanded business card"
              className="rounded-full border border-line bg-surface p-1.5 text-muted transition-colors hover:border-[color:var(--accent-line)] hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className={`relative mt-4 flex items-center gap-3.5 ${fullPresentation ? 'sm:mt-6 sm:gap-5' : ''}`}>
        <ProfileAvatar name={card.name} photo={card.avatarPhoto} size="lg" bordered />
        <div className="min-w-0">
          <p className={`truncate font-heading font-semibold text-ink ${fullPresentation ? 'text-xl sm:text-2xl' : 'text-base'}`}>
            {card.name}
          </p>
          {cardPrompts[0] && (
            <p className={`truncate text-muted ${fullPresentation ? 'text-xs sm:text-sm' : 'text-[11px]'}`}>
              {cardPrompts[0]}
            </p>
          )}
        </div>
      </div>

      {cardPrompts.length > 1 && (
        <div className={`relative flex flex-wrap gap-1.5 ${fullPresentation ? 'mt-3.5' : 'mt-2.5'}`}>
          {cardPrompts.slice(1).map((prompt) => (
            <span
              key={prompt}
              className="rounded-full border border-[color:var(--accent-line)] bg-[color:var(--accent-tint)]/75 px-2.5 py-0.5 text-[10.5px] font-medium text-ink"
            >
              {prompt}
            </span>
          ))}
        </div>
      )}

      <div className={`relative mt-4 flex flex-wrap items-end justify-between gap-4 border-t border-line pt-3 ${fullPresentation ? 'sm:mt-6 sm:pt-5' : ''}`}>
        <dl className={`grid min-w-0 flex-1 gap-2 ${fullPresentation ? 'text-sm' : 'text-xs'}`}>
          <div className="flex items-center gap-2 text-ink">
            <Mail className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
            <span className="truncate">{card.email}</span>
          </div>
          {card.phone && (
            <div className="flex items-center gap-2 text-ink">
              <Phone className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
              <span className="truncate">{card.phone}</span>
            </div>
          )}
          {safePortfolioHref && (
            <div className="flex items-center gap-2 text-ink">
              <Globe className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
              <a
                href={safePortfolioHref}
                target="_blank"
                rel="noopener noreferrer"
                title={safePortfolioHref}
                className="truncate hover:text-accent-strong hover:underline"
              >
                {card.portfolioName ? `${card.portfolioName} (${shortLinkLabel(safePortfolioHref)})` : shortLinkLabel(safePortfolioHref)}
              </a>
            </div>
          )}
          {safeGithubUrl && (
            <div className="flex items-center gap-2 text-ink">
              <Github className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
              <a
                href={safeGithubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="truncate hover:text-accent-strong hover:underline"
              >
                {shortLinkLabel(safeGithubUrl)}
              </a>
            </div>
          )}
          {safeLinkedinUrl && (
            <div className="flex items-center gap-2 text-ink">
              <Linkedin className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
              <a
                href={safeLinkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="truncate hover:text-accent-strong hover:underline"
              >
                {shortLinkLabel(safeLinkedinUrl)}
              </a>
            </div>
          )}
        </dl>

        {safePortfolioHref && qrDataUrl && (
          <div className="flex shrink-0 flex-col items-center rounded-xl border border-line bg-white p-1.5 shadow-sm">
            <img
              src={qrDataUrl}
              alt={`QR code for ${card.portfolioName || shortLinkLabel(safePortfolioHref)}`}
              className={`${fullPresentation ? 'h-24 w-24' : 'h-16 w-16'} rounded-md`}
            />
            <span className="mt-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-zinc-600">
              Scan portfolio
            </span>
          </div>
        )}
      </div>
    </div>
  );

  const fullModal =
    expanded && typeof document !== 'undefined'
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Full business card presentation"
            className="fixed inset-0 z-[75] flex items-center justify-center bg-[rgba(18,16,28,0.58)] p-4 backdrop-blur-md"
          >
            <button
              type="button"
              aria-label="Close card presentation backdrop"
              onClick={() => runWithViewTransition(() => setExpanded(false))}
              className="absolute inset-0 cursor-default"
            />
            <div className="relative z-10 w-full max-w-2xl space-y-3">
              {renderCardFace(true)}
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <div className="space-y-3">
      {renderCardFace(false)}
      {fullModal}

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={handleDownloadPng} className="btn btn-primary btn-sm">
          <Download className="h-3.5 w-3.5" /> Save PNG card
        </button>
        <button type="button" onClick={handleDownloadPdf} className="btn btn-secondary btn-sm">
          <FileText className="h-3.5 w-3.5" /> Save PDF card
        </button>
        <button type="button" onClick={handleDownloadVCard} className="btn btn-secondary btn-sm">
          <Contact className="h-3.5 w-3.5" /> Save .vcf contact
        </button>
        <button type="button" onClick={handleCopyCard} className="btn btn-secondary btn-sm">
          <MorphIcon
            active={copied}
            inactive={<Copy className="h-3.5 w-3.5" />}
            activeIcon={<Check className="h-3.5 w-3.5 text-ok" />}
          />
          {copied ? 'Copied' : 'Copy details'}
        </button>
      </div>
    </div>
  );
}
