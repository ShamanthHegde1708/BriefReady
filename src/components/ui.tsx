import {
  ArrowRight,
  ChevronRight,
  CircleAlert,
  Loader2,
  X,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { usePresence, useShakeOnError } from '../lib/motion';
import { KineticHeading } from './MotionPrimitives';

export function Spinner({ className = 'h-4 w-4' }: { className?: string }) {
  return <Loader2 className={`animate-spin ${className}`} aria-hidden="true" />;
}

interface FieldProps {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: (id: string, describedBy?: string) => ReactNode;
}

export function Field({ label, hint, error, required, children }: FieldProps) {
  const id = useId();
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') || undefined;
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
        {required && <span className="ml-1 text-alert">*</span>}
      </label>
      {children(id, describedBy)}
      {hint && !error && (
        <p id={`${id}-hint`} className="hint mt-1.5">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 flex items-start gap-1.5 text-xs text-alert" role="alert">
          <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}

export function FormError({ message }: { message: string | null }) {
  const shakeSeq = useShakeOnError(message);
  if (!message) return null;
  return (
    <div
      key={shakeSeq}
      role="alert"
      className="shake-error flex items-start gap-2 rounded-xl border border-[color:var(--alert-line)] bg-[color:var(--alert-bg)] px-4 py-3 text-sm text-[color:var(--alert-ink)]"
    >
      <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="leading-relaxed">{message}</span>
    </div>
  );
}

export interface SegmentOption<T extends string> {
  id: T;
  label: string;
}

interface SegmentedProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  size?: 'sm' | 'md';
}

export function Segmented<T extends string>({ options, value, onChange, ariaLabel, size = 'md' }: SegmentedProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number; top: number; height: number } | null>(null);

  useEffect(() => {
    const syncIndicator = () => {
      const btn = btnRefs.current[value];
      if (!btn || !containerRef.current || btn.offsetWidth === 0) return;
      setIndicator({
        left: btn.offsetLeft,
        top: btn.offsetTop,
        width: btn.offsetWidth,
        height: btn.offsetHeight,
      });
    };
    syncIndicator();
    window.addEventListener('resize', syncIndicator);
    return () => window.removeEventListener('resize', syncIndicator);
  }, [value, options.length, size]);

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className="relative inline-flex flex-wrap items-center gap-1 rounded-full border border-[color:var(--alpha-border)] bg-surface2 p-1"
    >
      {indicator && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute rounded-full bg-surface shadow-[0_1px_4px_rgba(20,16,36,0.1)] transition-[left,top,width,height] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            left: `${indicator.left}px`,
            top: `${indicator.top}px`,
            width: `${indicator.width}px`,
            height: `${indicator.height}px`,
          }}
        />
      )}
      {options.map((option) => {
        const active = option.id === value;
        return (
          <button
            key={option.id}
            ref={(el) => {
              btnRefs.current[option.id] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.id)}
            className={`relative z-10 rounded-full font-medium transition-colors active:scale-[0.96] ${
              size === 'sm' ? 'px-2.5 py-1 text-[11px]' : 'px-3.5 py-1.5 text-xs'
            } ${active ? 'text-ink' : 'text-muted hover:text-ink'}`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="reveal flex flex-wrap items-end justify-between gap-5">
      <div className="max-w-2xl">
        {eyebrow && <p className="eyebrow mb-2.5">{eyebrow}</p>}
        <h1 className="text-[2rem] leading-[1.12] text-ink sm:text-[2.5rem]">
          {typeof title === 'string' ? (
            <KineticHeading as="span" text={title} triggerOnView={false} />
          ) : (
            title
          )}
        </h1>
        {description && <p className="mt-3 text-sm leading-relaxed text-muted sm:text-[0.9375rem]">{description}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="reveal relative overflow-hidden rounded-[22px] border border-dashed border-linestrong bg-surface px-6 py-14 text-center">
      <div
        aria-hidden="true"
        className="pointer-orb pointer-events-none absolute -left-10 -top-12 h-40 w-40 rounded-full opacity-50 blur-2xl"
        style={{ background: 'var(--lav)', '--orb-x': '-14px', '--orb-y': '-10px' } as CSSProperties}
      />
      <div
        aria-hidden="true"
        className="pointer-orb pointer-events-none absolute -bottom-16 -right-8 h-44 w-44 rounded-full opacity-40 blur-2xl"
        style={{ background: 'var(--sage)', '--orb-x': '16px', '--orb-y': '12px' } as CSSProperties}
      />
      <div className="relative mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-accent-line bg-accent-tint text-accent-strong transition-transform duration-300 hover:scale-105">
        {icon}
      </div>
      <h2 className="relative mt-5 text-xl text-ink">{title}</h2>
      <p className="relative mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">{description}</p>
      {action && <div className="relative mt-6 flex justify-center">{action}</div>}
    </div>
  );
}

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  fullScreenMobile?: boolean;
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  wide,
  fullScreenMobile,
}: ModalProps) {
  const { mounted, state: presenceState } = usePresence(open, 145);
  const isExiting = presenceState === 'exit';
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (document.querySelector('[data-dropdown-portal="true"]')) return;
        onCloseRef.current();
      }
    };
    document.addEventListener('keydown', handler);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = previous;
    };
  }, [open]);

  if (!mounted) return null;

  return (
    <div
      aria-hidden={isExiting ? true : undefined}
      className={`fixed inset-0 z-[70] flex items-end justify-center bg-[rgba(20,19,25,0.45)] p-0 backdrop-blur-[2px] sm:items-center sm:p-6 ${
        isExiting ? 'backdrop-exit pointer-events-none' : 'backdrop-enter'
      }`}
    >
      <button
        type="button"
        aria-label="Close dialog"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 cursor-default"
      />
      <div
        role={isExiting ? undefined : 'dialog'}
        aria-modal={isExiting ? undefined : true}
        aria-label={isExiting ? undefined : title}
        className={`relative flex max-h-[92vh] w-full flex-col overflow-hidden border border-[color:var(--alpha-border)] bg-surface shadow-[0_40px_80px_-30px_rgba(20,19,25,0.55)] ${
          isExiting ? 'motion-exit' : 'motion-enter'
        } ${
          fullScreenMobile ? 'h-[92vh] rounded-t-[24px] sm:h-auto sm:rounded-[24px]' : 'rounded-t-[24px] sm:rounded-[24px]'
        } ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'}`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-lg text-ink">{title}</h2>
            {description && <p className="mt-1 text-xs leading-relaxed text-muted">{description}</p>}
          </div>
          <button type="button" onClick={onClose} className="icon-btn" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">{children}</div>
        {footer && <div className="border-t border-line bg-surface2 px-5 py-3.5 sm:px-6">{footer}</div>}
      </div>
    </div>
  );
}

