import {
  Archive,
  ArrowRight,
  Download,
  ExternalLink,
  Eye,
  FileAudio,
  FileImage,
  FileText,
  Film,
  FolderCheck,
  Globe,
  Lock,
  Radar,
  RefreshCw,
  Star,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  PROJECT_STATUSES,
  safeHttpUrl,
  type DeliverableRecord,
  type ProjectStatus,
} from '../data/tequnoraData';
import { downloadAuthorizedFile, fetchAuthorizedPreviewUrl } from '../utils/authorizedFiles';

interface DeliveryEnquirySummary {
  id: string;
  referenceCode: string;
  projectTitle: string;
  serviceRequested: string;
  status: ProjectStatus;
  completedAt?: string;
  deliveredAt?: string;
  updatedAt: string;
  deliverables: DeliverableRecord[];
}

interface DeliveryCentrePreviewProps {
  currentUser: { id: string; name: string; role: 'client' | 'admin' } | null;
  authToken: string | null;
  refreshSignal?: number;
  onOpenWorkspaceResults: () => void;
  onOpenTracker: () => void;
  onJumpToInquiry: () => void;
  onJumpToReviews: () => void;
}

const DELIVERABLE_FORMATS = [
  { label: 'Videos', detail: 'Edited reels, documentaries, commercials & MP4 masters', icon: Film },
  { label: 'Images & Graphic Designs', detail: 'Retouched shoots, logos, posters & brand packs', icon: FileImage },
  { label: 'Documents & Reports', detail: 'Proposals, QA audits, scripts & PDF documentation', icon: FileText },
  { label: 'Audio Files', detail: 'Voiceovers, soundtracks & mastered audio exports', icon: FileAudio },
  { label: 'Websites & Project Files', detail: 'Live deployed portals & packaged ZIP source archives', icon: Globe },
];

