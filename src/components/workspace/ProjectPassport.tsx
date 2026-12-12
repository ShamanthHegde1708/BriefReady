import { Download, FileText, Fingerprint } from 'lucide-react';
import { useMemo } from 'react';
import { detectRequirementDependencies } from '../../engine/dependencyDetector';
import { RollingNumber } from '../MotionPrimitives';
import { useToast } from '../../lib/toast';
import type { AnalysisResult, RequirementDependency } from '../../types';
import {
  drawFittedText,
  exportCanvasAsPdf,
  roundedRectPath,
  slugifyFilename,
  triggerDownload,
} from '../../utils/cardExport';

interface ProjectPassportProps {
  projectTitle: string;
  analysis: AnalysisResult;
  dependencies?: RequirementDependency[];
}

export function computePassportMetrics(analysis: AnalysisResult, deps: RequirementDependency[]) {
  const confirmed = analysis.confirmed.length;
  const unclear = analysis.unclear.length;
  const missing = analysis.missing.length;
  const unresolved = unclear + missing;
  const total = confirmed + unresolved;
  const readiness = total === 0 ? 0 : Math.round((confirmed / total) * 100);

  const metDeps = deps.filter((d) => d.status === 'satisfied').length;
  const unclearDeps = deps.filter((d) => d.status === 'unclear').length;
  const unmetDeps = deps.filter((d) => d.status === 'missing').length;
  const openDeps = unclearDeps + unmetDeps;
  const depReadiness = deps.length === 0 ? 100 : Math.round((metDeps / deps.length) * 100);

  const statusLabel =
    unresolved === 0 && openDeps === 0
      ? 'Ready for kickoff'
      : 'Pending clarification';

  const missingLabels = Array.from(
    new Set([
      ...deps.filter((d) => d.status !== 'satisfied').map((d) => d.dependsOn),
      ...analysis.missing.map((m) => m.topic),
    ]),
  );

  return {
    confirmed,
    unclear,
    missing,
    unresolved,
    total,
    readiness,
    metDeps,
    unclearDeps,
    unmetDeps,
    openDeps,
    depReadiness,
    statusLabel,
    missingLabels,
  };
}

