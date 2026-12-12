// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EmailComposer } from './EmailComposer';
import { AuthProvider } from '../lib/auth';
import { defaultBriefTitle, type BriefRecord, type EmailRecord } from '../lib/records';
import { ToastProvider } from '../lib/toast';
import type { AnalysisResult } from '../types';

const SAMPLE_ANALYSIS: AnalysisResult = {
  id: 'an-1',
  createdAt: '2026-12-03T10:00:00.000Z',
  originalRequest: 'Need billing software quickly',
  isInsufficient: false,
  confirmed: [],
  unclear: [
    {
      id: 'unc-1',
      phrase: 'quickly',
      whyUnclear: 'No date',
      clarificationNeeded: 'What target launch date are you aiming for?',
      startIndex: 22,
      endIndex: 29,
      resolved: false,
    },
  ],
  missing: [],
  vagueWords: [],
  clarityScore: 40,
  briefSections: [
    {
      id: 'sec-1',
      key: 'confirmedScope',
      number: '01',
      title: 'Confirmed scope',
      items: ['Billing software'],
      emptyFallback: 'To be confirmed',
    },
  ],
  deliverables: [],
  pendingDeliverables: [],
  questions: [
    {
      id: 'q-1',
      priority: 'high',
      question: 'What target launch date are you aiming for?',
      context: 'Clarifies "quickly"',
      sourceType: 'unclear',
    },
  ],
};

const SAMPLE_BRIEF: BriefRecord = {
  id: 'brf_1',
  title: 'Billing automation',
  originalRequest: SAMPLE_ANALYSIS.originalRequest,
  analysis: SAMPLE_ANALYSIS,
  briefSections: SAMPLE_ANALYSIS.briefSections,
  deliverables: [],
  pendingDeliverables: [],
  questions: SAMPLE_ANALYSIS.questions,
  status: 'in_review',
  createdAt: '2026-12-03T10:00:00.000Z',
  updatedAt: '2026-12-03T10:00:00.000Z',
};

function okJson(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
  };
}

