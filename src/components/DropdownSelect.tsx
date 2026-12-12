import { Check, ChevronDown, Search, X } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { usePresence } from '../lib/motion';

export interface DropdownOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  badge?: string;
  dotColor?: string;
  preview?: ReactNode;
  style?: CSSProperties;
  disabled?: boolean;
}

export interface DropdownSelectProps<T extends string = string> {
  id?: string;
  value: T;
  options: readonly DropdownOption<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'pill';
  autoWidth?: boolean;
  align?: 'left' | 'right';
  menuMinWidth?: number;
  icon?: ReactNode;
  searchable?: boolean;
  searchPlaceholder?: string;
  triggerStyle?: CSSProperties;
  className?: string;
  menuClassName?: string;
}

interface MenuCoords {
  top: number;
  left: number;
  minWidth: number;
  maxWidth: number;
  originX: number;
  placement: 'bottom' | 'top';
}

export function DropdownSelect<T extends string = string>({
  id,
  value,
  options,
  onChange,
  placeholder = 'Select an option…',
  ariaLabel,
  disabled = false,
  size = 'md',
  autoWidth = false,
  align = 'left',
  menuMinWidth,
  icon,
  searchable,
  searchPlaceholder = 'Filter options…',
  triggerStyle,
  className = '',
  menuClassName = '',
}: DropdownSelectProps<T>) {
  const generatedId = useId();
  const triggerId = id ?? `dropdown-${generatedId}`;
  const listboxId = `${triggerId}-listbox`;

  const [open, setOpen] = useState(false);
  const { mounted, state: presenceState } = usePresence(open, 140);
  const isExiting = presenceState === 'exit';
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [coords, setCoords] = useState<MenuCoords | null>(null);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const showSearch = searchable ?? options.length >= 8;

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value],
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.description && opt.description.toLowerCase().includes(q)) ||
        (opt.badge && opt.badge.toLowerCase().includes(q)),
    );
  }, [options, query]);

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const viewportW = window.innerWidth || 1024;
    const viewportH = window.innerHeight || 768;
    const margin = 12;
    const estimatedHeight = Math.min(296, Math.max(120, filteredOptions.length * 46 + (showSearch ? 48 : 16)));
    const spaceBelow = viewportH - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const placement: 'bottom' | 'top' =
      spaceBelow < estimatedHeight && spaceAbove > spaceBelow ? 'top' : 'bottom';

    const maxAllowedW = Math.max(180, viewportW - margin * 2);
    const desiredMinW = Math.min(maxAllowedW, Math.max(rect.width, menuMinWidth ?? (autoWidth ? 220 : rect.width)));

    let left = align === 'right' ? rect.right - desiredMinW : rect.left;
    if (left + desiredMinW > viewportW - margin) {
      left = Math.max(margin, viewportW - margin - desiredMinW);
    }
    if (left < margin) {
      left = margin;
    }

    const triggerCenter = rect.left + rect.width / 2 - left;
    const originX = Math.max(12, Math.min(desiredMinW - 12, Math.round(triggerCenter)));
    const top = placement === 'bottom' ? rect.bottom + 6 : rect.top - 6;
    setCoords({
      top,
      left,
      minWidth: desiredMinW,
      maxWidth: maxAllowedW,
      originX,
      placement,
    });
  }, [align, autoWidth, filteredOptions.length, menuMinWidth, showSearch]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const handleReposition = () => updatePosition();
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setHighlightedIndex(-1);
      return;
    }
    const activeIdx = filteredOptions.findIndex((opt) => opt.value === value && !opt.disabled);
    const firstEnabled = filteredOptions.findIndex((opt) => !opt.disabled);
    setHighlightedIndex(activeIdx >= 0 ? activeIdx : firstEnabled);
  }, [open, filteredOptions, value]);

  useEffect(() => {
    if (!open) return;
    if (showSearch) {
      const frame = requestAnimationFrame(() => searchInputRef.current?.focus());
      return () => cancelAnimationFrame(frame);
    }
  }, [open, showSearch]);

  useEffect(() => {
    if (!open || highlightedIndex < 0) return;
    const target = optionRefs.current[highlightedIndex];
    if (target && typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ block: 'nearest' });
    }
  }, [open, highlightedIndex]);

  const selectValue = (option: DropdownOption<T>) => {
    if (option.disabled) return;
    onChange(option.value);
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  const moveHighlight = (delta: 1 | -1) => {
    if (filteredOptions.length === 0) return;
    let next = highlightedIndex;
    for (let step = 0; step < filteredOptions.length; step++) {
      next = (next + delta + filteredOptions.length) % filteredOptions.length;
      if (!filteredOptions[next]?.disabled) {
        setHighlightedIndex(next);
        return;
      }
    }
  };

  const handleKeyDown = (event: ReactKeyboardEvent) => {
    if (disabled) return;
    if (!open) {
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        setOpen(true);
      }
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (event.key === 'Tab') {
      setOpen(false);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveHighlight(1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveHighlight(-1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      const first = filteredOptions.findIndex((opt) => !opt.disabled);
      if (first >= 0) setHighlightedIndex(first);
    } else if (event.key === 'End') {
      event.preventDefault();
      for (let i = filteredOptions.length - 1; i >= 0; i--) {
        if (!filteredOptions[i]?.disabled) {
          setHighlightedIndex(i);
          break;
        }
      }
    } else if (event.key === 'Enter' || (event.key === ' ' && !showSearch)) {
      event.preventDefault();
      const current = filteredOptions[highlightedIndex];
      if (current && !current.disabled) {
        selectValue(current);
      }
    }
  };

  const sizeClasses =
    size === 'pill'
      ? 'rounded-full border border-line bg-surface2/90 pl-3 pr-2 py-1 text-[11px] font-medium gap-1.5'
      : size === 'sm'
        ? 'rounded-[var(--radius-sm)] border border-[color:var(--line-strong)] bg-surface pl-3 pr-2 py-1.5 text-xs gap-2'
        : 'rounded-[var(--radius-sm)] border border-[color:var(--line-strong)] bg-surface pl-3.5 pr-2.5 py-2.5 text-sm gap-2.5';

  const triggerWidthClass = autoWidth ? 'w-auto max-w-full' : 'w-full';

  const menuNode =
    mounted && coords && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={menuRef}
            data-dropdown-portal={isExiting ? undefined : 'true'}
            aria-hidden={isExiting ? true : undefined}
            onKeyDown={handleKeyDown}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              minWidth: coords.minWidth,
              maxWidth: coords.maxWidth,
              transform: coords.placement === 'top' ? 'translateY(-100%)' : undefined,
            }}
            className={`z-[95] ${isExiting ? 'pointer-events-none' : ''}`}
          >
            <div
              data-state={presenceState}
              style={{
                transformOrigin: `${coords.originX}px ${coords.placement === 'top' ? '100%' : '0%'}`,
              }}
              className={`dropdown-menu overflow-hidden rounded-2xl border border-[color:var(--line-strong)] bg-surface/95 p-1.5 text-ink backdrop-blur-md shadow-[0_22px_50px_-14px_rgba(20,16,36,0.28),0_0_0_1px_var(--accent-tint)] ${menuClassName}`}
            >
              {showSearch && (
                <div className="mb-1.5 flex items-center gap-1.5 rounded-xl border border-line bg-surface2/75 px-2.5 py-1.5 focus-within:border-[color:var(--accent-line)] focus-within:bg-surface">
                  <Search className="h-3.5 w-3.5 shrink-0 text-faint" aria-hidden="true" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={searchPlaceholder}
                    aria-label={searchPlaceholder}
                    className="w-full bg-transparent text-xs text-ink placeholder:text-faint focus:outline-none"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('');
                        searchInputRef.current?.focus();
                      }}
                      aria-label="Clear filter"
                      className="rounded p-0.5 text-faint hover:text-ink"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              )}

              <ul
                id={listboxId}
                role={isExiting ? 'presentation' : 'listbox'}
                aria-label={isExiting ? undefined : ariaLabel ?? placeholder}
                aria-activedescendant={
                  highlightedIndex >= 0 ? `${triggerId}-opt-${highlightedIndex}` : undefined
                }
                className="dropdown-scroll max-h-64 space-y-0.5 overflow-y-auto overscroll-contain pr-0.5"
              >
                {filteredOptions.length === 0 ? (
                  <li className="px-3 py-4 text-center text-xs text-muted">
                    No matching options
                  </li>
                ) : (
                  filteredOptions.map((opt, idx) => {
                    const isSelected = opt.value === value;
                    const isHighlighted = idx === highlightedIndex;
                    return (
                      <li
                        key={opt.value}
                        role="presentation"
                        className="stagger-item"
                        style={{ '--stagger-index': Math.min(idx, 6) } as CSSProperties}
                      >
                        <button
                          ref={(el) => {
                            optionRefs.current[idx] = el;
                          }}
                          id={`${triggerId}-opt-${idx}`}
                          type="button"
                          role="option"
                          disabled={opt.disabled}
                          aria-selected={isSelected}
                          onMouseEnter={() => setHighlightedIndex(idx)}
                          onClick={() => selectValue(opt)}
                          className={`group flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-all duration-150 ${
                            opt.disabled
                              ? 'cursor-not-allowed opacity-45'
                              : isSelected
                                ? 'bg-accent-tint/85 text-ink shadow-[inset_0_0_0_1px_var(--accent-line)]'
                                : isHighlighted
                                  ? 'bg-surface2/90 text-ink'
                                  : 'text-muted hover:bg-surface2/75 hover:text-ink'
                          }`}
                        >
                          {opt.preview ? (
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-surface2/90">
                              {opt.preview}
                            </span>
                          ) : opt.dotColor ? (
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-surface"
                              style={{ backgroundColor: opt.dotColor }}
                              aria-hidden="true"
                            />
                          ) : null}

                          <span className="min-w-0 flex-1">
                            <span
                              className={`block truncate text-xs leading-snug ${
                                isSelected ? 'font-semibold text-ink' : 'font-medium text-ink'
                              }`}
                              style={opt.style}
                            >
                              {opt.label}
                            </span>
                            {opt.description && (
                              <span className="mt-0.5 block truncate text-[10.5px] leading-snug text-faint">
                                {opt.description}
                              </span>
                            )}
                          </span>

                          {opt.badge && (
                            <span className="shrink-0 rounded-full border border-line bg-surface px-2 py-0.5 text-[10px] font-medium text-muted">
                              {opt.badge}
                            </span>
                          )}

                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-all duration-150 ${
                              isSelected
                                ? 'scale-100 bg-accent-tint text-accent-strong'
                                : 'scale-75 opacity-0'
                            }`}
                            aria-hidden="true"
                          >
                            <Check className="h-3 w-3 stroke-[2.5]" />
                          </span>
                        </button>
                      </li>
                    );
                  })
                )}
              </ul>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <div className={`relative ${autoWidth ? 'inline-block max-w-full' : 'w-full'} ${className}`}>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
        onKeyDown={handleKeyDown}
        style={triggerStyle}
        className={`dropdown-trigger group flex items-center justify-between text-left transition-all duration-150 ${triggerWidthClass} ${sizeClasses} ${
          open
            ? 'border-[color:var(--accent)] ring-[3px] ring-[color:var(--accent-tint)]'
            : 'hover:border-[color:var(--accent-line)]'
        } disabled:cursor-not-allowed disabled:opacity-60`}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2">
          {icon && <span className="shrink-0 text-muted">{icon}</span>}
          {selectedOption?.preview && (
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-surface2/80">
              {selectedOption.preview}
            </span>
          )}
          {!selectedOption?.preview && selectedOption?.dotColor && (
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: selectedOption.dotColor }}
              aria-hidden="true"
            />
          )}
          <span
            className={`min-w-0 flex-1 truncate leading-snug ${selectedOption ? 'text-ink' : 'text-faint'}`}
            style={selectedOption?.style}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>

        <span
          className={`flex shrink-0 items-center justify-center rounded-md transition-all duration-200 ${
            size === 'pill'
              ? 'h-4 w-4 text-muted'
              : size === 'sm'
                ? 'h-5 w-5 bg-surface2/75 text-muted group-hover:bg-accent-tint/60 group-hover:text-accent-strong'
                : 'h-6 w-6 bg-surface2/75 text-muted group-hover:bg-accent-tint/60 group-hover:text-accent-strong'
          } ${open ? '!bg-accent-tint !text-accent-strong' : ''}`}
          aria-hidden="true"
        >
          <ChevronDown
            className={`transition-transform duration-200 ${
              size === 'pill' ? 'h-3 w-3' : 'h-3.5 w-3.5'
            } ${open ? 'rotate-180' : ''}`}
          />
        </span>
      </button>
      {menuNode}
    </div>
  );
}
