import { Check, CheckCircle2, ChevronDown, Copy, Mail, MessageSquareReply, Send, ShieldCheck, Sparkles } from 'lucide-react';
import { useMemo, useState, type CSSProperties } from 'react';
import type { ClientQuestion, QuestionPriority } from '../../types';
import { formatClientClarificationMessage } from '../../engine/questionGenerator';
import type { ReplyApplicationResult } from '../../engine/replyProcessor';
import { copyTextToClipboard } from '../../utils/clipboard';
import { useToast } from '../../lib/toast';
import type { EmailRecord } from '../../lib/records';
import { relativeTime } from '../../lib/format';
import { KineticHeading } from '../MotionPrimitives';

interface CommunicateViewProps {
  questions: ClientQuestion[];
  onDraftEmail: () => void;
  onSelectEmail?: (email: EmailRecord) => void;
  onApplyReply?: (replyText: string) => ReplyApplicationResult | null;
  onResolveQuestion?: (question: ClientQuestion) => void;
  generatedDraft?: { subject: string; body: string; record?: EmailRecord } | null;
  emails: EmailRecord[];
  emailConfigured: boolean;
  canSend: boolean;
}

const PRIORITY: Record<QuestionPriority, { label: string; chip: string; note: string }> = {
  high: { label: 'High priority', chip: 'chip-alert', note: 'Essential before starting' },
  medium: { label: 'Medium priority', chip: 'chip-warn', note: 'Important for scope and planning' },
  low: { label: 'Low priority', chip: 'chip', note: 'Useful for final refinement' },
};