describe('EmailComposer & record helpers', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('never appends duplicate "project" in defaultBriefTitle', () => {
    expect(defaultBriefTitle(SAMPLE_ANALYSIS)).toBe('New project');
  });

  it('updates greeting live, configures email inline, sends without losing confirmation state, and renders sent records properly', async () => {
    const sentRecord: EmailRecord = {
      id: 'eml_1',
      briefId: 'brf_1',
      projectTitle: 'Billing automation',
      from: 'Jordan <jordan@studio.test>',
      to: 'client@acme.com',
      cc: '',
      bcc: '',
      clientName: 'Taylor',
      subject: 'A Few Quick Questions About Your Billing automation Project',
      body: 'Hi Taylor,\n\nQuestion body here.',
      tone: 'professional',
      length: 'balanced',
      attachBrief: true,
      status: 'sent',
      sentAt: '2026-12-03T11:30:00.000Z',
      providerId: 'msg-1',
      lastError: null,
      createdAt: '2026-12-03T11:29:00.000Z',
      updatedAt: '2026-12-03T11:30:00.000Z',
    };

    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/auth/me') {
        return okJson({
          user: { id: 'usr_1', name: 'Jordan Ellis', email: 'jordan@studio.test', createdAt: '2026-12-01T00:00:00Z' },
        });
      }
      if (url === '/api/email/status') {
        return okJson({ configured: false, provider: null, from: null, source: null });
      }
      if (url === '/api/email/config' && (!init?.method || init.method === 'GET')) {
        return okJson({
          active: { configured: false, provider: null, from: null, source: null },
          saved: null,
          serverFallback: { configured: false, provider: null, from: null },
        });
      }
      if (url === '/api/email/config' && init?.method === 'PUT') {
        return okJson({
          ok: true,
          active: { configured: true, provider: 'smtp', from: 'Jordan <jordan@studio.test>', source: 'user' },
          saved: {
            provider: 'smtp',
            from: 'Jordan <jordan@studio.test>',
            smtpHost: 'smtp.gmail.com',
            smtpPort: 465,
            smtpSecure: true,
            smtpUser: 'jordan@studio.test',
            hasSmtpPass: true,
            hasResendKey: false,
            updatedAt: '2026-12-03T11:29:00Z',
          },
        });
      }
      if (url === '/api/emails/send') {
        return okJson({ email: sentRecord, acceptedAt: sentRecord.sentAt });
      }
      return okJson({ error: 'Not found' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    let currentExisting: EmailRecord | null = null;
    const { rerender } = render(
      <AuthProvider>
        <ToastProvider>
          <EmailComposer
            open
            onClose={() => undefined}
            brief={SAMPLE_BRIEF}
            analysis={SAMPLE_ANALYSIS}
            existing={currentExisting}
            userName="Jordan Ellis"
            userEmail="jordan@studio.test"
            onSaved={(saved) => {
              currentExisting = saved;
            }}
          />
        </ToastProvider>
      </AuthProvider>,
    );

    expect(await screen.findByText('Connect an email sender to send directly')).toBeTruthy();

    const sendBtn = screen.getByRole('button', { name: /Send email/i }) as HTMLButtonElement;
    expect(sendBtn.disabled).toBe(true);

    // Update client name and verify greeting updates immediately
    const clientNameInput = screen.getByLabelText('Client name');
    fireEvent.change(clientNameInput, { target: { value: 'Taylor' } });
    const messageBox = screen.getByLabelText('Email message') as HTMLTextAreaElement;
    expect(messageBox.value.startsWith('Hi Taylor,')).toBe(true);

    // Configure email inline
    fireEvent.click(screen.getByRole('button', { name: /Configure email/i }));
    const passInput = await screen.findByLabelText(/App Password/i);
    fireEvent.change(passInput, { target: { value: 'abcd efgh ijkl mnop' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Save settings/i }));
    });

    await waitFor(() => {
      expect((screen.getByRole('button', { name: /Send email/i }) as HTMLButtonElement).disabled).toBe(false);
    });

    fireEvent.change(screen.getByLabelText('To'), { target: { value: 'client@acme.com' } });
    fireEvent.click(screen.getByRole('button', { name: /Send email/i }));
    expect(await screen.findByText('Send this email?')).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Confirm & send/i }));
    });

    // Simulate parent updating `existing` prop via onSaved (ClientConnect behavior)
    rerender(
      <AuthProvider>
        <ToastProvider>
          <EmailComposer
            open
            onClose={() => undefined}
            brief={SAMPLE_BRIEF}
            analysis={SAMPLE_ANALYSIS}
            existing={currentExisting}
            userName="Jordan Ellis"
            userEmail="jordan@studio.test"
          />
        </ToastProvider>
      </AuthProvider>,
    );

    expect(await screen.findByText('Accepted by your email provider')).toBeTruthy();
    expect(screen.getByText(/To client@acme\.com/)).toBeTruthy();
    expect(screen.getByText('Your questions are on their way.')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Duplicate as new draft/i })).toBeTruthy();
  });

  it('portals EmailComposer to document.body outside transformed route containers', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({ configured: false, provider: null, from: null, source: null }),
      })),
    );

    const { container } = render(
      <div className="page-dir-forward" data-testid="transformed-parent">
        <AuthProvider>
          <ToastProvider>
            <EmailComposer
              open
              onClose={() => undefined}
              brief={SAMPLE_BRIEF}
              analysis={SAMPLE_ANALYSIS}
              userName="Jordan Ellis"
              userEmail="jordan@studio.test"
            />
          </ToastProvider>
        </AuthProvider>
      </div>,
    );

    const dialog = screen.getByRole('dialog', { name: 'Email composer' });
    expect(dialog).toBeTruthy();
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(dialog.className).toContain('h-[100dvh]');
  });
});
