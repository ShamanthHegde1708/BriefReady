import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, FileCheck2, FileSignature, Mail } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmailComposer } from '../components/EmailComposer';
import { KineticHeading } from '../components/MotionPrimitives';
import { DropdownSelect, EmptyState, PageHeading } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { loadDemoBrief, type BriefRecord } from '../lib/records';
import { useToast } from '../lib/toast';
import { copyTextToClipboard } from '../utils/clipboard';
import { downloadTextFile } from '../utils/export';

function formatProposalDocument(brief: BriefRecord): string {
  const confirmed = brief.analysis?.confirmed ?? [];
  const openItems = [
    ...(brief.analysis?.unclear.map((u) => `"${u.phrase}" — ${u.clarificationNeeded}`) ?? []),
    ...(brief.analysis?.missing.map((m) => `${m.topic} — ${m.description}`) ?? []),
  ];

  const lines: string[] = [
    `PROJECT PROPOSAL: ${brief.title}`,
    '========================================',
    '',
    '1. CONFIRMED SCOPE & REQUIREMENTS',
    ...(confirmed.length > 0
      ? confirmed.map((item) => `• [${item.category}] ${item.title} (Source: "${item.quote}")`)
      : ['• To be confirmed']),
    '',
    '2. AGREED DELIVERABLES',
    ...(brief.deliverables.length > 0
      ? brief.deliverables.map((d) => `• ${d.name} — ${d.description}`)
      : ['• To be confirmed']),
    '',
    '3. BRIEF SUMMARY',
    ...brief.briefSections.flatMap((section) => [
      `${section.number} ${section.title}:`,
      ...(section.items.length > 0 ? section.items.map((i) => `  - ${i}`) : [`  - ${section.emptyFallback}`]),
    ]),
    '',
    '4. OPEN DECISIONS BEFORE FINAL SIGN-OFF',
    ...(openItems.length > 0 ? openItems.map((o) => `• ${o}`) : ['• None — all scope decisions confirmed.']),
    '',
  ];

  return lines.join('\n');
}

export function Proposals() {
  const { user } = useAuth();
  const { notify } = useToast();
  const [briefs, setBriefs] = useState<BriefRecord[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!user) {
      const demo = loadDemoBrief();
      const list = demo ? [demo] : [];
      setBriefs(list);
      setSelectedId(list[0]?.id ?? '');
      setLoading(false);
      return;
    }

    api<{ briefs: BriefRecord[] }>('/briefs')
      .then((data) => {
        if (cancelled) return;
        setBriefs(data.briefs);
        setSelectedId((prev) => prev || data.briefs[0]?.id || '');
      })
      .catch(() => undefined)
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
    };
  }, [user]);

  const activeBrief = briefs.find((b) => b.id === selectedId) ?? null;
  const proposalText = useMemo(() => (activeBrief ? formatProposalDocument(activeBrief) : ''), [activeBrief]);

  const copyProposal = async () => {
    if (!proposalText) return;
    if (await copyTextToClipboard(proposalText)) {
      setCopied(true);
      notify('Proposal copied to clipboard.');
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const exportProposal = () => {
    if (!activeBrief || !proposalText) return;
    const slug = activeBrief.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'project';
    downloadTextFile(`${slug}-proposal.txt`, proposalText);
    notify('Proposal exported.');
  };

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Proposals"
        title="Client-ready proposals grounded in confirmed facts."
        description="Generate a structured proposal directly from verified requirements, deliverables, and open sign-off items."
        action={
          briefs.length > 0 && (
            <div className="flex items-center gap-2 text-xs text-muted">
              <span>Project</span>
              <DropdownSelect
                value={selectedId}
                onChange={setSelectedId}
                ariaLabel="Select project for proposal"
                size="sm"
                autoWidth
                align="right"
                menuMinWidth={240}
                options={briefs.map((brief) => ({
                  value: brief.id,
                  label: brief.title,
                  badge: `${brief.deliverables.length} deliverables`,
                }))}
              />
            </div>
          )
        }
      />

      {loading ? (
        <div className="skeleton h-64 rounded-[22px]" />
      ) : !activeBrief ? (
        <EmptyState
          icon={<FileCheck2 className="h-5 w-5" />}
          title="No project proposals available yet"
          description="Create and analyze a brief first to generate a client proposal with zero invented scope."
          action={
            <Link to="/workspace" className="btn btn-primary btn-sm">
              Create New Brief
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          <article className="interactive-card reveal overflow-hidden rounded-[22px] border border-line bg-surface lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface2/60 px-5 py-4">
              <div>
                <p className="eyebrow !text-[10px]">Proposal preview</p>
                <h2 className="mt-1 text-lg font-medium text-ink">
                  <KineticHeading
                    as="span"
                    text={activeBrief.title}
                    triggerOnView={false}
                    visitKey={`/proposals::${activeBrief.id}::${activeBrief.title}`}
                  />
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={copyProposal} className="btn btn-secondary btn-sm">
                  {copied ? <Check className="h-3.5 w-3.5 text-ok" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button type="button" onClick={exportProposal} className="btn btn-secondary btn-sm">
                  <Download className="h-3.5 w-3.5" /> Export
                </button>
                {user && (
                  <>
                    <Link
                      to={`/approvals?brief=${activeBrief.id}&kind=quotation`}
                      className="btn btn-secondary btn-sm"
                    >
                      <FileSignature className="h-3.5 w-3.5" /> Request Sign-Off
                    </Link>
                    <button type="button" onClick={() => setComposerOpen(true)} className="btn btn-primary btn-sm">
                      <Mail className="h-3.5 w-3.5" /> Send to client
                    </button>
                  </>
                )}
              </div>
            </div>
            <pre className="font-doc max-h-[34rem] overflow-y-auto whitespace-pre-wrap p-5 text-xs leading-relaxed text-ink sm:p-6">
              {proposalText}
            </pre>
          </article>

          <aside className="space-y-4 lg:col-span-4">
            <div className="interactive-card interactive-tilt reveal reveal-2 rounded-[22px] border border-line bg-surface p-5">
              <p className="text-sm font-medium text-ink">Proposal summary</p>
              <dl className="mt-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <dt className="text-muted">Confirmed requirements</dt>
                  <dd className="font-mono font-semibold text-ink">{activeBrief.analysis?.confirmed.length ?? 0}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted">Deliverables</dt>
                  <dd className="font-mono font-semibold text-ink">{activeBrief.deliverables.length}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted">Open questions</dt>
                  <dd className="font-mono font-semibold text-ink">{activeBrief.questions.length}</dd>
                </div>
              </dl>
              <div className="mt-4 flex flex-col gap-2 border-t border-line pt-4">
                <Link
                  to={user ? `/workspace?id=${activeBrief.id}` : '/workspace?demo=1'}
                  className="btn btn-secondary btn-sm w-full"
                >
                  Edit brief &amp; deliverables
                </Link>
                {user && (
                  <Link to="/client-connect" className="btn btn-ghost btn-sm w-full">
                    Open Client Communication
                  </Link>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}

      {composerOpen && activeBrief && (
        <EmailComposer
          open={composerOpen}
          onClose={() => setComposerOpen(false)}
          brief={activeBrief}
          analysis={activeBrief.analysis}
          userName={user?.name ?? ''}
          userEmail={user?.email ?? ''}
        />
      )}
    </div>
  );
}