export function CommunicateView({
  questions,
  onDraftEmail,
  onSelectEmail,
  onApplyReply,
  onResolveQuestion,
  generatedDraft,
  emails,
  emailConfigured,
  canSend,
}: CommunicateViewProps) {
  const { notify } = useToast();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [lastReplyResult, setLastReplyResult] = useState<ReplyApplicationResult | null>(null);
  const [openPriorities, setOpenPriorities] = useState<Record<QuestionPriority, boolean>>({
    high: true,
    medium: true,
    low: true,
  });
  const message = useMemo(() => formatClientClarificationMessage(questions), [questions]);

  const handleApplyReply = () => {
    if (!onApplyReply || !replyText.trim()) return;
    const outcome = onApplyReply(replyText);
    if (outcome) {
      setLastReplyResult(outcome);
      if (outcome.resolvedUnclear.length + outcome.resolvedMissing.length + outcome.addedConfirmed.length > 0) {
        setReplyText('');
      }
    }
  };

  const copy = async (key: string, text: string, label: string) => {
    if (await copyTextToClipboard(text)) {
      setCopiedId(key);
      notify(label);
      setTimeout(() => setCopiedId(null), 1800);
    }
  };

  return (
    <div className="grid items-start gap-4 lg:grid-cols-12">
      <div className="min-w-0 space-y-4 lg:col-span-7">
        <section className="interactive-card reveal rounded-[22px] border border-line bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
            <div>
              <p className="eyebrow">Step 04 · Communicate</p>
              <h2 className="mt-2 text-2xl leading-tight text-ink">
                <KineticHeading as="span" text="Before you say yes, ask these." triggerOnView={false} />
              </h2>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-muted">
                Prioritized from unclear phrases and unmentioned decisions. Every question belongs to something the client
                actually wrote — or didn&apos;t.
              </p>
            </div>
            <button
              type="button"
              onClick={() => copy('all', questions.map((question, index) => `${index + 1}. ${question.question}`).join('\n'), 'Questions copied.')}
              className="btn btn-secondary btn-sm"
              disabled={questions.length === 0}
            >
              {copiedId === 'all' ? <Check className="h-3.5 w-3.5 text-ok" /> : <Copy className="h-3.5 w-3.5" />}
              Copy all
            </button>
          </div>

          <div className="mt-4 space-y-5">
            {(['high', 'medium', 'low'] as QuestionPriority[]).map((priority) => {
              const list = questions.filter((question) => question.priority === priority);
              if (list.length === 0) return null;
              const meta = PRIORITY[priority];
              const isOpen = openPriorities[priority];
              return (
                <div key={priority}>
                  <button
                    type="button"
                    onClick={() => setOpenPriorities((prev) => ({ ...prev, [priority]: !prev[priority] }))}
                    aria-expanded={isOpen}
                    aria-label={`Toggle ${meta.label} questions`}
                    className="flex w-full items-center justify-between gap-2 rounded-lg py-1 text-left transition-colors hover:bg-surface2/60"
                  >
                    <span className="flex items-center gap-2">
                      <span className={`chip ${meta.chip} !text-[10px] uppercase tracking-wide`}>{meta.label}</span>
                      <span className="text-[11px] text-faint">{meta.note}</span>
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-faint transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  <div className="accordion-grid" data-open={isOpen ? 'true' : 'false'}>
                    <div className="accordion-inner">
                      <div className="mt-2 space-y-1.5">
                        {list.map((question, qIdx) => (
                          <div
                            key={question.id}
                            style={{ '--stagger-index': qIdx } as CSSProperties}
                            className="stagger-item spring-interactive group flex items-start gap-2.5 rounded-xl border border-line bg-surface2/50 px-3.5 py-3 hover:bg-surface2"
                          >
                            <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                            <div className="min-w-0 flex-1">
                              <p className="text-[13px] leading-snug text-ink">{question.question}</p>
                              <p className="mt-0.5 text-[10px] text-faint">{question.context}</p>
                            </div>
                            <div className="flex shrink-0 items-center gap-0.5">
                              {onResolveQuestion && (
                                <button
                                  type="button"
                                  title="Mark as answered"
                                  aria-label={`Mark answered: ${question.question}`}
                                  onClick={() => onResolveQuestion(question)}
                                  className="rounded-md p-1.5 text-faint transition-colors hover:bg-surface hover:text-ok"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                aria-label={`Copy question: ${question.question}`}
                                onClick={() => copy(question.id, question.question, 'Question copied.')}
                                className="rounded-md p-1.5 text-faint transition-colors hover:bg-surface hover:text-ink"
                              >
                                {copiedId === question.id ? <Check className="h-3.5 w-3.5 text-ok" /> : <Copy className="h-3.5 w-3.5" />}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
            {questions.length === 0 && (
              <p className="py-8 text-center text-sm text-muted">No open questions — this request is unusually clear.</p>
            )}
          </div>
        </section>
      </div>

      <aside className="min-w-0 space-y-4 lg:col-span-5">
        <section className="interactive-card reveal overflow-hidden rounded-[22px] border border-[color:var(--accent-line)] bg-[color:var(--accent-tint)] p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-accent-strong" />
            <p className="eyebrow !text-accent-strong">Client Connect</p>
          </div>
          <h2 className="mt-2 text-[1.45rem] leading-tight text-ink">
            From unanswered questions to meaningful conversations.
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">
            Generate a clarification email that acknowledges what is confirmed and asks only about what is still open.
            Choose a tone, edit every word, preview it, then send from BriefReady.
          </p>
          <button type="button" onClick={onDraftEmail} className="btn btn-primary mt-3.5 w-full">
            <Mail className="h-4 w-4" /> Draft Email to Client
          </button>
          {!emailConfigured && canSend && (
            <p className="mt-2 text-center text-[10px] leading-relaxed text-faint">
              Connect Gmail, Outlook, SMTP, or Resend inside the composer or Settings to send directly.
            </p>
          )}
          {!canSend && (
            <p className="mt-2 text-center text-[10px] leading-relaxed text-faint">
              Sign in to send email and keep a communication history.
            </p>
          )}
        </section>

        <section className="interactive-card reveal reveal-2 rounded-[22px] border border-line bg-surface p-4 sm:p-5">
          <h3 className="flex items-center gap-2 text-sm font-medium text-ink">
            <ShieldCheck className="h-4 w-4 text-ok" /> What the email will never do
          </h3>
          <ul className="mt-2.5 space-y-1.5 text-[11px] leading-relaxed text-muted">
            <li>Present an assumption as an agreed requirement.</li>
            <li>Invent a budget, page count, or deadline.</li>
            <li>Claim a message was read or replied to.</li>
            <li>Report “sent” without provider acceptance.</li>
          </ul>
        </section>

        <section className="interactive-card reveal reveal-2 rounded-[22px] border border-line bg-surface p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-medium text-ink">Plain-text draft</h3>
            <button
              type="button"
              onClick={() => copy('message', message, 'Clarification message copied.')}
              className="btn btn-ghost btn-sm"
            >
              <Copy className="h-3 w-3" /> Copy draft
            </button>
          </div>
          <pre className="font-doc mt-2 max-h-52 overflow-y-auto whitespace-pre-wrap rounded-xl border border-line bg-surface2 p-3 text-[11px] leading-relaxed text-muted">
            {message}
          </pre>
        </section>

        {onApplyReply && (
          <section className="interactive-card focus-spotlight reveal reveal-2 rounded-[22px] border border-line bg-surface p-5">
            <div className="flex items-center gap-2">
              <MessageSquareReply className="h-4 w-4 text-accent-strong" />
              <h3 className="text-sm font-medium text-ink">Client replied?</h3>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
              Paste the client&apos;s reply below. BriefReady will extract confirmed details, clear matching pending
              clarifications, and update your brief automatically.
            </p>
            <textarea
              value={replyText}
              onChange={(event) => setReplyText(event.target.value)}
              rows={4}
              aria-label="Client reply message"
              placeholder="Example: We need 6 pages, budget is $5,000, launch by March 15, using Stripe, and we will provide all photos and copy."
              className="textarea font-doc mt-3 text-xs"
            />
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <span className="text-[10px] text-faint">Updates confirmed scope &amp; pending questions</span>
              <button
                type="button"
                onClick={handleApplyReply}
                disabled={!replyText.trim()}
                className="btn btn-primary btn-sm"
              >
                <Check className="h-3.5 w-3.5" /> Apply client reply
              </button>
            </div>
            {lastReplyResult && (
              <div className="fade-in mt-3 space-y-2 rounded-xl border border-[color:var(--ok-line)] bg-[color:var(--ok-bg)] px-3.5 py-2.5 text-[11px] leading-relaxed text-[color:var(--ok-ink)]">
                <p className="font-medium">{lastReplyResult.summary}</p>
                {lastReplyResult.addedConfirmed.length > 0 && (
                  <ul className="space-y-0.5 text-[10px]">
                    {lastReplyResult.addedConfirmed.map((item) => (
                      <li key={item.id}>+ Confirmed: {item.title}</li>
                    ))}
                  </ul>
                )}
                {generatedDraft && (
                  <div className="rounded-lg border border-[color:var(--ok-line)] bg-surface/85 p-2.5 text-ink">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[color:var(--ok-ink)]">
                        {generatedDraft.record ? 'Follow-up draft updated' : 'Updated follow-up email draft'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            copy(
                              'reply-draft',
                              `Subject: ${generatedDraft.subject}\n\n${generatedDraft.body}`,
                              'Updated draft email copied.',
                            )
                          }
                          className="rounded-md border border-line px-2 py-0.5 text-[10px] font-medium text-muted hover:text-ink"
                        >
                          {copiedId === 'reply-draft' ? 'Copied' : 'Copy email'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            generatedDraft.record && onSelectEmail
                              ? onSelectEmail(generatedDraft.record)
                              : onDraftEmail()
                          }
                          className="rounded-md bg-[var(--btn-bg,var(--accent-strong))] px-2 py-0.5 text-[10px] font-medium text-[var(--btn-ink,var(--on-accent))]"
                        >
                          Open draft
                        </button>
                      </div>
                    </div>
                    <p className="mt-1 truncate text-[11px] font-medium">{generatedDraft.subject}</p>
                    <p className="mt-1 whitespace-pre-line text-[10px] leading-relaxed text-muted line-clamp-4">{generatedDraft.body}</p>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        <section className="interactive-card reveal reveal-3 rounded-[22px] border border-line bg-surface p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-ink">Recent communication</h3>
            <span className="font-mono text-[10px] text-faint">{emails.length}</span>
          </div>
          <div className="mt-3 space-y-2">
            {emails.length === 0 && <p className="text-[11px] text-faint">No emails for this project yet.</p>}
            {emails.slice(0, 4).map((email) => (
              <button
                key={email.id}
                type="button"
                onClick={() => onSelectEmail?.(email)}
                className="block w-full rounded-lg border border-line bg-surface2/60 px-3 py-2 text-left transition-colors hover:border-linestrong"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[11px] font-medium text-ink">{email.subject || '(no subject)'}</p>
                  <span className={`chip !py-0 !text-[9px] ${email.status === 'sent' ? 'chip-ok' : email.status === 'failed' ? 'chip-alert' : ''}`}>
                    {email.status === 'failed' ? 'not delivered' : email.status}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[10px] text-faint">
                  {email.to || 'no recipient'} · {relativeTime(email.sentAt ?? email.updatedAt)}
                </p>
              </button>
            ))}
          </div>
          {emails.some((email) => email.status === 'sent') && (
            <p className="mt-3 flex items-center gap-1.5 border-t border-line pt-2.5 text-[10px] text-faint">
              <Send className="h-3 w-3" /> Delivery confirmed by the email provider
            </p>
          )}
        </section>
      </aside>
    </div>
  );
}
