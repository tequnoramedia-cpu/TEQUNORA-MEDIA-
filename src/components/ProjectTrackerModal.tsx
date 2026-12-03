import { ArrowRight, CheckCircle2, FolderCheck, Radar, Search, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { PROJECT_STATUSES, type ProjectStatus } from '../data/tequnoraData';

interface ProjectTrackerModalProps {
  open: boolean;
  onClose: () => void;
  onOpenWorkspace: () => void;
}

interface TrackedProjectResult {
  referenceCode: string;
  projectTitle: string;
  serviceRequested: string;
  status: ProjectStatus;
  assignedTo: string;
  progressNotes: string;
  preferredCompletionDate: string;
  deliverablesCount: number;
  attachmentCount: number;
  completedAt?: string;
  deliveredAt?: string;
  updatedAt: string;
  requiresSignInForDownloads: boolean;
}

export function ProjectTrackerModal({
  open,
  onClose,
  onOpenWorkspace,
}: ProjectTrackerModalProps) {
  const [referenceCode, setReferenceCode] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<TrackedProjectResult | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleTrack = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setResult(null);
    setLoading(true);
    try {
      const res = await fetch('/api/enquiries/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ referenceCode: referenceCode.trim(), clientEmail: clientEmail.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not locate matching project.');
      } else {
        setResult(data.project);
      }
    } catch {
      setErrorMsg('Unable to reach project tracking service. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const currentStatusIndex = result ? PROJECT_STATUSES.indexOf(result.status) : -1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-tracker-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Radar className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0" />
            <h2
              id="project-tracker-title"
              className="font-display text-lg font-bold text-slate-900 dark:text-white"
            >
              Track Project Status
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close project tracker"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Enter your project reference code (e.g. <span className="font-mono">TEQ-2030-104</span>) and the email address used during submission to verify real-time status across all 8 project stages.
          </p>

          <form onSubmit={handleTrack} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-5">
              <label
                htmlFor="tracker-ref"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Reference Code *
              </label>
              <input
                id="tracker-ref"
                type="text"
                required
                value={referenceCode}
                onChange={(e) => setReferenceCode(e.target.value)}
                placeholder="TEQ-2030-..."
                className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-5">
              <label
                htmlFor="tracker-email"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Client Email *
              </label>
              <input
                id="tracker-email"
                type="email"
                required
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="you@organization.com"
                className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={loading}
                className="inline-flex w-full min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
              >
                <Search className="h-3.5 w-3.5" />
                <span>{loading ? '...' : 'Track'}</span>
              </button>
            </div>
          </form>

          {errorMsg && (
            <p
              role="alert"
              className="rounded-lg border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs text-red-700 dark:text-red-300"
            >
              {errorMsg}
            </p>
          )}

          {result && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060913] p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <p className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
                    {result.referenceCode} · {result.status}
                  </p>
                  <h3 className="mt-1 font-display text-base font-bold text-slate-900 dark:text-white">
                    {result.projectTitle}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {result.serviceRequested} · Assigned: {result.assignedTo}
                  </p>
                </div>

                <div className="text-right text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  <p>Target: {result.preferredCompletionDate || 'Flexible'}</p>
                  <p>Deliverables: {result.deliverablesCount}</p>
                </div>
              </div>

              {/* 8-Stage Status Ladder */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {PROJECT_STATUSES.map((st, idx) => {
                  const completed = idx <= currentStatusIndex;
                  const current = idx === currentStatusIndex;
                  return (
                    <div
                      key={st}
                      className={`rounded-lg border px-2.5 py-2 text-[11px] ${
                        current
                          ? 'border-blue-600 bg-blue-600/10 text-blue-700 dark:text-blue-300 font-semibold'
                          : completed
                            ? 'border-emerald-300 dark:border-emerald-800/60 bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-300'
                            : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <span className="font-mono tabular-nums mr-1">{idx + 1}.</span>
                      <span>{st}</span>
                    </div>
                  );
                })}
              </div>

              {result.progressNotes && (
                <div className="text-xs text-slate-700 dark:text-slate-300">
                  <span className="font-semibold text-slate-900 dark:text-white">Latest Note: </span>
                  {result.progressNotes}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400">
                  {result.deliverablesCount > 0 ? (
                    <>
                      <FolderCheck className="h-4 w-4 shrink-0" />
                      <span>
                        {result.deliverablesCount} deliverable(s) uploaded — sign in to preview or download.
                      </span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                      <span className="text-slate-600 dark:text-slate-300">
                        Sign in to your Client Portal for full file uploads &amp; notifications.
                      </span>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenWorkspace();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
                >
                  <span>Open Client Portal</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
