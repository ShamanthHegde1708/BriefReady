import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  FileText,
  Loader2,
  Mail,
  Paperclip,
  RefreshCw,
  Send,
  Settings2,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { AnalysisResult } from '../types';
import { api, ApiError } from '../lib/api';
import { copyTextToClipboard } from '../utils/clipboard';
import {
  generateEmailDraft,
  LENGTHS,
  TONES,
  type EmailLength,
  type EmailTone,
} from '../lib/emailDraft';
import { formatEmailBriefAttachment, type BriefRecord, type EmailRecord, type EmailStatus } from '../lib/records';
import { useToast } from '../lib/toast';
import { formatDate } from '../lib/format';
import { EmailDeliverySetup } from './EmailDeliverySetup';
import { MorphIcon } from './MotionPrimitives';
import { DropdownSelect, Field, FormError, Spinner } from './ui';

interface EmailComposerProps {
  open: boolean;
  onClose: () => void;
  brief: BriefRecord | null;
  analysis: AnalysisResult | null;
  existing?: EmailRecord | null;
  userName: string;
  userEmail: string;
  onSaved?: (email: EmailRecord) => void;
  onStatusChange?: (status: EmailStatus) => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;

function isValidEmailList(value: string): boolean {
  const parts = value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return parts.length > 0 && parts.every((item) => EMAIL_RE.test(item));
}

export function EmailComposer({
  open,
  onClose,
  brief,
  analysis,
  existing,
  userName,
  userEmail,
  onSaved,
  onStatusChange,
}: EmailComposerProps) {
  const { notify } = useToast();
  const [status, setStatus] = useState<EmailStatus | null>(null);
  const [to, setTo] = useState('');
  const [cc, setCc] = useState('');
  const [bcc, setBcc] = useState('');
  const [showCc, setShowCc] = useState(false);
  const [clientName, setClientName] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [tone, setTone] = useState<EmailTone>('professional');
  const [length, setLength] = useState<EmailLength>('balanced');
  const [attachBrief, setAttachBrief] = useState(true);
  const [showPreview, setShowPreview] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [emailId, setEmailId] = useState<string | null>(null);
  const [sentAt, setSentAt] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState('');
  const [copied, setCopied] = useState(false);
  const [planeVisible, setPlaneVisible] = useState(false);

  const initializedKeyRef = useRef<string | null>(null);
  const title = existing?.projectTitle || brief?.title || '';

  useEffect(() => {
    if (!open) {
      initializedKeyRef.current = null;
      return;
    }

    const sessionKey = existing ? `existing:${existing.id}:${existing.updatedAt}` : `new:${brief?.id ?? 'standalone'}:${analysis?.questions.length ?? 0}:${analysis?.confirmed.length ?? 0}`;
    if (initializedKeyRef.current === sessionKey) {
      return;
    }
    initializedKeyRef.current = sessionKey;

    setError(existing?.status === 'failed' && existing.lastError ? existing.lastError : null);
    setConfirming(false);
    setSetupOpen(false);
    setPlaneVisible(false);

    api<EmailStatus>('/email/status')
      .then((next) => {
        setStatus(next);
        onStatusChange?.(next);
      })
      .catch(() => setStatus({ configured: false, provider: null, from: null, source: null }));

    if (existing) {
      setTo(existing.to);
      setCc(existing.cc);
      setBcc(existing.bcc);
      setShowCc(Boolean(existing.cc || existing.bcc));
      setClientName(existing.clientName);
      setSubject(existing.subject);
      setBody(existing.body);
      setTone((existing.tone as EmailTone) || 'professional');
      setLength((existing.length as EmailLength) || 'balanced');
      setAttachBrief(existing.attachBrief);
      setEmailId(existing.id);
      setSentAt(existing.status === 'sent' ? existing.sentAt : null);
      setSentTo(existing.status === 'sent' ? existing.to : '');
      return;
    }

    if (analysis) {
      const draft = generateEmailDraft(analysis, {
        tone: 'professional',
        length: 'balanced',
        clientName: '',
        senderName: userName,
        projectTitle: brief?.title,
      });
      setSubject(draft.subject);
      setBody(draft.body);
    } else {
      setSubject('');
      setBody('');
    }
    setTo('');
    setCc('');
    setBcc('');
    setShowCc(false);
    setClientName('');
    setEmailId(null);
    setSentAt(null);
    setSentTo('');
    setTone('professional');
    setLength('balanced');
    setAttachBrief(true);
  }, [open, existing, analysis, brief?.id, brief?.title, userName, onStatusChange]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (setupOpen) setSetupOpen(false);
      else if (confirming) setConfirming(false);
      else onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, setupOpen, confirming, onClose]);