export function InlineLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <a href={to} className="link inline-flex items-center gap-1">
      {children}
      <ChevronRight className="h-3.5 w-3.5" />
    </a>
  );
}

export function ArrowLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <a href={to} className="group inline-flex items-center gap-1.5 text-sm font-medium text-ink">
      {children}
      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
    </a>
  );
}

const SAFE_AVATAR_PHOTO_RE = /^data:image\/(?:png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i;

/**
 * Clean profile avatar badge supporting uploaded raster photos with silhouette fallback.
 */
export function ProfileAvatar({
  name,
  photo,
  size = 'md',
  bordered = false,
}: {
  name?: string;
  photo?: string | null;
  size?: 'sm' | 'md' | 'lg';
  bordered?: boolean;
}) {
  const dimensions = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-10 w-10' : 'h-9 w-9';
  const cleanPhoto = typeof photo === 'string' && SAFE_AVATAR_PHOTO_RE.test(photo.trim()) ? photo.trim() : null;
  return (
    <span
      role="img"
      aria-label={name ? `${name} profile` : 'Profile avatar'}
      title={name}
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ${dimensions} ${
        bordered ? 'border border-line bg-surface' : 'bg-accent-tint'
      } text-accent-strong`}
    >
      {cleanPhoto ? (
        <img src={cleanPhoto} alt={name ? `${name} avatar` : 'Profile avatar'} className="h-full w-full object-cover" />
      ) : (
        <svg viewBox="0 0 24 24" fill="currentColor" className="h-[68%] w-[68%]" aria-hidden="true">
          <circle cx="12" cy="8.5" r="3.75" />
          <path d="M5.25 19.75c0-3.4 3.02-5.75 6.75-5.75s6.75 2.35 6.75 5.75v.5H5.25v-.5Z" />
        </svg>
      )}
    </span>
  );
}

export { ConfirmDeleteModal } from './ConfirmDeleteModal';
export type { ConfirmDeleteModalProps } from './ConfirmDeleteModal';
export { DropdownSelect } from './DropdownSelect';
export type { DropdownOption, DropdownSelectProps } from './DropdownSelect';
export { AnimatedCheck, RollingNumber } from './MotionPrimitives';