export function DeliveryCentrePreview({
  currentUser,
  authToken,
  refreshSignal = 0,
  onOpenWorkspaceResults,
  onOpenTracker,
  onJumpToInquiry,
  onJumpToReviews,
}: DeliveryCentrePreviewProps) {
  const [projects, setProjects] = useState<DeliveryEnquirySummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [previewTarget, setPreviewTarget] = useState<DeliverableRecord | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const loadProjects = useCallback(async () => {
    if (!currentUser) {
      setProjects([]);
      return;
    }
    setLoading(true);
    try {
      const headers: Record<string, string> = {};
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch('/api/enquiries?limit=25', {
        credentials: 'include',
        headers,
      });
      if (res.ok) {
        const data = await res.json();
        setProjects(Array.isArray(data.enquiries) ? data.enquiries : []);
      }
    } catch {
      // Ignore network transient
    } finally {
      setLoading(false);
    }
  }, [currentUser, authToken]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects, refreshSignal]);

  const closePreview = useCallback(() => {
    if (previewBlobUrl) {
      URL.revokeObjectURL(previewBlobUrl);
    }
    setPreviewBlobUrl(null);
    setPreviewTarget(null);
  }, [previewBlobUrl]);

  useEffect(() => {
    if (!previewTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePreview();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewTarget, closePreview]);

  const handleDownload = async (fileId: string, filename: string) => {
    setActionError(null);
    setDownloadingId(fileId);
    const res = await downloadAuthorizedFile(fileId, filename, authToken);
    setDownloadingId(null);
    if (!res.ok && res.error) {
      setActionError(res.error);
    }
  };

  const handleOpenPreview = async (del: DeliverableRecord) => {
    if (!del.fileId) return;
    setActionError(null);
    setPreviewTarget(del);
    setPreviewLoading(true);
    if (previewBlobUrl) URL.revokeObjectURL(previewBlobUrl);
    const res = await fetchAuthorizedPreviewUrl(del.fileId, authToken);
    setPreviewLoading(false);
    if (!res.ok || !res.url) {
      setActionError(res.error || 'Preview could not be loaded.');
      setPreviewTarget(null);
      return;
    }
    setPreviewBlobUrl(res.url);
  };

  const deliverableProjects = projects.filter(
    (p) =>
      p.deliverables.length > 0 ||
      p.status === 'Completed' ||
      p.status === 'Delivered' ||
      p.status === 'Awaiting Client Feedback'
  );

  const getDeliverableIcon = (type: DeliverableRecord['deliverableType']) => {
    switch (type) {
      case 'video':
        return Film;
      case 'image':
        return FileImage;
      case 'audio':
        return FileAudio;
      case 'document':
        return FileText;
      case 'archive':
        return Archive;
      default:
        return Globe;
    }
  };

  return (
    <section
      id="results"
      className="relative z-10 border-t border-slate-200 dark:border-slate-800/80 bg-white/60 dark:bg-[#080D1B]/70 py-16 md:py-24"
    >
      <div className="mx-auto max-w-[1280px] px-6 space-y-10">
        {/* Heading */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-3xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Client Delivery &amp; Results Download Centre
            </p>
            <h2
              className="font-display text-3xl md:text-4xl font-bold tracking-tight text-slate-900 dark:text-white uppercase"
              style={{ textWrap: 'balance' }}
            >
              MY COMPLETED PROJECTS / RECEIVE YOUR RESULTS
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Preview completed work, inspect delivery instructions, request revisions, and download finished videos, graphics, audio files, documents, and websites securely from your private client account.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenWorkspaceResults}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
            >
              <FolderCheck className="h-4 w-4" />
              <span>{currentUser ? 'Open Full Delivery Centre' : 'Sign In to Receive Results'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenTracker}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-blue-500 transition-colors whitespace-nowrap"
            >
              <Radar className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>Track Project</span>
            </button>
          </div>
        </div>

        {/* Supported Deliverable Types Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {DELIVERABLE_FORMATS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4 space-y-2"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                  <Icon className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span>{item.label}</span>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.detail}
                </p>
              </div>
            );
          })}
        </div>

        {actionError && (
          <p
            role="alert"
            className="rounded-lg border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs text-red-700 dark:text-red-300"
          >
            {actionError}
          </p>
        )}

        {/* Dynamic Signed-In Results or Private Access Gate */}
        {currentUser ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  Signed in as {currentUser.name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Showing your private deliverables &amp; active delivery milestones ({deliverableProjects.length} ready / {projects.length} total)
                </p>
              </div>
              <button
                type="button"
                onClick={loadProjects}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-500"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh Results</span>
              </button>
            </div>

            {loading ? (
              <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                Loading your deliverables...
              </p>
            ) : deliverableProjects.length === 0 ? (
              <div className="py-6 text-center space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  No completed deliverables have been uploaded to your account yet. Once TEQUNORA MEDIA completes your project, finished files appear right here.
                </p>
                <button
                  type="button"
                  onClick={onJumpToInquiry}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <span>Submit a Service Request</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {deliverableProjects.map((proj) => (
                  <div
                    key={proj.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060913] p-5 flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                        <span className="font-semibold text-blue-600 dark:text-blue-400">
                          {proj.referenceCode}
                        </span>
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                          {proj.status}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        {proj.projectTitle}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {proj.serviceRequested}
                        {(proj.deliveredAt || proj.completedAt) &&
                          ` · Completed ${new Date(proj.deliveredAt || proj.completedAt!).toLocaleDateString()}`}
                      </p>
                    </div>

                    {proj.deliverables.length > 0 ? (
                      <div className="space-y-2.5">
                        {proj.deliverables.map((del) => {
                          const Icon = getDeliverableIcon(del.deliverableType);
                          const safeLink = safeHttpUrl(del.externalUrl);
                          const canInlinePreview =
                            del.fileId &&
                            (del.deliverableType === 'video' ||
                              del.deliverableType === 'audio' ||
                              del.deliverableType === 'image' ||
                              del.fileMeta?.mimeType === 'application/pdf');
                          return (
                            <div
                              key={del.id}
                              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-3.5 space-y-2"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-start gap-2 min-w-0">
                                  <Icon className="h-4 w-4 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                      {del.title} ({del.versionLabel})
                                    </p>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                      {del.deliveryInstructions}
                                    </p>
                                  </div>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                {canInlinePreview && (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenPreview(del)}
                                    className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 dark:text-slate-100 hover:border-blue-500"
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                    <span>Preview</span>
                                  </button>
                                )}
                                {del.fileId && (
                                  <button
                                    type="button"
                                    disabled={downloadingId === del.fileId}
                                    onClick={() =>
                                      handleDownload(
                                        del.fileId!,
                                        del.fileMeta?.originalName || `${del.title}.bin`
                                      )
                                    }
                                    className="inline-flex min-h-[34px] items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                                  >
                                    <Download className="h-3.5 w-3.5" />
                                    <span>
                                      {downloadingId === del.fileId
                                        ? 'Downloading...'
                                        : 'Download Results'}
                                    </span>
                                  </button>
                                )}
                                {safeLink && (
                                  <a
                                    href={safeLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-blue-300 dark:border-blue-800 px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300 hover:border-blue-500"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                    <span>Open Live Project</span>
                                  </a>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Project marked {proj.status}. Open the full Delivery Centre for milestone notes or revision requests.
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-800 pt-3">
                      <button
                        type="button"
                        onClick={onOpenWorkspaceResults}
                        className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        Manage / Request Revision
                      </button>
                      {(proj.status === 'Completed' || proj.status === 'Delivered') && (
                        <button
                          type="button"
                          onClick={onJumpToReviews}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline"
                        >
                          <Star className="h-3.5 w-3.5" />
                          <span>Rate This Service</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 md:p-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <Lock className="h-4 w-4 shrink-0" />
                <span>Private Client-Scoped Deliverable Access</span>
              </div>
              <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Sign In to Access Your Completed Work &amp; Download Results
              </h3>
              <p className="text-xs md:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                For security and client confidentiality, finished deliverables are accessible exclusively to the authenticated client account that requested the project. Sign in or create a free account to preview and download your results across all 8 project stages: {PROJECT_STATUSES.join(' → ')}.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onOpenWorkspaceResults}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
              >
                <span>Open My Completed Projects</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onJumpToInquiry}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-blue-500 whitespace-nowrap"
              >
                <span>Start a Project</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Deliverable Preview Modal */}
      {previewTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${previewTarget.title}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] shadow-2xl">
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {previewTarget.title}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {previewTarget.versionLabel} · {previewTarget.fileMeta?.originalName}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {previewTarget.fileId && (
                  <button
                    type="button"
                    onClick={() =>
                      handleDownload(
                        previewTarget.fileId!,
                        previewTarget.fileMeta?.originalName || `${previewTarget.title}.bin`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={closePreview}
                  aria-label="Close preview"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="bg-slate-950 p-4 flex items-center justify-center min-h-[260px] max-h-[75vh] overflow-auto">
              {previewLoading || !previewBlobUrl ? (
                <p className="text-xs text-slate-300">Loading authorized preview...</p>
              ) : previewTarget.deliverableType === 'video' ? (
                <video src={previewBlobUrl} controls className="max-h-[65vh] w-full rounded-lg" />
              ) : previewTarget.deliverableType === 'audio' ? (
                <audio src={previewBlobUrl} controls className="w-full max-w-md my-10" />
              ) : previewTarget.deliverableType === 'image' ? (
                <img
                  src={previewBlobUrl}
                  alt={previewTarget.title}
                  className="max-h-[65vh] w-auto rounded-lg object-contain"
                />
              ) : (
                <iframe
                  title={previewTarget.title}
                  src={previewBlobUrl}
                  className="h-[65vh] w-full rounded-lg bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
