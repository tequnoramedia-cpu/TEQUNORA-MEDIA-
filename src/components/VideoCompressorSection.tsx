import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Film,
  Loader2,
  Mail,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from 'react';
import type { EmailComposerPrefill } from './EmailComposerModal';

const MIB_BYTES = 1048576;

export interface CompressionAttempt {
  attempt: number;
  safetyFactor: number;
  targetWidth: number;
  targetHeight: number;
  targetFps: number;
  videoBitrateKbps: number;
  audioBitrateKbps: number;
  measuredBytes: number;
  measuredMiB: number;
  passedSizeCheck: boolean;
  passedIntegrityCheck: boolean;
  durationMs: number;
  note: string;
}

export interface CompressionJob {
  id: string;
  originalName: string;
  sourceType: 'upload' | 'sample';
  originalSizeBytes: number;
  originalSizeMiB: number;
  originalProbe: {
    durationSec: number;
    width: number;
    height: number;
    fps: number;
    hasAudio: boolean;
    videoCodec: string | null;
    audioCodec: string | null;
    totalBitrateKbps: number;
  };
  targetMiB: number;
  maxAllowedBytes: number;
  maxRetries: number;
  resolutionCap: number | null;
  fpsCap: number | null;
  audioBitrateCapKbps: number | null;
  status:
    | 'ready'
    | 'queued'
    | 'processing'
    | 'verifying'
    | 'completed'
    | 'require_adjustment'
    | 'failed'
    | 'cancelled';
  stageLabel: string;
  progressPercent: number;
  currentAttempt: number;
  actualSizeBytes?: number;
  actualSizeMiB?: number;
  reductionPercent?: number;
  outputProbe?: {
    durationSec: number;
    width: number;
    height: number;
    fps: number;
    hasAudio: boolean;
  };
  integrityVerified: boolean;
  validationResult: 'PENDING' | 'PASSED' | 'FAILED';
  validationMessage: string;
  downloadReady: boolean;
  processingDurationMs?: number;
  attempts: CompressionAttempt[];
  suggestedAdjustment?: {
    resolutionCap: number;
    fpsCap: number;
    audioBitrateKbps: number;
    recommendedMaxMiB: number;
    reason: string;
  };
  error?: string;
  createdAt: string;
  updatedAt: string;
}

interface SampleVideoMeta {
  filename: string;
  label: string;
  sizeBytes: number;
  sizeMiB: number;
}

interface VideoCompressorSectionProps {
  onOpenEmailComposer: (prefill: EmailComposerPrefill) => void;
}

const SIZE_PRESETS = [5, 10, 15, 20] as const;