  const isSent = Boolean(sentAt);

  const regenerate = (nextTone = tone, nextLength = length) => {
    if (!analysis || isSent) return;
    const draft = generateEmailDraft(analysis, {
      tone: nextTone,
      length: nextLength,
      clientName,
      senderName: userName,
      projectTitle: brief?.title,
    });
    setSubject(draft.subject);
    setBody(draft.body);
    notify('Draft regenerated with your tone and length.', 'info');
  };

  const applyTone = (next: EmailTone) => {
    if (isSent) return;
    setTone(next);
    regenerate(next, length);
  };

  const applyLength = (next: EmailLength) => {
    if (isSent) return;
    setLength(next);
    regenerate(tone, next);
  };

  const handleClientNameChange = (next: string) => {
    setClientName(next);
    if (isSent) return;
    const greetingName = next.trim() || 'there';
    setBody((prev) => prev.replace(/^(Hi|Dear|Hey)\s+[^,\n]+,/, `$1 ${greetingName},`));
  };

  const briefAttachment = useMemo(() => {
    if (!attachBrief || !brief) return '';
    return (
      formatEmailBriefAttachment(brief.title, brief.briefSections) ||
      `\n\n---\nProject brief: ${brief.title} attached for reference.`
    );
  }, [attachBrief, brief]);

  const persistedBody = useMemo(
    () => (briefAttachment ? `${body}${briefAttachment}` : body),
    [briefAttachment, body],
  );

  const gmailHref = useMemo(() => {
    const params = new URLSearchParams();
    params.set('view', 'cm');
    params.set('fs', '1');
    if (to.trim()) params.set('to', to.trim());
    if (cc.trim()) params.set('cc', cc.trim());
    if (bcc.trim()) params.set('bcc', bcc.trim());
    if (subject.trim()) params.set('su', subject.trim());
    if (persistedBody.trim()) params.set('body', persistedBody.slice(0, 6000));
    return `https://mail.google.com/mail/?${params.toString()}`;
  }, [to, cc, bcc, subject, persistedBody]);

  const validate = (): boolean => {
    if (!isValidEmailList(to)) {
      setError('Enter a valid recipient email address before sending.');
      return false;
    }
    if (cc.trim() && !isValidEmailList(cc)) {
      setError('The CC address does not look valid.');
      return false;
    }
    if (bcc.trim() && !isValidEmailList(bcc)) {
      setError('The BCC address does not look valid.');
      return false;
    }
    if (!subject.trim()) {
      setError('Add a subject so your client knows what this is about.');
      return false;
    }
    if (body.trim().length < 10) {
      setError('The message is too short to send.');
      return false;
    }
    return true;
  };

