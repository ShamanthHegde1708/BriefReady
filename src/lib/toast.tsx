import { createContext, useCallback, useContext, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Info, TriangleAlert, X } from 'lucide-react';
import { AnimatedCheck } from '../components/MotionPrimitives';

type Tone = 'success' | 'error' | 'info';
interface ToastItem {
  id: number;
  message: string;
  tone: Tone;
  exiting?: boolean;
}

const ToastContext = createContext<{ notify: (message: string, tone?: Tone) => void } | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const counter = useRef(0);

  const dismiss = useCallback((id: number) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, exiting: true } : item)));
    setTimeout(() => setItems((prev) => prev.filter((item) => item.id !== id)), 170);
  }, []);

  const notify = useCallback(
    (message: string, tone: Tone = 'success') => {
      counter.current += 1;
      const id = counter.current;
      setItems((prev) => [...prev.slice(-2), { id, message, tone, exiting: false }]);
      setTimeout(() => dismiss(id), 3100);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-5 z-[80] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-6 sm:items-end"
        role="status"
        aria-live="polite"
      >
        {items.map((item) => {
          const borderTone =
            item.tone === 'success'
              ? 'border-[color:var(--ok-line)]'
              : item.tone === 'error'
                ? 'border-[color:var(--alert-line)]'
                : 'border-[color:var(--alpha-border-strong)]';
          return (
            <div
              key={item.id}
              data-state={item.exiting ? 'exit' : 'enter'}
              className={`${
                item.exiting ? 'toast-spring-exit' : 'toast-spring-enter'
              } pointer-events-auto flex max-w-sm items-center gap-2.5 rounded-full border ${borderTone} bg-elevated/95 px-4 py-2.5 text-sm text-ink backdrop-blur-md shadow-[0_16px_40px_-20px_rgba(20,19,25,0.45)]`}
            >
              {item.tone === 'success' && <AnimatedCheck className="h-4 w-4 shrink-0 text-ok" />}
              {item.tone === 'error' && <TriangleAlert className="h-4 w-4 shrink-0 text-alert" />}
              {item.tone === 'info' && <Info className="h-4 w-4 shrink-0 text-accent" />}
              <span className="leading-snug">{item.message}</span>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Dismiss notification"
                className="ml-1 rounded-full p-0.5 text-faint transition-colors hover:text-ink"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}