function renderPassportCanvas(
  projectTitle: string,
  metrics: ReturnType<typeof computePassportMetrics>,
  totalDeps: number,
): HTMLCanvasElement | null {
  const styles = getComputedStyle(document.documentElement);
  const readVar = (name: string, fallback: string) => styles.getPropertyValue(name).trim() || fallback;

  const bgSurface = readVar('--surface', '#ffffff');
  const bgSurface2 = readVar('--surface-2', '#f7f7f6');
  const ink = readVar('--ink', '#18181b');
  const muted = readVar('--muted', '#52525b');
  const faint = readVar('--faint', '#71717a');
  const accent = readVar('--accent', '#0d9488');
  const accentTint = readVar('--accent-tint', 'rgba(13, 148, 136, 0.14)');
  const line = readVar('--line', '#e4e4e7');
  const okColor = readVar('--ok-ink', '#16a34a');
  const warnColor = readVar('--warn-ink', '#d97706');
  const alertColor = readVar('--alert-ink', '#dc2626');
  const headingFont = readVar('--font-heading', 'Inter, system-ui, sans-serif');
  const uiFont = readVar('--font-ui', 'Inter, system-ui, sans-serif');

  const width = 1040;
  const height = 740;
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

  const innerX = pad + 48;
  const innerRight = width - pad - 48;
  const innerW = innerRight - innerX;

  // Header icon + eyebrow + title
  const badgeY = pad + 46;
  roundedRectPath(ctx, innerX, badgeY, 54, 54, 16);
  ctx.fillStyle = accentTint;
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Concentric fingerprint arcs
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.6;
  for (const r of [9, 15, 21]) {
    ctx.beginPath();
    ctx.arc(innerX + 27, badgeY + 30, r, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(innerX + 27, badgeY + 26);
  ctx.lineTo(innerX + 27, badgeY + 38);
  ctx.stroke();

  ctx.fillStyle = faint;
  ctx.font = `600 13px ${uiFont}`;
  ctx.fillText('BRIEFREADY', innerX + 72, badgeY + 20);

  ctx.fillStyle = ink;
  ctx.font = `700 30px ${headingFont}`;
  ctx.fillText('Project Passport', innerX + 72, badgeY + 52);

  // Header divider
  const div1Y = badgeY + 86;
  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(innerX, div1Y);
  ctx.lineTo(innerRight, div1Y);
  ctx.stroke();

  // Project Name
  ctx.fillStyle = faint;
  ctx.font = `600 13px ${uiFont}`;
  ctx.fillText('PROJECT NAME', innerX, div1Y + 42);

  ctx.fillStyle = ink;
  ctx.font = `700 32px ${headingFont}`;
  drawFittedText(ctx, projectTitle || 'Untitled project', innerX, div1Y + 82, innerW);

  // 2x2 Metrics Grid
  const col2X = innerX + innerW * 0.52;
  const row1Y = div1Y + 138;
  ctx.fillStyle = muted;
  ctx.font = `500 16px ${uiFont}`;
  ctx.fillText('Confirmed', innerX, row1Y);
  ctx.fillText('Unresolved', col2X, row1Y);

  ctx.font = `700 42px ${headingFont}`;
  ctx.fillStyle = okColor;
  ctx.fillText(String(metrics.confirmed).padStart(2, '0'), innerX, row1Y + 52);
  ctx.fillStyle = metrics.unresolved > 0 ? warnColor : okColor;
  ctx.fillText(String(metrics.unresolved).padStart(2, '0'), col2X, row1Y + 52);

  const row2Y = row1Y + 114;
  ctx.fillStyle = muted;
  ctx.font = `500 16px ${uiFont}`;
  ctx.fillText('Readiness', innerX, row2Y);
  ctx.fillText('Status', col2X, row2Y);

  ctx.fillStyle = ink;
  ctx.font = `700 36px ${headingFont}`;
  ctx.fillText(`${metrics.readiness}%`, innerX, row2Y + 48);

  ctx.fillStyle = metrics.openDeps === 0 && metrics.unresolved === 0 ? okColor : warnColor;
  ctx.font = `600 22px ${uiFont}`;
  ctx.fillText(metrics.statusLabel, col2X, row2Y + 44);

  // Readiness & missing dependencies progress bar
  const barY = row2Y + 88;
  ctx.fillStyle = muted;
  ctx.font = `600 13px ${uiFont}`;
  ctx.fillText(
    `MISSING DEPENDENCIES & CLARITY (${metrics.confirmed} confirmed · ${metrics.unclear} unclear · ${metrics.missing} missing · ${metrics.metDeps}/${totalDeps} dependencies met)`,
    innerX,
    barY,
  );

  const trackY = barY + 14;
  const trackH = 14;
  roundedRectPath(ctx, innerX, trackY, innerW, trackH, 7);
  ctx.fillStyle = bgSurface2;
  ctx.fill();

  const totalUnits = Math.max(1, metrics.confirmed + metrics.unclear + metrics.missing);
  const okW = (metrics.confirmed / totalUnits) * innerW;
  const warnW = (metrics.unclear / totalUnits) * innerW;
  const alertW = (metrics.missing / totalUnits) * innerW;

  ctx.save();
  roundedRectPath(ctx, innerX, trackY, innerW, trackH, 7);
  ctx.clip();
  let cursorX = innerX;
  if (okW > 0) {
    ctx.fillStyle = okColor;
    ctx.fillRect(cursorX, trackY, okW, trackH);
    cursorX += okW;
  }
  if (warnW > 0) {
    ctx.fillStyle = warnColor;
    ctx.fillRect(cursorX, trackY, warnW, trackH);
    cursorX += warnW;
  }
  if (alertW > 0) {
    ctx.fillStyle = alertColor;
    ctx.fillRect(cursorX, trackY, alertW, trackH);
  }
  ctx.restore();

  if (metrics.missingLabels.length > 0) {
    ctx.fillStyle = faint;
    ctx.font = `500 14px ${uiFont}`;
    drawFittedText(
      ctx,
      `Missing / open: ${metrics.missingLabels.slice(0, 4).join(' · ')}${metrics.missingLabels.length > 4 ? ` +${metrics.missingLabels.length - 4} more` : ''}`,
      innerX,
      trackY + 40,
      innerW,
    );
  }

  // Footer divider & tagline
  const footerDivY = height - pad - 74;
  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(innerX, footerDivY);
  ctx.lineTo(innerRight, footerDivY);
  ctx.stroke();

  ctx.fillStyle = faint;
  ctx.font = `500 16px ${uiFont}`;
  ctx.fillText('Clarity before commitment.', innerX, footerDivY + 40);

  return canvas;
}

export function ProjectPassport({ projectTitle, analysis, dependencies }: ProjectPassportProps) {
  const { notify } = useToast();

  const deps = useMemo(
    () =>
      dependencies ??
      analysis.dependencies ??
      detectRequirementDependencies(
        analysis.confirmed,
        analysis.unclear,
        analysis.missing,
        analysis.originalRequest,
      ),
    [analysis, dependencies],
  );

  const metrics = useMemo(() => computePassportMetrics(analysis, deps), [analysis, deps]);

  const safeTitle = projectTitle.trim() || 'Untitled project';
  const totalUnits = Math.max(1, metrics.confirmed + metrics.unclear + metrics.missing);
  const confirmedPct = Math.round((metrics.confirmed / totalUnits) * 100);
  const unclearPct = Math.round((metrics.unclear / totalUnits) * 100);
  const missingPct = Math.max(0, 100 - confirmedPct - unclearPct);

  const handleDownloadPng = () => {
    const canvas = renderPassportCanvas(safeTitle, metrics, deps.length);
    if (!canvas) {
      notify('Could not export Project Passport image.', 'error');
      return;
    }
    canvas.toBlob((blob) => {
      if (!blob) {
        notify('Could not export Project Passport image.', 'error');
        return;
      }
      triggerDownload(blob, `${slugifyFilename(safeTitle)}-project-passport.png`);
      notify('Project Passport PNG downloaded.', 'success');
    }, 'image/png');
  };

  const handleDownloadPdf = () => {
    const canvas = renderPassportCanvas(safeTitle, metrics, deps.length);
    if (!canvas) {
      notify('Could not export Project Passport PDF.', 'error');
      return;
    }
    exportCanvasAsPdf(canvas, `${slugifyFilename(safeTitle)}-project-passport.pdf`, 520, 370);
    notify('Project Passport PDF downloaded.', 'success');
  };

  return (
    <section
      aria-label="Project Passport"
      className="interactive-card reveal rounded-[22px] border border-line bg-surface p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[color:var(--accent-line)] bg-[color:var(--accent-tint)] text-accent-strong">
            <Fingerprint className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-faint">BriefReady</p>
            <h3 className="font-heading text-lg font-semibold leading-tight text-ink">Project Passport</h3>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={handleDownloadPng} className="btn btn-secondary btn-sm">
            <Download className="h-3.5 w-3.5" /> Save PNG
          </button>
          <button type="button" onClick={handleDownloadPdf} className="btn btn-primary btn-sm">
            <FileText className="h-3.5 w-3.5" /> Save PDF
          </button>
        </div>
      </div>

      <div className="mt-4">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-faint">Project name</p>
        <p className="mt-1 font-heading text-xl font-semibold text-ink">{safeTitle}</p>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4">
        <div>
          <p className="text-xs text-muted">Confirmed</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[color:var(--ok-ink)]">
            <RollingNumber value={metrics.confirmed} padZero={2} />
          </p>
        </div>
        <div>
          <p className="text-xs text-muted">Unresolved</p>
          <p
            className={`mt-1 font-mono text-2xl font-semibold ${
              metrics.unresolved > 0 ? 'text-[color:var(--warn-ink)]' : 'text-[color:var(--ok-ink)]'
            }`}
          >
            <RollingNumber value={metrics.unresolved} padZero={2} />
          </p>
        </div>
        <div>
          <p className="text-xs text-muted">Readiness</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-ink">
            <RollingNumber value={metrics.readiness} suffix="%" />
          </p>
        </div>
        <div>
          <p className="text-xs text-muted">Status</p>
          <p
            className={`mt-1.5 text-sm font-semibold ${
              metrics.unresolved === 0 && metrics.openDeps === 0
                ? 'text-[color:var(--ok-ink)]'
                : 'text-[color:var(--warn-ink)]'
            }`}
          >
            {metrics.statusLabel}
          </p>
        </div>
      </div>

      {/* Readiness & Missing Dependencies Visual Progress Bar */}
      <div className="mt-5 rounded-xl border border-line bg-surface2/70 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="font-medium text-ink">Readiness &amp; missing dependencies</span>
          <span className="font-mono text-muted">
            {metrics.confirmed} confirmed · {metrics.unclear} unclear · {metrics.missing} missing
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Project readiness breakdown"
          aria-valuenow={metrics.readiness}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-2 flex h-2.5 w-full overflow-hidden rounded-full bg-surface"
        >
          {metrics.confirmed > 0 && (
            <div
              className="h-full bg-[var(--ok-dot)] transition-[width] duration-500"
              style={{ width: `${confirmedPct}%` }}
              title={`Confirmed: ${metrics.confirmed}`}
            />
          )}
          {metrics.unclear > 0 && (
            <div
              className="h-full bg-[var(--warn-dot)] transition-[width] duration-500"
              style={{ width: `${unclearPct}%` }}
              title={`Unclear: ${metrics.unclear}`}
            />
          )}
          {metrics.missing > 0 && (
            <div
              className="h-full bg-[var(--alert-dot)] transition-[width] duration-500"
              style={{ width: `${missingPct}%` }}
              title={`Missing: ${metrics.missing}`}
            />
          )}
        </div>

        {metrics.missingLabels.length > 0 ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-medium text-faint">Missing / needs clarity:</span>
            {metrics.missingLabels.slice(0, 6).map((label) => (
              <span key={label} className="chip chip-alert max-w-full !whitespace-normal break-words text-left leading-snug !py-0.5 !text-[10px]">
                {label}
              </span>
            ))}
            {metrics.missingLabels.length > 6 && (
              <span className="text-[10px] text-faint">+{metrics.missingLabels.length - 6} more</span>
            )}
          </div>
        ) : (
          <p className="mt-2 text-[11px] text-[color:var(--ok-ink)]">All prerequisites clarified.</p>
        )}
      </div>

      <div className="mt-4 border-t border-line pt-3">
        <p className="text-xs text-faint">Clarity before commitment.</p>
      </div>
    </section>
  );
}
