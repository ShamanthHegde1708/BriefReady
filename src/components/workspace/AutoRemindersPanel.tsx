import { BellRing, Check, Clock, Mail, RefreshCw, Send, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { formatDate, relativeTime } from '../../lib/format';
import type { ReminderRecord, ReminderSettings } from '../../lib/records';
import { useToast } from '../../lib/toast';
import { ConfirmDeleteModal, DropdownSelect, Spinner } from '../ui';

const KIND_META: Record<ReminderRecord['kind'], { label: string; chip: string }> = {
  pending_approval: { label: 'Pending approval', chip: 'chip-warn' },
  unanswered_questions: { label: 'Unanswered questions', chip: 'chip-accent' },
  overdue_feedback: { label: 'Overdue feedback', chip: 'chip-alert' },
};

export function AutoRemindersPanel({
  emailConfigured,
  onCountChange,
}: {
  emailConfigured: boolean;
  onCountChange?: (activeCount: number) => void;
}) {
  const { notify } = useToast();
  const [settings, setSettings] = useState<ReminderSettings>({
    autoRemindEnabled: true,
    cadenceDays: 3,
    remindApprovals: true,
    remindQuestions: true,
    remindOverdue: true,
    lastSweepAt: null,
  });
  const [reminders, setReminders] = useState<ReminderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [sweeping, setSweeping] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [emailDrafts, setEmailDrafts] = useState<Record<string, string>>({});
  const [dismissTarget, setDismissTarget] = useState<ReminderRecord | null>(null);

  const syncReport = (list: ReminderRecord[]) => {
    const active = list.filter((r) => r.status === 'pending' || r.status === 'overdue').length;
    onCountChange?.(active);
  };

  const load = () => {
    setLoading(true);
    api<{ settings: ReminderSettings; reminders: ReminderRecord[] }>('/reminders')
      .then((data) => {
        setSettings(data.settings);
        setReminders(data.reminders);
        syncReport(data.reminders);
        setEmailDrafts((prev) => {
          const next = { ...prev };
          for (const r of data.reminders) {
            if (!(r.id in next)) next[r.id] = r.clientEmail;
          }
          return next;
        });
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const updateSettings = async (patch: Partial<ReminderSettings>) => {
    const previous = settings;
    setSettings((prev) => ({ ...prev, ...patch }));
    setSavingSettings(true);
    try {
      const data = await api<{ settings: ReminderSettings; reminders: ReminderRecord[] }>('/reminders/settings', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setSettings(data.settings);
      setReminders(data.reminders);
      syncReport(data.reminders);
      notify('Reminder rules updated.', 'success');
    } catch (err) {
      setSettings(previous);
      notify(err instanceof Error ? err.message : 'Could not update reminder rules.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const runSweep = async () => {
    setSweeping(true);
    try {
      const data = await api<{
        settings: ReminderSettings;
        reminders: ReminderRecord[];
        sentCount: number;
        failedCount: number;
      }>('/reminders/sweep', { method: 'POST', body: JSON.stringify({}) });
      setSettings(data.settings);
      setReminders(data.reminders);
      syncReport(data.reminders);
      if (data.sentCount > 0) {
        notify(`Sent ${data.sentCount} automatic client reminder${data.sentCount === 1 ? '' : 's'}.`, 'success');
      } else {
        notify('No eligible reminders with client emails are due right now.', 'info');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not send automated reminders.', 'error');
    } finally {
      setSweeping(false);
    }
  };

  const sendOne = async (reminder: ReminderRecord) => {
    const clientEmail = (emailDrafts[reminder.id] ?? reminder.clientEmail).trim();
    setSendingId(reminder.id);
    try {
      const res = await api<{ reminder: ReminderRecord }>(`/reminders/${reminder.id}/send`, {
        method: 'POST',
        body: JSON.stringify({ clientEmail }),
      });
      setReminders((prev) => {
        const next = prev.map((r) => (r.id === res.reminder.id ? res.reminder : r));
        syncReport(next);
        return next;
      });
      notify(`Reminder sent to ${clientEmail}.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not send reminder.', 'error');
    } finally {
      setSendingId(null);
    }
  };

  const snoozeOrDismiss = async (reminder: ReminderRecord, action: 'snooze' | 'dismiss') => {
    const previousReminders = reminders;
    if (action === 'dismiss') {
      setReminders((prev) => {
        const next = prev.map((r) => (r.id === reminder.id ? { ...r, status: 'dismissed' as const } : r));
        syncReport(next);
        return next;
      });
    }
    notify(action === 'dismiss' ? 'Reminder dismissed.' : 'Snoozed for 2 days.', 'info');
    try {
      const res = await api<{ reminder: ReminderRecord }>(`/reminders/${reminder.id}`, {
        method: 'PATCH',
        body: JSON.stringify(action === 'dismiss' ? { status: 'dismissed' } : { snoozeDays: 2 }),
      });
      setReminders((prev) => {
        const next = prev.map((r) => (r.id === res.reminder.id ? res.reminder : r));
        syncReport(next);
        return next;
      });
    } catch (err) {
      setReminders(previousReminders);
      syncReport(previousReminders);
      notify(err instanceof Error ? err.message : 'Could not update reminder. Restored.', 'error');
    }
  };

  const visibleReminders = reminders.filter((r) => r.status !== 'dismissed');

  return (
    <div className="space-y-4">
      <section className="interactive-card rounded-[22px] border border-line bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <BellRing className="h-4 w-4 text-accent" />
              <h2 className="text-base font-medium text-ink">Automatic client follow-ups</h2>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Detects pending digital sign-offs, unanswered clarification questions, and overdue client feedback across all your projects.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={load}
              disabled={loading}
              className="btn btn-secondary btn-sm"
              title="Refresh detected items"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Scan projects
            </button>
            <button
              type="button"
              onClick={runSweep}
              disabled={sweeping || !emailConfigured}
              className="btn btn-primary btn-sm"
            >
              {sweeping ? <Spinner /> : <Send className="h-3.5 w-3.5" />}
              Send due reminders
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 rounded-xl border border-line bg-surface2/60 p-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
            <input
              type="checkbox"
              checked={settings.autoRemindEnabled}
              disabled={savingSettings}
              onChange={(e) => updateSettings({ autoRemindEnabled: e.target.checked })}
              className="h-4 w-4 rounded border-linestrong accent-[var(--accent-strong)]"
            />
            Auto-remind eligible items
          </label>
          <div className="flex items-center gap-2 text-xs text-muted">
            <span>Follow-up every</span>
            <DropdownSelect
              value={String(settings.cadenceDays)}
              disabled={savingSettings}
              onChange={(val) => updateSettings({ cadenceDays: Number(val) })}
              ariaLabel="Reminder follow-up cadence"
              size="sm"
              autoWidth
              menuMinWidth={150}
              options={[1, 2, 3, 5, 7, 14].map((d) => ({
                value: String(d),
                label: `${d} day${d === 1 ? '' : 's'}`,
              }))}
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-muted">
            <input
              type="checkbox"
              checked={settings.remindApprovals}
              disabled={savingSettings}
              onChange={(e) => updateSettings({ remindApprovals: e.target.checked })}
              className="h-4 w-4 rounded border-linestrong accent-[var(--accent-strong)]"
            />
            Pending sign-offs
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-muted">
            <input
              type="checkbox"
              checked={settings.remindQuestions}
              disabled={savingSettings}
              onChange={(e) => updateSettings({ remindQuestions: e.target.checked })}
              className="h-4 w-4 rounded border-linestrong accent-[var(--accent-strong)]"
            />
            Unanswered questions
          </label>
        </div>
        {settings.lastSweepAt && (
          <p className="mt-2 text-[11px] text-faint">Last reminder sweep: {formatDate(settings.lastSweepAt)}</p>
        )}
      </section>

      {loading ? (
        <div className="space-y-2">
          {[0, 1].map((n) => (
            <div key={n} className="skeleton h-24 rounded-2xl" />
          ))}
        </div>
      ) : visibleReminders.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface px-6 py-10 text-center text-xs text-muted">
          No pending approvals, unanswered questions, or overdue feedback need reminding right now.
        </div>
      ) : (
        <ul className="space-y-2.5">
          {visibleReminders.map((reminder) => {
            const meta = KIND_META[reminder.kind];
            const isOverdue = reminder.status === 'overdue';
            const isSent = reminder.status === 'sent';
            return (
              <li
                key={reminder.id}
                className="interactive-card rounded-2xl border border-line bg-surface p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`chip ${meta.chip} !py-0.5 !text-[10px]`}>{meta.label}</span>
                      <span
                        className={`chip !py-0.5 !text-[10px] ${
                          isOverdue ? 'chip-alert' : isSent ? 'chip-ok' : ''
                        }`}
                      >
                        {isOverdue ? 'Overdue' : isSent ? `Sent (${reminder.sentCount})` : 'Due soon'}
                      </span>
                      <span className="truncate text-sm font-medium text-ink">{reminder.projectTitle}</span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted">{reminder.summary}</p>
                    <p className="mt-1 text-[11px] text-faint">
                      Due {relativeTime(reminder.dueAt)}
                      {reminder.lastSentAt ? ` · Last sent ${relativeTime(reminder.lastSentAt)}` : ''}
                    </p>
                    {reminder.lastError && (
                      <p className="mt-1 text-[11px] text-[color:var(--bad-ink)]">{reminder.lastError}</p>
                    )}
                  </div>

                  <div className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-[16rem]">
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
                      <input
                        type="email"
                        value={emailDrafts[reminder.id] ?? reminder.clientEmail}
                        onChange={(e) =>
                          setEmailDrafts((prev) => ({ ...prev, [reminder.id]: e.target.value }))
                        }
                        placeholder="client@company.com"
                        aria-label={`Client email for ${reminder.projectTitle}`}
                        className="input !py-1.5 !pl-8 text-xs"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => sendOne(reminder)}
                        disabled={sendingId === reminder.id || !emailConfigured}
                        className="btn btn-primary btn-sm flex-1"
                      >
                        {sendingId === reminder.id ? (
                          <Spinner className="h-3.5 w-3.5" />
                        ) : isSent ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}
                        {isSent ? 'Resend' : 'Send reminder'}
                      </button>
                      <button
                        type="button"
                        onClick={() => snoozeOrDismiss(reminder, 'snooze')}
                        title="Snooze 2 days"
                        className="btn btn-secondary btn-sm"
                      >
                        <Clock className="h-3.5 w-3.5" /> +2d
                      </button>
                      <button
                        type="button"
                        onClick={() => setDismissTarget(reminder)}
                        title="Dismiss reminder"
                        aria-label="Dismiss reminder"
                        className="btn btn-ghost btn-sm"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDeleteModal
        open={Boolean(dismissTarget)}
        onClose={() => setDismissTarget(null)}
        onConfirm={() => {
          if (dismissTarget) {
            void snoozeOrDismiss(dismissTarget, 'dismiss');
            setDismissTarget(null);
          }
        }}
        title="Dismiss this client reminder?"
        description="This hides the pending follow-up reminder from your active queue."
        itemName={
          dismissTarget
            ? `${dismissTarget.clientEmail || dismissTarget.clientName || dismissTarget.projectTitle} — ${KIND_META[dismissTarget.kind].label}`
            : undefined
        }
        consequence="If you run another sweep while this item remains unresolved, a fresh reminder can still be detected later."
        confirmLabel="Dismiss reminder"
        cancelLabel="Keep reminder"
      />
    </div>
  );
}