  const saveDraft = async (silent = false): Promise<EmailRecord | null> => {
    if (isSent) return null;
    setSaving(true);
    setError(null);
    const payload = {
      briefId: brief?.id || null,
      projectTitle: title,
      to: to.trim(),
      cc: cc.trim(),
      bcc: bcc.trim(),
      clientName,
      subject,
      body,
      tone,
      length,
      attachBrief,
    };
    try {
      const result = emailId
        ? await api<{ email: EmailRecord }>(`/emails/${emailId}`, { method: 'PATCH', body: JSON.stringify(payload) })
        : await api<{ email: EmailRecord }>('/emails', { method: 'POST', body: JSON.stringify(payload) });
      setEmailId(result.email.id);
      initializedKeyRef.current = `existing:${result.email.id}:${result.email.updatedAt}`;
      onSaved?.(result.email);
      if (!silent) notify('Draft saved to Client Communication.');
      return result.email;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the draft.');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const duplicateAsDraft = async () => {
    setSaving(true);
    setError(null);
    try {
      const result = await api<{ email: EmailRecord }>('/emails', {
        method: 'POST',
        body: JSON.stringify({
          briefId: brief?.id || existing?.briefId || null,
          projectTitle: title,
          to: to.trim(),
          cc: cc.trim(),
          bcc: bcc.trim(),
          clientName,
          subject: subject ? `${subject} (follow-up)` : 'Follow-up',
          body,
          tone,
          length,
          attachBrief,
        }),
      });
      initializedKeyRef.current = `existing:${result.email.id}:${result.email.updatedAt}`;
      setEmailId(result.email.id);
      setSentAt(null);
      setSentTo('');
      setSubject(result.email.subject);
      onSaved?.(result.email);
      notify('Created a new editable draft from this email.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not duplicate this email.');
    } finally {
      setSaving(false);
    }
  };

  const confirmSend = async () => {
    if (!validate()) {
      setConfirming(false);
      return;
    }
    setSending(true);
    setError(null);
    try {
      const result = await api<{ email: EmailRecord; acceptedAt: string }>('/emails/send', {
        method: 'POST',
        body: JSON.stringify({
          emailId,
          briefId: brief?.id || null,
          briefSections: brief?.briefSections ?? [],
          projectTitle: title,
          to: to.trim(),
          cc: cc.trim(),
          bcc: bcc.trim(),
          clientName,
          subject,
          body,
          tone,
          length,
          attachBrief,
        }),
      });
      initializedKeyRef.current = `existing:${result.email.id}:${result.email.updatedAt}`;
      setSentAt(result.acceptedAt);
      setSentTo(result.email.to);
      setEmailId(result.email.id);
      setConfirming(false);
      setPlaneVisible(true);
      onSaved?.(result.email);
      setTimeout(() => setPlaneVisible(false), 1600);
    } catch (err) {
      if (err instanceof ApiError && err.data && typeof err.data === 'object' && 'email' in err.data) {
        const failedEmail = err.data.email as EmailRecord | undefined;
        if (failedEmail?.id) {
          initializedKeyRef.current = `existing:${failedEmail.id}:${failedEmail.updatedAt}`;
          setEmailId(failedEmail.id);
          onSaved?.(failedEmail);
        }
      }
      setError(err instanceof Error ? err.message : 'The email could not be sent.');
      setConfirming(false);
      api<EmailStatus>('/email/status')
        .then((next) => {
          setStatus(next);
          onStatusChange?.(next);
        })
        .catch(() => undefined);
    } finally {
      setSending(false);
    }
  };

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(`Subject: ${subject}\n\n${persistedBody}`);
    if (ok) {
      setCopied(true);
      notify('Email copied to your clipboard.');
      setTimeout(() => setCopied(false), 1800);
    }
  };

  if (!open) return null;

  const configured = status?.configured ?? false;

  const composerMarkup = (
    <div className="fixed inset-0 z-[72] flex justify-end bg-[rgba(20,16,32,0.42)] backdrop-blur-sm">
      <button type="button" aria-label="Close email composer" className="absolute inset-0 cursor-default" onClick={onClose} />
      <aside
        role="dialog"
        aria-modal="true"
        className="slide-panel relative flex h-[100dvh] max-h-[100dvh] w-full max-w-[43rem] flex-col border-l border-line bg-canvas/90 backdrop-blur-2xl"
        aria-label="Email composer"
      >
        <header className="flex shrink-0 flex-wrap items-start justify-between gap-3 border-b border-line bg-surface/75 px-4 py-3.5 backdrop-blur-xl sm:px-5 sm:py-4">
          <div className="min-w-0">
            <p className="eyebrow">Client Connect</p>
            <h2 className="mt-1 text-lg text-ink sm:text-xl">{isSent ? 'Sent client email' : 'Draft email to client'}</h2>
            <p className="mt-0.5 text-[11px] text-faint">
              From unanswered questions to meaningful conversations.
            </p>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            {!isSent && (
              <button
                type="button"
                onClick={() => setSetupOpen((prev) => !prev)}
                className="btn btn-ghost btn-sm"
                title="Configure email delivery"
              >
                <Settings2 className="h-3.5 w-3.5" />
                {configured ? 'Sender' : 'Configure'}
              </button>
            )}
            <button type="button" onClick={handleCopy} className="btn btn-secondary btn-sm">
              <MorphIcon
                active={copied}
                inactive={<Copy className="h-3.5 w-3.5" />}
                activeIcon={<Check className="h-3.5 w-3.5 text-ok" />}
              />
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button type="button" onClick={onClose} className="icon-btn" aria-label="Close composer">
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="space-y-4 px-5 py-5">
            {sentAt && (
              <div className="flex items-start gap-3 rounded-xl border border-[color:var(--ok-line)] bg-[color:var(--ok-bg)] px-4 py-3">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-ok" />
                <div>
                  <p className="text-sm font-medium text-ink">Accepted by your email provider</p>
                  <p className="mt-0.5 text-xs text-muted">
                    To {sentTo || to} · {formatDate(sentAt)}. This is saved in Client Communication.
                  </p>
                </div>
              </div>
            )}

            {status && !configured && !setupOpen && !isSent && (
              <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[color:var(--warn-line)] bg-[color:var(--warn-bg)] px-4 py-3 text-[color:var(--warn-ink)]">
                <div className="flex min-w-0 flex-1 items-start gap-2.5 text-xs leading-relaxed">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-semibold">Connect an email sender to send directly</p>
                    <p className="mt-0.5">
                      Set up Gmail, Outlook, Custom SMTP, or Resend right here so BriefReady can deliver emails directly.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSetupOpen(true)}
                  className="btn btn-primary btn-sm shrink-0"
                >
                  <Settings2 className="h-3.5 w-3.5" /> Configure email
                </button>
              </div>
            )}

