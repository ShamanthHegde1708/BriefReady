import { useEffect, useState } from 'react';
import { FileSignature, GitCompare } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ChangeRequestPanel } from '../components/workspace/ChangeRequestPanel';
import { DropdownSelect, EmptyState, PageHeading } from '../components/ui';
import { mergeChangeRequestIntoBrief } from '../engine/changeRequestAnalyzer';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { briefSavePayload, loadDemoBrief, saveDemoBrief, type BriefRecord } from '../lib/records';
import { useToast } from '../lib/toast';

export function ScopeChanges() {
  const { user } = useAuth();
  const { notify } = useToast();
  const [briefs, setBriefs] = useState<BriefRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [loading, setLoading] = useState(true);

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
        const analyzed = data.briefs.filter((b) => Boolean(b.analysis));
        setBriefs(analyzed);
        setSelectedId((prev) => prev || analyzed[0]?.id || '');
      })
      .catch(() => undefined)
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
    };
  }, [user]);

  const activeBrief = briefs.find((b) => b.id === selectedId) ?? null;

  const handleMergeChangeRequest = async (changeText: string) => {
    if (!activeBrief?.analysis) return;
    const result = mergeChangeRequestIntoBrief(
      activeBrief.analysis,
      changeText,
      activeBrief.deliverables,
      activeBrief.pendingDeliverables,
    );
    const updatedBrief: BriefRecord = {
      ...activeBrief,
      originalRequest: result.analysis.originalRequest,
      analysis: result.analysis,
      briefSections: result.analysis.briefSections,
      deliverables: result.deliverables,
      pendingDeliverables: result.pendingDeliverables,
      questions: result.analysis.questions,
      updatedAt: new Date().toISOString(),
    };

    if (!user) {
      saveDemoBrief(updatedBrief);
      setBriefs((prev) => prev.map((b) => (b.id === updatedBrief.id ? updatedBrief : b)));
      notify(result.summary);
      return;
    }

    try {
      const payload = briefSavePayload(updatedBrief);
      const saved = await api<{ brief: BriefRecord }>(`/briefs/${activeBrief.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setBriefs((prev) => prev.map((b) => (b.id === saved.brief.id ? saved.brief : b)));
      notify(result.summary);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not merge scope change.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Scope changes"
        title="Evaluate change requests before you agree."
        description="Compare incoming scope additions, removals, or timeline shifts against an existing project brief."
        action={
          briefs.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {user && activeBrief && (
                <Link
                  to={`/approvals?brief=${activeBrief.id}&kind=scope_change`}
                  className="btn btn-secondary btn-sm"
                >
                  <FileSignature className="h-3.5 w-3.5" /> Request Scope Sign-Off
                </Link>
              )}
              <div className="flex items-center gap-2 text-xs text-muted">
                <span>Project</span>
                <DropdownSelect
                  value={selectedId}
                  onChange={setSelectedId}
                  ariaLabel="Select project for scope change analysis"
                  size="sm"
                  autoWidth
                  align="right"
                  menuMinWidth={240}
                  options={briefs.map((brief) => ({
                    value: brief.id,
                    label: brief.title,
                    badge: `${brief.deliverables.length} items`,
                  }))}
                />
              </div>
            </div>
          )
        }
      />

      {loading ? (
        <div className="skeleton h-64 rounded-[22px]" />
      ) : activeBrief?.analysis ? (
        <ChangeRequestPanel
          baseline={activeBrief.analysis}
          onMergeChangeRequest={handleMergeChangeRequest}
        />
      ) : (
        <EmptyState
          icon={<GitCompare className="h-5 w-5" />}
          title="No analyzed projects yet"
          description="Analyze a client request in the workspace first so you have a confirmed baseline to compare scope changes against."
          action={
            <Link to="/workspace" className="btn btn-primary btn-sm">
              Create New Brief
            </Link>
          }
        />
      )}
    </div>
  );
}