export function VideoCompressorSection({
  onOpenEmailComposer,
}: VideoCompressorSectionProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [samples, setSamples] = useState<SampleVideoMeta[]>([]);
  const [selectedSample, setSelectedSample] = useState('');
  const [queuedFiles, setQueuedFiles] = useState<File[]>([]);
  const [dragOver, setDragOver] = useState(false);

  const [sizeMode, setSizeMode] = useState<'preset' | 'custom'>('preset');
  const [presetMiB, setPresetMiB] = useState<number>(20);
  const [customMiBInput, setCustomMiBInput] = useState<string>('20');

  const [resolutionCap, setResolutionCap] = useState<string>('');
  const [fpsCap, setFpsCap] = useState<string>('');
  const [audioBitrateCapKbps, setAudioBitrateCapKbps] = useState<string>('');
  const [maxRetries, setMaxRetries] = useState<number>(4);

  const [jobs, setJobs] = useState<CompressionJob[]>([]);
  const [expandedLogs, setExpandedLogs] = useState<Record<string, boolean>>({});
  const [pendingConfirmKey, setPendingConfirmKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);

  const effectiveTargetMiB = useMemo(() => {
    if (sizeMode === 'preset') return presetMiB;
    const parsed = Number(customMiBInput);
    if (!Number.isFinite(parsed) || parsed <= 0) return 0;
    return parsed;
  }, [sizeMode, presetMiB, customMiBInput]);

  const maxAllowedBytes = useMemo(
    () => Math.floor(effectiveTargetMiB * MIB_BYTES),
    [effectiveTargetMiB]
  );

  const fetchSamples = useCallback(async () => {
    try {
      const res = await fetch('/api/compress/samples');
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data.samples) ? (data.samples as SampleVideoMeta[]) : [];
        setSamples(list);
        if (list.length > 0) {
          setSelectedSample((prev) => prev || list[0].filename);
        }
      }
    } catch {
      // Ignore transient load error
    }
  }, []);

  const fetchJobs = useCallback(async () => {
    try {
      const res = await fetch('/api/compress/jobs');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.jobs)) {
          setJobs(data.jobs);
        }
      }
    } catch {
      // Ignore transient poll error
    }
  }, []);

  useEffect(() => {
    fetchSamples();
    fetchJobs();
  }, [fetchSamples, fetchJobs]);

  const hasActiveJobs = useMemo(
    () =>
      jobs.some(
        (j) => j.status === 'processing' || j.status === 'verifying' || j.status === 'queued'
      ),
    [jobs]
  );

  useEffect(() => {
    if (!hasActiveJobs) return;
    const timer = window.setInterval(() => {
      fetchJobs();
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasActiveJobs, fetchJobs]);

  const handleSelectFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const incoming = Array.from(fileList);
    setQueuedFiles((prev) => [...prev, ...incoming].slice(0, 6));
    setStatusBanner(null);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    handleSelectFiles(e.dataTransfer.files);
  };

  const handleStartSelectedCompression = async () => {
    if (effectiveTargetMiB < 0.1 || effectiveTargetMiB > 500) {
      setStatusBanner({
        type: 'error',
        text: 'Invalid input: target maximum size must be between 0.1 MiB and 500 MiB.',
      });
      return;
    }

    if (queuedFiles.length === 0) {
      setStatusBanner({
        type: 'error',
        text: 'Select one or more video files above (or click "Compress Sample Video" to test a platform showcase reel).',
      });
      return;
    }

    setSubmitting(true);
    setStatusBanner({
      type: 'info',
      text: `Action started: uploading ${queuedFiles.length} video(s) and enforcing <= ${effectiveTargetMiB} MiB (${maxAllowedBytes.toLocaleString()} bytes)...`,
    });

    try {
      let startedCount = 0;
      const errors: string[] = [];

      for (const file of queuedFiles) {
        const fd = new FormData();
        fd.append('video', file);
        fd.append('targetMiB', String(effectiveTargetMiB));
        fd.append('maxRetries', String(maxRetries));
        if (resolutionCap) fd.append('resolutionCap', resolutionCap);
        if (fpsCap) fd.append('fpsCap', fpsCap);
        if (audioBitrateCapKbps) fd.append('audioBitrateCapKbps', audioBitrateCapKbps);
        fd.append('autoStart', 'true');

        const res = await fetch('/api/compress/upload', {
          method: 'POST',
          headers: { 'X-Requested-With': 'TEQUNORA-Web' },
          body: fd,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          errors.push(`${file.name}: ${data.error || 'Upload rejected'}`);
        } else {
          startedCount += 1;
        }
      }

      setQueuedFiles([]);
      await fetchJobs();

      if (errors.length > 0 && startedCount === 0) {
        setStatusBanner({ type: 'error', text: errors.join(' · ') });
      } else if (errors.length > 0) {
        setStatusBanner({
          type: 'info',
          text: `Processing ${startedCount} video(s). Skipped: ${errors.join(' · ')}`,
        });
      } else {
        setStatusBanner({
          type: 'success',
          text: `Processing ${startedCount} video(s) with iterative FFmpeg verification <= ${maxAllowedBytes.toLocaleString()} bytes.`,
        });
      }
    } catch {
      setStatusBanner({
        type: 'error',
        text: 'Network error uploading video for compression.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompressSample = async () => {
    if (!selectedSample) return;
    if (effectiveTargetMiB < 0.1 || effectiveTargetMiB > 500) {
      setStatusBanner({
        type: 'error',
        text: 'Invalid input: target maximum size must be between 0.1 MiB and 500 MiB.',
      });
      return;
    }

    setSubmitting(true);
    setStatusBanner({
      type: 'info',
      text: `Action started: queuing sample "${selectedSample}" targeting <= ${effectiveTargetMiB} MiB (${maxAllowedBytes.toLocaleString()} bytes)...`,
    });

    try {
      const res = await fetch('/api/compress/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'TEQUNORA-Web',
        },
        body: JSON.stringify({
          sampleFilename: selectedSample,
          targetMiB: effectiveTargetMiB,
          maxRetries,
          resolutionCap: resolutionCap ? Number(resolutionCap) : null,
          fpsCap: fpsCap ? Number(fpsCap) : null,
          audioBitrateCapKbps: audioBitrateCapKbps ? Number(audioBitrateCapKbps) : null,
          autoStart: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusBanner({ type: 'error', text: data.error || 'Could not queue sample video.' });
      } else {
        await fetchJobs();
        setStatusBanner({
          type: 'success',
          text: `Processing sample "${selectedSample}" — live FFmpeg pass tracking active below.`,
        });
      }
    } catch {
      setStatusBanner({ type: 'error', text: 'Network error starting sample compression.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetryWithOverrides = async (
    jobId: string,
    overrides?: {
      targetMiB?: number;
      resolutionCap?: number | null;
      fpsCap?: number | null;
      audioBitrateCapKbps?: number | null;
    }
  ) => {
    setStatusBanner({ type: 'info', text: 'Re-running FFmpeg iterative passes...' });
    const res = await fetch(`/api/compress/jobs/${jobId}/start`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'TEQUNORA-Web',
      },
      body: JSON.stringify({
        maxRetries,
        ...overrides,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setStatusBanner({ type: 'error', text: data.error || 'Retry failed to start.' });
    } else {
      await fetchJobs();
    }
  };

  const handleCancelJob = async (jobId: string) => {
    setPendingConfirmKey(null);
    const res = await fetch(`/api/compress/jobs/${jobId}/cancel`, {
      method: 'POST',
      headers: { 'X-Requested-With': 'TEQUNORA-Web' },
    });
    if (res.ok) {
      setStatusBanner({ type: 'info', text: 'Job cancelled and temporary outputs cleaned.' });
      await fetchJobs();
    }
  };

  const handleDeleteJob = async (jobId: string) => {
    setPendingConfirmKey(null);
    const res = await fetch(`/api/compress/jobs/${jobId}`, {
      method: 'DELETE',
      headers: { 'X-Requested-With': 'TEQUNORA-Web' },
    });
    if (res.ok) {
      await fetchJobs();
    }
  };

  const handleClearHistory = async () => {
    setPendingConfirmKey(null);
    const res = await fetch('/api/compress/jobs/clear', {
      method: 'POST',
      headers: { 'X-Requested-With': 'TEQUNORA-Web' },
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      setStatusBanner({
        type: 'info',
        text: `Cleared ${data.removed ?? 0} completed/finished job(s) from history.`,
      });
      await fetchJobs();
    }
  };

  const handleResetSettings = () => {
    setSizeMode('preset');
    setPresetMiB(20);
    setCustomMiBInput('20');
    setResolutionCap('');
    setFpsCap('');
    setAudioBitrateCapKbps('');
    setMaxRetries(4);
    setQueuedFiles([]);
    setStatusBanner({
      type: 'info',
      text: 'Compression controls reset to strict 20 MiB (20,971,520 bytes) default.',
    });
  };

  return (
    <section
      id="video-compressor"
      className="relative z-10 border-t border-slate-200 dark:border-slate-800/80 bg-white/55 dark:bg-[#070B16]/85 py-16 md:py-24"
    >
      <div className="mx-auto max-w-[1280px] px-6 space-y-10">
        {/* Heading */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-3xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              TEQUNORA Media Engineering Tool · Strict Binary MiB Verification
            </p>
            <h2
              className="font-display text-3xl md:text-4xl font-bold tracking-tight text-slate-900 dark:text-white"
              style={{ textWrap: 'balance' }}
            >
              Video Compressor Studio — Strict 20 MiB Output Enforcement
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Compress high-bitrate videos to guaranteed binary MiB ceilings (20 MiB = 20,971,520 bytes). Every encode is measured in exact bytes after FFmpeg completes, automatically retried with tighter bitrate/resolution/FPS if it exceeds the limit, verified via FFprobe stream integrity checks, and released for download or direct email attachment only after passing every check.
            </p>
          </div>

          <div className="rounded-xl border border-blue-200 dark:border-blue-900/70 bg-blue-50/70 dark:bg-blue-950/30 px-4 py-3 text-xs space-y-0.5 shrink-0">
            <p className="font-semibold text-blue-800 dark:text-blue-300 flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Strict Non-Negotiable Limit</span>
            </p>
            <p className="font-mono text-[11px] text-slate-700 dark:text-slate-300 tabular-nums">
              1 MiB = 1,048,576 B · 20 MiB = 20,971,520 B
            </p>
          </div>
        </div>

        {/* Compressor Workspace Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: File Input & Controls */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-5">
            {/* Drag & Drop / File Picker */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
                dragOver
                  ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/30'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-[#060913]'
              }`}
            >
              <UploadCloud className="mx-auto h-8 w-8 text-blue-600 dark:text-blue-400" />
              <p className="mt-2 text-xs font-semibold text-slate-900 dark:text-white">
                Drag &amp; drop videos here or select files
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Supports MP4, MOV, WEBM, MKV, AVI (up to 250 MB per file · batch queue up to 6)
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="video/mp4,video/quicktime,video/webm,video/x-matroska,video/x-msvideo,.mp4,.mov,.webm,.mkv,.avi,.m4v"
                multiple
                onChange={(e) => {
                  handleSelectFiles(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-blue-500 transition-colors"
              >
                <Film className="h-3.5 w-3.5" />
                <span>Select Video File(s)</span>
              </button>
            </div>

            {queuedFiles.length > 0 && (
              <div className="space-y-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060913] p-3">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                  <span>Ready to Compress ({queuedFiles.length})</span>
                  <button
                    type="button"
                    onClick={() => setQueuedFiles([])}
                    className="text-red-600 dark:text-red-400 hover:underline"
                  >
                    Clear Selection
                  </button>
                </div>
                <ul className="space-y-1">
                  {queuedFiles.map((f, idx) => (
                    <li
                      key={`${f.name}-${idx}`}
                      className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300"
                    >
                      <span className="truncate">{f.name}</span>
                      <span className="font-mono shrink-0 tabular-nums">
                        {(f.size / MIB_BYTES).toFixed(2)} MiB
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Target Output Size Selection */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-900 dark:text-white">
                  Maximum Output Size (Strict Binary MiB)
                </label>
                <span className="font-mono text-[11px] font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                  {maxAllowedBytes > 0
                    ? `<= ${maxAllowedBytes.toLocaleString()} bytes`
                    : 'Invalid limit'}
                </span>
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {SIZE_PRESETS.map((mib) => {
                  const active = sizeMode === 'preset' && presetMiB === mib;
                  return (
                    <button
                      key={mib}
                      type="button"
                      onClick={() => {
                        setSizeMode('preset');
                        setPresetMiB(mib);
                      }}
                      className={`rounded-lg py-2 text-xs font-mono font-semibold transition-colors ${
                        active
                          ? 'bg-blue-600 text-white'
                          : 'border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] text-slate-700 dark:text-slate-200 hover:border-blue-500'
                      }`}
                    >
                      {mib} MiB
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setSizeMode('custom')}
                  className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                    sizeMode === 'custom'
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] text-slate-700 dark:text-slate-200 hover:border-blue-500'
                  }`}
                >
                  Custom
                </button>
              </div>

              {sizeMode === 'custom' && (
                <div>
                  <label
                    htmlFor="custom-mib-input"
                    className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1"
                  >
                    Enter Custom Max Size in MiB (0.1 – 500 MiB)
                  </label>
                  <input
                    id="custom-mib-input"
                    type="number"
                    min="0.1"
                    max="500"
                    step="0.5"
                    value={customMiBInput}
                    onChange={(e) => setCustomMiBInput(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* Optional Engineering Overrides */}
            <div className="space-y-2.5 border-t border-slate-200 dark:border-slate-800 pt-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <SlidersHorizontal className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                <span>Optional Encoding Constraints &amp; Auto-Retry Limit</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div>
                  <label htmlFor="cmp-res-cap" className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                    Resolution Cap
                  </label>
                  <select
                    id="cmp-res-cap"
                    value={resolutionCap}
                    onChange={(e) => setResolutionCap(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-2.5 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="">Auto (Adaptive)</option>
                    <option value="1080">1080p max</option>
                    <option value="720">720p max</option>
                    <option value="540">540p max</option>
                    <option value="480">480p max</option>
                    <option value="360">360p max</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="cmp-fps-cap" className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                    Frame Rate Limit
                  </label>
                  <select
                    id="cmp-fps-cap"
                    value={fpsCap}
                    onChange={(e) => setFpsCap(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-2.5 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="">Auto (Adaptive)</option>
                    <option value="30">30 fps</option>
                    <option value="24">24 fps</option>
                    <option value="20">20 fps</option>
                    <option value="15">15 fps</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="cmp-audio-cap" className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                    Audio Bitrate
                  </label>
                  <select
                    id="cmp-audio-cap"
                    value={audioBitrateCapKbps}
                    onChange={(e) => setAudioBitrateCapKbps(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-2.5 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="">Auto (Balanced)</option>
                    <option value="128">128 kbps</option>
                    <option value="96">96 kbps</option>
                    <option value="64">64 kbps</option>
                    <option value="48">48 kbps</option>
                    <option value="32">32 kbps</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="cmp-retries" className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                    Max Auto-Retries
                  </label>
                  <select
                    id="cmp-retries"
                    value={maxRetries}
                    onChange={(e) => setMaxRetries(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-2.5 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n} pass(es)
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={submitting || queuedFiles.length === 0}
                onClick={handleStartSelectedCompression}
                className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShieldCheck className="h-4 w-4" />
                )}
                <span>Compress Uploaded Video(s)</span>
              </button>

              <button
                type="button"
                onClick={handleResetSettings}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            </div>

            {/* Instant Platform Sample Tester */}
            {samples.length > 0 && (
              <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-4">
                <label
                  htmlFor="cmp-sample-select"
                  className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300"
                >
                  Or Test Immediately with a Platform Showcase Video:
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    id="cmp-sample-select"
                    value={selectedSample}
                    onChange={(e) => setSelectedSample(e.target.value)}
                    className="flex-1 min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    {samples.map((s) => (
                      <option key={s.filename} value={s.filename}>
                        {s.label} ({s.sizeMiB.toFixed(2)} MiB)
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={submitting || !selectedSample}
                    onClick={handleCompressSample}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/40 px-3.5 py-2 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:border-blue-500 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <span>Compress Sample</span>
                  </button>
                </div>
              </div>
            )}

            {statusBanner && (
              <div
                role="status"
                className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                  statusBanner.type === 'error'
                    ? 'border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                    : statusBanner.type === 'success'
                      ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                      : 'border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/35 text-blue-800 dark:text-blue-200'
                }`}
              >
                {statusBanner.text}
              </div>
            )}
          </div>

          {/* Right: Live Verification Queue & Job History */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] px-5 py-3.5">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Compression Queue &amp; Verified History ({jobs.length})
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Downloads unlock strictly when measured output bytes &lt;= selected limit AND integrity verification passes.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={fetchJobs}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-500"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Refresh</span>
                </button>

                {jobs.length > 0 &&
                  (pendingConfirmKey === 'clear-all' ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleClearHistory}
                        className="rounded-lg bg-red-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-red-700"
                      >
                        Confirm Clear
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingConfirmKey(null)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 px-2 py-1.5 text-[11px] text-slate-600 dark:text-slate-300"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPendingConfirmKey('clear-all')}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-red-400 hover:text-red-600 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Clear Finished</span>
                    </button>
                  ))}
              </div>
            </div>

            {jobs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-10 text-center space-y-2">
                <Film className="mx-auto h-9 w-9 text-slate-400" />
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  No Compression Jobs Queued Yet
                </p>
                <p className="mx-auto max-w-md text-xs text-slate-500 dark:text-slate-400">
                  Upload a video or select a showcase reel on the left to inspect exact byte-size measurement, iterative retry correction, and FFprobe integrity verification.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {jobs.map((job) => {
                  const isRunning =
                    job.status === 'processing' ||
                    job.status === 'verifying' ||
                    job.status === 'queued';
                  const isPassed = job.status === 'completed' && job.validationResult === 'PASSED';
                  const logsExpanded = Boolean(expandedLogs[job.id]);

                  return (
                    <article
                      key={job.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 space-y-4"
                    >
                      {/* Top Title & Status */}
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                              {job.id}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                              Duration: {job.originalProbe.durationSec.toFixed(1)}s
                            </span>
                          </div>
                          <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                            {job.originalName}
                          </h4>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {job.stageLabel}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold uppercase ${
                              isPassed
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : isRunning
                                  ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                                  : job.status === 'cancelled'
                                    ? 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
                                    : 'bg-red-500/15 text-red-700 dark:text-red-300'
                            }`}
                          >
                            {isPassed ? (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            ) : isRunning ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <AlertTriangle className="h-3.5 w-3.5" />
                            )}
                            <span>
                              {isPassed
                                ? 'Validation PASSED'
                                : job.status === 'require_adjustment'
                                  ? 'Require Adjustment'
                                  : job.status}
                            </span>
                          </span>
                        </div>
                      </div>

                      {/* Progress Bar during execution */}
                      {isRunning && (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                            <span>
                              Attempt {job.currentAttempt} / {job.maxRetries}
                            </span>
                            <span>{job.progressPercent}%</span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div
                              className="h-full bg-blue-600 transition-all duration-300"
                              style={{ width: `${job.progressPercent}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {/* 8 Required Precision Telemetry Metrics */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060913] p-2.5">
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            Original Size
                          </p>
                          <p className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                            {job.originalSizeMiB.toFixed(2)} MiB
                          </p>
                          <p className="font-mono text-[10px] text-slate-500 tabular-nums">
                            {job.originalSizeBytes.toLocaleString()} B
                          </p>
                        </div>

                        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060913] p-2.5">
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            Max Output Ceiling
                          </p>
                          <p className="font-mono font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                            {job.targetMiB.toFixed(2)} MiB
                          </p>
                          <p className="font-mono text-[10px] text-slate-500 tabular-nums">
                            {job.maxAllowedBytes.toLocaleString()} B
                          </p>
                        </div>

                        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060913] p-2.5">
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            Actual Final Output
                          </p>
                          <p className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                            {job.actualSizeMiB !== undefined
                              ? `${job.actualSizeMiB.toFixed(2)} MiB`
                              : 'Measuring...'}
                          </p>
                          <p className="font-mono text-[10px] text-slate-500 tabular-nums">
                            {job.actualSizeBytes !== undefined
                              ? `${job.actualSizeBytes.toLocaleString()} B`
                              : '—'}
                          </p>
                        </div>

                        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060913] p-2.5">
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            Reduction · Time
                          </p>
                          <p className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                            {job.reductionPercent !== undefined
                              ? `${job.reductionPercent > 0 ? '-' : ''}${job.reductionPercent.toFixed(1)}%`
                              : '—'}
                          </p>
                          <p className="font-mono text-[10px] text-slate-500 tabular-nums">
                            {job.processingDurationMs !== undefined
                              ? `${(job.processingDurationMs / 1000).toFixed(1)}s`
                              : 'Running'}
                          </p>
                        </div>
                      </div>

                      {/* Resolution Before -> After + Validation Result */}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-slate-800 pt-3">
                        <span className="font-mono tabular-nums">
                          Resolution: {job.originalProbe.width}x{job.originalProbe.height} (
                          {job.originalProbe.fps}fps)
                          {job.outputProbe
                            ? ` -> ${job.outputProbe.width}x${job.outputProbe.height} (${job.outputProbe.fps}fps)`
                            : ''}
                        </span>
                        <span className="font-mono font-semibold">
                          Integrity: {job.integrityVerified ? 'FFprobe Verified' : job.validationResult}
                        </span>
                      </div>

                      {/* Validation Banner */}
                      <div
                        className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                          isPassed
                            ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
                            : isRunning
                              ? 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060913] text-slate-700 dark:text-slate-300'
                              : 'border-red-300 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 text-red-700 dark:text-red-300'
                        }`}
                      >
                        {job.validationMessage}
                      </div>

                      {/* Require Adjustment Suggested Action */}
                      {job.status === 'require_adjustment' && job.suggestedAdjustment && (
                        <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/25 p-3.5 text-xs space-y-2">
                          <p className="font-semibold text-amber-900 dark:text-amber-200">
                            Recommended Adjustment
                          </p>
                          <p className="text-amber-800 dark:text-amber-300">
                            {job.suggestedAdjustment.reason}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                handleRetryWithOverrides(job.id, {
                                  resolutionCap: job.suggestedAdjustment!.resolutionCap,
                                  fpsCap: job.suggestedAdjustment!.fpsCap,
                                  audioBitrateCapKbps:
                                    job.suggestedAdjustment!.audioBitrateKbps,
                                })
                              }
                              className="rounded-lg bg-amber-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-amber-700"
                            >
                              Apply {job.suggestedAdjustment.resolutionCap}p /{' '}
                              {job.suggestedAdjustment.fpsCap}fps &amp; Retry
                            </button>

                            {job.suggestedAdjustment.recommendedMaxMiB > job.targetMiB && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleRetryWithOverrides(job.id, {
                                    targetMiB: job.suggestedAdjustment!.recommendedMaxMiB,
                                  })
                                }
                                className="rounded-lg border border-amber-400 dark:border-amber-700 px-3 py-1.5 text-[11px] font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-950/50"
                              >
                                Retry with {job.suggestedAdjustment.recommendedMaxMiB} MiB Limit
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Action Row */}
                      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {job.downloadReady && job.integrityVerified ? (
                            <a
                              href={`/api/compress/jobs/${job.id}/download`}
                              download
                              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>
                                Download ({job.actualSizeMiB?.toFixed(2)} MiB)
                              </span>
                            </a>
                          ) : (
                            <button
                              type="button"
                              disabled
                              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 px-3.5 py-1.5 text-xs font-semibold text-slate-400 cursor-not-allowed"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>Download Locked</span>
                            </button>
                          )}

                          {job.downloadReady &&
                            job.integrityVerified &&
                            (job.actualSizeBytes ?? 0) <= 20 * MIB_BYTES && (
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenEmailComposer({
                                    subject: `Compressed Video: ${job.originalName} (${job.actualSizeMiB?.toFixed(2)} MiB)`,
                                    message: `Hello TEQUNORA MEDIA Team,\n\nPlease find attached the compressed video "${job.originalName}" (${job.actualSizeMiB?.toFixed(2)} MiB / ${job.actualSizeBytes?.toLocaleString()} bytes), verified within the ${job.targetMiB} MiB limit.`,
                                    compressJobId: job.id,
                                    compressedAttachmentLabel: `${job.originalName} (${job.actualSizeMiB?.toFixed(2)} MiB verified MP4)`,
                                  })
                                }
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-blue-300 dark:border-blue-700 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:border-blue-500 transition-colors"
                              >
                                <Mail className="h-3.5 w-3.5" />
                                <span>Email Video</span>
                              </button>
                            )}

                          {job.attempts.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedLogs((prev) => ({
                                  ...prev,
                                  [job.id]: !prev[job.id],
                                }))
                              }
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-blue-500"
                            >
                              <span>Pass Log ({job.attempts.length})</span>
                              {logsExpanded ? (
                                <ChevronUp className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {isRunning ? (
                            pendingConfirmKey === `cancel-${job.id}` ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleCancelJob(job.id)}
                                  className="rounded-lg bg-red-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-red-700"
                                >
                                  Confirm Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingConfirmKey(null)}
                                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-2 py-1.5 text-[11px] text-slate-600 dark:text-slate-300"
                                >
                                  Keep
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setPendingConfirmKey(`cancel-${job.id}`)}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-300 dark:border-red-900 px-2.5 py-1.5 text-[11px] font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                <span>Cancel Job</span>
                              </button>
                            )
                          ) : pendingConfirmKey === `del-${job.id}` ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleDeleteJob(job.id)}
                                className="rounded-lg bg-red-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-red-700"
                              >
                                Confirm Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingConfirmKey(null)}
                                className="rounded-lg border border-slate-300 dark:border-slate-700 px-2 py-1.5 text-[11px] text-slate-600 dark:text-slate-300"
                              >
                                Keep
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPendingConfirmKey(`del-${job.id}`)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:border-red-400 hover:text-red-600 dark:hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Expandable Attempt Breakdown */}
                      {logsExpanded && job.attempts.length > 0 && (
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060913] p-3 space-y-2 text-[11px]">
                          {job.attempts.map((att) => (
                            <div
                              key={att.attempt}
                              className="border-b last:border-b-0 border-slate-200 dark:border-slate-800 pb-2 last:pb-0 space-y-0.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                                <span className="font-semibold text-slate-900 dark:text-white">
                                  Pass #{att.attempt} · {att.targetWidth}x{att.targetHeight} @{' '}
                                  {att.targetFps}fps · v:{att.videoBitrateKbps}k a:
                                  {att.audioBitrateKbps}k
                                </span>
                                <span
                                  className={
                                    att.passedSizeCheck && att.passedIntegrityCheck
                                      ? 'font-bold text-emerald-600 dark:text-emerald-400'
                                      : 'font-bold text-red-600 dark:text-red-400'
                                  }
                                >
                                  {att.measuredBytes.toLocaleString()} B ({att.measuredMiB} MiB)
                                </span>
                              </div>
                              <p className="text-slate-600 dark:text-slate-400">{att.note}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