            {setupOpen && (
              <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
                <div className="mb-3 flex items-center justify-between border-b border-line pb-2.5">
                  <div>
                    <h3 className="text-sm font-medium text-ink">Email delivery setup</h3>
                    <p className="text-[11px] text-faint">Connect Gmail, Outlook, SMTP, or Resend to send from BriefReady.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSetupOpen(false)}
                    className="icon-btn h-7 w-7"
                    aria-label="Close email setup"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <EmailDeliverySetup
                  compact
                  onStatusChange={(next) => {
                    setStatus(next);
                    onStatusChange?.(next);
                  }}
                />
              </div>
            )}

            <FormError message={error} />
            {error && !isSent && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setSetupOpen(true)}
                  className="btn btn-secondary btn-sm"
                >
                  <Settings2 className="h-3.5 w-3.5" /> Update sender settings
                </button>
                <a
                  href={gmailHref}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-ghost btn-sm"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Go to Gmail
                </a>
              </div>
            )}

            <div className="rounded-2xl border border-line bg-surface">
              <div className="grid grid-cols-[4.5rem_1fr] items-center gap-2 border-b border-line px-4 py-2.5">
                <span className="text-[11px] font-medium text-muted">From</span>
                <span className="truncate text-xs text-ink">
                  {status?.from || 'BriefReady'} <span className="text-faint">· reply-to {userEmail}</span>
                </span>
              </div>

              <div className="grid grid-cols-[4.5rem_1fr] items-center gap-2 border-b border-line px-4 py-2">
                <label htmlFor="email-to" className="text-[11px] font-medium text-muted">
                  To
                </label>
                <input
                  id="email-to"
                  type="email"
                  multiple
                  disabled={isSent}
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                  placeholder="client@company.com"
                  className="w-full bg-transparent py-1 text-sm text-ink outline-none placeholder:text-faint disabled:opacity-75"
                />
              </div>

              {showCc && (
                <>
                  <div className="grid grid-cols-[4.5rem_1fr] items-center gap-2 border-b border-line px-4 py-2">
                    <label htmlFor="email-cc" className="text-[11px] font-medium text-muted">
                      CC
                    </label>
                    <input
                      id="email-cc"
                      type="email"
                      multiple
                      disabled={isSent}
                      value={cc}
                      onChange={(event) => setCc(event.target.value)}
                      placeholder="Optional"
                      className="w-full bg-transparent py-1 text-sm text-ink outline-none placeholder:text-faint disabled:opacity-75"
                    />
                  </div>
                  <div className="grid grid-cols-[4.5rem_1fr] items-center gap-2 border-b border-line px-4 py-2">
                    <label htmlFor="email-bcc" className="text-[11px] font-medium text-muted">
                      BCC
                    </label>
                    <input
                      id="email-bcc"
                      type="email"
                      multiple
                      disabled={isSent}
                      value={bcc}
                      onChange={(event) => setBcc(event.target.value)}
                      placeholder="Optional"
                      className="w-full bg-transparent py-1 text-sm text-ink outline-none placeholder:text-faint disabled:opacity-75"
                    />
                  </div>
                </>
              )}

              <div className="grid grid-cols-[4.5rem_1fr] items-center gap-2 border-b border-line px-4 py-2">
                <label htmlFor="email-subject" className="text-[11px] font-medium text-muted">
                  Subject
                </label>
                <input
                  id="email-subject"
                  type="text"
                  disabled={isSent}
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  placeholder="A few quick questions about your project"
                  className="w-full bg-transparent py-1 text-sm font-medium text-ink outline-none placeholder:text-faint disabled:opacity-75"
                />
              </div>

              <div className="flex items-center justify-between px-4 py-2">
                <button
                  type="button"
                  onClick={() => setShowCc((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-muted hover:text-ink"
                >
                  <Users className="h-3 w-3" />
                  {showCc ? 'Hide CC / BCC' : 'Add CC / BCC'}
                </button>
                {isSent && <span className="chip chip-ok">Sent record</span>}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Client name" hint="Used in the greeting.">
                {(id) => (
                  <input
                    id={id}
                    type="text"
                    disabled={isSent}
                    value={clientName}
                    onChange={(event) => handleClientNameChange(event.target.value)}
                    placeholder="e.g. Jordan"
                    className="input !py-2 text-sm disabled:opacity-75"
                  />
                )}
              </Field>
              <Field label="Project">
                {() => <div className="input flex items-center gap-2 !py-2 text-sm text-muted">{title || 'Standalone email'}</div>}
              </Field>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="label">Tone</p>
                <DropdownSelect<EmailTone>
                  value={tone}
                  disabled={isSent}
                  onChange={applyTone}
                  ariaLabel="Email tone"
                  size="sm"
                  options={TONES.map((item) => ({
                    value: item.id,
                    label: item.label,
                    description: item.description,
                  }))}
                />
                <p className="hint mt-1">{TONES.find((item) => item.id === tone)?.description}</p>
              </div>
              <div>
                <p className="label">Length</p>
                <DropdownSelect<EmailLength>
                  value={length}
                  disabled={isSent}
                  onChange={applyLength}
                  ariaLabel="Email length"
                  size="sm"
                  options={LENGTHS.map((item) => ({
                    value: item.id,
                    label: item.label,
                    description: item.description,
                  }))}
                />
                <button
                  type="button"
                  onClick={() => regenerate()}
                  disabled={!analysis || isSent}
                  className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-accent-strong disabled:opacity-50"
                >
                  <RefreshCw className="h-3 w-3" /> Regenerate draft
                </button>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <p className="label !mb-0">Message</p>
                <button
                  type="button"
                  onClick={() => setShowPreview((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-muted hover:text-ink"
                  aria-pressed={showPreview}
                >
                  {showPreview ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                  {showPreview ? 'Hide preview' : 'Show preview'}
                </button>
              </div>
              <textarea
                value={body}
                disabled={isSent}
                onChange={(event) => setBody(event.target.value)}
                rows={14}
                className="textarea font-doc text-sm disabled:opacity-75"
                aria-label="Email message"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-3 text-xs text-muted">
              <input
                type="checkbox"
                disabled={isSent}
                checked={attachBrief}
                onChange={(event) => setAttachBrief(event.target.checked)}
                className="h-4 w-4 rounded border-linestrong accent-[var(--accent-strong)]"
              />
              <Paperclip className="h-3.5 w-3.5" />
              Attach the project brief for reference
              <span className="ml-auto text-[10px] text-faint">{brief ? 'confirmed facts only' : 'no brief attached'}</span>
            </label>

            {showPreview && (
              <div className="overflow-hidden rounded-2xl border border-line bg-surface">
                <div className="flex items-center justify-between border-b border-line bg-surface2 px-4 py-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted">
                    <Mail className="h-3 w-3" /> Live preview
                  </span>
                  <span className="text-[10px] text-faint">Plain text · reply-to you</span>
                </div>
                <div className="px-4 py-4">
                  <p className="text-xs text-faint">{subject || '(no subject yet)'}</p>
                  <pre className="font-doc mt-3 whitespace-pre-wrap text-[13px] leading-relaxed text-ink">
                    {persistedBody || 'Your email will appear here…'}
                  </pre>
                  {attachBrief && brief && (
                    <div className="mt-4 flex items-center gap-2 rounded-lg border border-line bg-surface2 px-3 py-2 text-[11px] text-muted">
                      <FileText className="h-3.5 w-3.5 text-accent" />
                      {brief.title} — project brief included
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <footer className="flex shrink-0 flex-wrap items-center gap-2 border-t border-line bg-surface px-4 py-3 sm:px-5 sm:py-3.5">
          {isSent ? (
            <button type="button" onClick={duplicateAsDraft} disabled={saving} className="btn btn-secondary btn-sm">
              {saving ? <Spinner /> : <Copy className="h-3.5 w-3.5" />}
              Duplicate as new draft
            </button>
          ) : (
            <button type="button" onClick={() => saveDraft()} disabled={saving} className="btn btn-secondary btn-sm">
              {saving ? <Spinner /> : null}
              Save draft
            </button>
          )}
          <button type="button" onClick={handleCopy} className="btn btn-ghost btn-sm">
            <Copy className="h-3.5 w-3.5" /> Copy email
          </button>
          <a
            href={gmailHref}
            target="_blank"
            rel="noreferrer"
            className="btn btn-ghost btn-sm"
            title="Open this draft in Gmail in your browser"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Go to Gmail
          </a>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden text-[10px] text-faint sm:block">
              {isSent
                ? 'Sent record'
                : configured
                  ? 'Preview and confirm before sending'
                  : 'Configure email above to send directly'}
            </span>
            <button
              type="button"
              onClick={() => {
                if (validate()) setConfirming(true);
              }}
              disabled={!configured || sending || isSent}
              className="btn btn-primary btn-sm"
            >
              {sending ? <Spinner /> : <Send className="h-3.5 w-3.5" />}
              {isSent ? 'Sent' : sending ? 'Sending…' : 'Send email'}
            </button>
          </div>
        </footer>

        {confirming && (
          <div className="absolute inset-0 z-10 flex flex-col justify-end bg-[rgba(20,19,25,0.45)] p-4 sm:items-center sm:justify-center">
            <div className="pop-in max-h-[85dvh] w-full overflow-y-auto rounded-2xl border border-line bg-surface p-5 shadow-xl sm:max-w-xl">
              <h3 className="text-xl text-ink">Send this email?</h3>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Check the recipient and full message. BriefReady only reports success once your email provider accepts it.
              </p>
              <div className="mt-4 rounded-xl border border-line bg-surface2 p-3.5 text-xs">
                <p className="text-faint">
                  To <span className="font-medium text-ink">{to}</span> · From{' '}
                  <span className="text-ink">{status?.from || 'BriefReady'}</span>
                  {cc && <> · CC {cc}</>}
                  {bcc && <> · BCC {bcc}</>}
                </p>
                <p className="mt-2 font-medium text-ink">{subject}</p>
                <pre className="mt-2 max-h-48 overflow-y-auto whitespace-pre-wrap font-sans leading-relaxed text-muted">
                  {persistedBody}
                </pre>
                {attachBrief && brief && <p className="mt-2 text-[11px] text-faint">+ project brief included</p>}
              </div>
              <div className="mt-4 flex items-center justify-end gap-2">
                <button type="button" onClick={() => setConfirming(false)} className="btn btn-secondary btn-sm">
                  Keep editing
                </button>
                <button type="button" onClick={confirmSend} disabled={sending} className="btn btn-primary btn-sm">
                  {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  {sending ? 'Sending…' : 'Confirm & send'}
                </button>
              </div>
            </div>
          </div>
        )}

        {planeVisible && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-surface/70 backdrop-blur-[1px]">
            <div className="text-center">
              <div className="plane-fly mx-auto w-fit text-accent-strong">
                <Send className="h-10 w-10" />
              </div>
              <p className="mt-3 text-lg text-ink">Your questions are on their way.</p>
              <p className="mt-1 text-xs text-muted">Accepted for delivery to {sentTo}.</p>
            </div>
          </div>
        )}
      </aside>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(composerMarkup, document.body) : composerMarkup;
}
