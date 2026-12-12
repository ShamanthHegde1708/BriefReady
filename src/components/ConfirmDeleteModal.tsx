import { AlertTriangle, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Modal, Spinner } from './ui';

export interface ConfirmDeleteModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description?: string;
  itemName?: string;
  consequence?: string;
  details?: string[];
  confirmLabel?: string;
  cancelLabel?: string;
  busy?: boolean;
  children?: ReactNode;
}

/**
 * Unified confirmation dialog shown before destructive delete, clear, dismiss,
 * or disconnect actions so users never lose work silently or see native browser popups.
 */
export function ConfirmDeleteModal({
  open,
  onClose,
  onConfirm,
  title,
  description = 'This action permanently removes the selected item from your workspace.',
  itemName,
  consequence = 'This action cannot be undone.',
  details,
  confirmLabel = 'Delete permanently',
  cancelLabel = 'Keep it',
  busy = false,
  children,
}: ConfirmDeleteModalProps) {
  return (
    <Modal
      open={open}
      onClose={() => {
        if (!busy) onClose();
      }}
      title={title}
      description={description}
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="btn btn-secondary btn-sm"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="btn btn-sm border border-[color:var(--alert-line)] bg-[var(--alert-dot)] text-white hover:brightness-110"
          >
            {busy ? <Spinner className="h-3.5 w-3.5" /> : <Trash2 className="h-3.5 w-3.5" />}
            {confirmLabel}
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        <div className="flex items-start gap-3 rounded-xl border border-[color:var(--alert-line)] bg-[color:var(--alert-bg)] p-3.5 text-[color:var(--alert-ink)]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="min-w-0 text-xs leading-relaxed">
            {itemName && <p className="font-semibold text-ink break-words">You are about to remove “{itemName}”.</p>}
            {consequence && <p className={itemName ? 'mt-1' : 'font-medium'}>{consequence}</p>}
            {details && details.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {details.map((detail) => (
                  <span
                    key={detail}
                    className="rounded-md border border-[color:var(--alert-line)] bg-surface/70 px-2 py-0.5 text-[10px] font-medium text-ink"
                  >
                    {detail}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
        {children}
      </div>
    </Modal>
  );
}
