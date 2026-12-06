import { Link } from 'react-router-dom';

interface WordmarkProps {
  className?: string;
  to?: string;
  compact?: boolean;
  showDot?: boolean;
}

/** BriefReady horizontal lockup (or square mark when `compact` is true). */
export function Wordmark({ className = 'h-8', to, compact = false }: WordmarkProps) {
  const img = (
    <img
      src="/briefready-logo.svg"
      alt="BriefReady"
      className={`brand-logo ${compact ? 'h-full w-auto max-w-none object-left' : `${className} w-auto max-w-full object-contain`} select-none`}
    />
  );

  const content = compact ? (
    <span className={`inline-flex aspect-[413/398] shrink-0 items-center overflow-hidden ${className}`}>
      {img}
    </span>
  ) : (
    <span className="inline-flex items-center">{img}</span>
  );

  if (to) {
    return (
      <Link to={to} aria-label="BriefReady home" className="inline-flex items-center transition-opacity hover:opacity-80">
        {content}
      </Link>
    );
  }
  return content;
}
