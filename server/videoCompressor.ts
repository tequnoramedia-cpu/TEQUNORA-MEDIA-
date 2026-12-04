import { execFile, spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export const MIB_BYTES = 1048576; // 1 MiB = 1024 * 1024 = 1,048,576 bytes
export const DEFAULT_MAX_MIB = 20;
export const DEFAULT_MAX_BYTES = DEFAULT_MAX_MIB * MIB_BYTES; // 20,971,520 bytes
export const MAX_UPLOAD_VIDEO_BYTES = 250 * 1024 * 1024; // 250 MB upload cap

export interface VideoProbeInfo {
  durationSec: number;
  width: number;
  height: number;
  fps: number;
  hasAudio: boolean;
  audioCodec: string | null;
  videoCodec: string | null;
  audioBitrateKbps: number;
  totalBitrateKbps: number;
  sizeBytes: number;
}

export interface CompressionAttemptRecord {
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

export interface SuggestedAdjustment {
  resolutionCap: number;
  fpsCap: number;
  audioBitrateKbps: number;
  recommendedMaxMiB: number;
  reason: string;
}

export type CompressionJobStatus =
  | 'ready'
  | 'queued'
  | 'processing'
  | 'verifying'
  | 'completed'
  | 'require_adjustment'
  | 'failed'
  | 'cancelled';

export interface CompressionJobRecord {
  id: string;
  originalName: string;
  sourceType: 'upload' | 'sample';
  inputStoredName: string;
  outputStoredName?: string;
  originalSizeBytes: number;
  originalSizeMiB: number;
  originalProbe: VideoProbeInfo;
  targetMiB: number;
  maxAllowedBytes: number;
  maxRetries: number;
  resolutionCap: number | null;
  fpsCap: number | null;
  audioBitrateCapKbps: number | null;
  status: CompressionJobStatus;
  stageLabel: string;
  progressPercent: number;
  currentAttempt: number;
  actualSizeBytes?: number;
  actualSizeMiB?: number;
  reductionPercent?: number;
  outputProbe?: VideoProbeInfo;
  integrityVerified: boolean;
  validationResult: 'PENDING' | 'PASSED' | 'FAILED';
  validationMessage: string;
  downloadReady: boolean;
  processingDurationMs?: number;
  attempts: CompressionAttemptRecord[];
  suggestedAdjustment?: SuggestedAdjustment;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

const SUPPORTED_VIDEO_EXTS = new Set(['.mp4', '.mov', '.webm', '.mkv', '.avi', '.m4v']);

function bytesToMiB(bytes: number): number {
  return Number((bytes / MIB_BYTES).toFixed(4));
}

function makeEven(n: number): number {
  const rounded = Math.max(2, Math.round(n));
  return rounded % 2 === 0 ? rounded : rounded - 1;
}

function parseFrameRate(raw: string | undefined): number {
  if (!raw || typeof raw !== 'string') return 30;
  if (raw.includes('/')) {
    const [numStr, denStr] = raw.split('/');
    const num = Number(numStr);
    const den = Number(denStr);
    if (Number.isFinite(num) && Number.isFinite(den) && den > 0) {
      const val = num / den;
      return val > 1 && val <= 120 ? Number(val.toFixed(2)) : 30;
    }
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 1 && parsed <= 120 ? Number(parsed.toFixed(2)) : 30;
}

function parseFfmpegTimeToSec(line: string): number | null {
  const m = line.match(/time=(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  const sec = Number(m[3]);
  return h * 3600 + min * 60 + sec;
}

export class VideoCompressorManager {
  readonly baseDir: string;
  readonly inputDir: string;
  readonly outputDir: string;
  readonly tempDir: string;
  readonly jobsFile: string;
  readonly publicSamplesDir: string;
  private jobs: CompressionJobRecord[] = [];
  private activeProcesses = new Map<string, ChildProcess>();
  private cancelledIds = new Set<string>();

  constructor(storageRoot: string, publicAssetsRoot: string) {
    this.baseDir = path.join(storageRoot, 'compressor');
    this.inputDir = path.join(this.baseDir, 'inputs');
    this.outputDir = path.join(this.baseDir, 'outputs');
    this.tempDir = path.join(this.baseDir, 'tmp');
    this.jobsFile = path.join(this.baseDir, 'jobs.json');
    this.publicSamplesDir = path.join(publicAssetsRoot, 'aistudio');

    for (const dir of [this.baseDir, this.inputDir, this.outputDir, this.tempDir]) {
      fs.mkdirSync(dir, { recursive: true });
    }
    this.loadJobs();
  }

  private resolveConfined(baseDir: string, filename: string): string | null {
    const clean = path.basename(filename);
    if (!clean || clean !== filename) return null;
    const resolved = path.resolve(baseDir, clean);
    const normalizedBase = path.resolve(baseDir);
    if (!resolved.startsWith(normalizedBase + path.sep)) return null;
    return resolved;
  }

  private loadJobs(): void {
    try {
      if (fs.existsSync(this.jobsFile)) {
        const parsed = JSON.parse(fs.readFileSync(this.jobsFile, 'utf8'));
        if (Array.isArray(parsed)) {
          this.jobs = parsed.map((j: CompressionJobRecord) => {
            if (j.status === 'processing' || j.status === 'queued' || j.status === 'verifying') {
              return {
                ...j,
                status: 'failed',
                stageLabel: 'Interrupted by server restart',
                validationResult: 'FAILED',
                validationMessage: 'Compression interrupted when the server restarted. Please retry.',
                downloadReady: false,
              };
            }
            return j;
          });
          this.saveJobs();
        }
      }
    } catch {
      this.jobs = [];
    }
  }

  private saveJobs(): void {
    const tmp = `${this.jobsFile}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.jobs.slice(0, 60), null, 2), 'utf8');
    fs.renameSync(tmp, this.jobsFile);
  }

  listAvailableSamples(): Array<{ filename: string; label: string; sizeBytes: number; sizeMiB: number }> {
    try {
      if (!fs.existsSync(this.publicSamplesDir)) return [];
      const files = fs
        .readdirSync(this.publicSamplesDir)
        .filter((name) => name.toLowerCase().endsWith('.mp4'));
      return files
        .map((filename) => {
          const full = this.resolveConfined(this.publicSamplesDir, filename);
          if (!full || !fs.existsSync(full)) return null;
          const stat = fs.statSync(full);
          const readable = filename
            .replace(/_[a-f0-9]{8}\.mp4$/i, '')
            .replace(/__+/g, ' ')
            .replace(/_/g, ' ')
            .trim();
          return {
            filename,
            label: readable || filename,
            sizeBytes: stat.size,
            sizeMiB: bytesToMiB(stat.size),
          };
        })
        .filter((x): x is { filename: string; label: string; sizeBytes: number; sizeMiB: number } => Boolean(x))
        .sort((a, b) => b.sizeBytes - a.sizeBytes);
    } catch {
      return [];
    }
  }

  async probeVideo(filePath: string): Promise<VideoProbeInfo> {
    if (!fs.existsSync(filePath)) {
      throw new Error('Video file not found on disk.');
    }
    const stat = fs.statSync(filePath);
    if (stat.size <= 0) {
      throw new Error('Video file is empty (0 bytes).');
    }

    const { stdout } = await execFileAsync(
      '/usr/bin/ffprobe',
      [
        '-v',
        'error',
        '-print_format',
        'json',
        '-show_format',
        '-show_streams',
        filePath,
      ],
      { shell: false, timeout: 20_000, maxBuffer: 4 * 1024 * 1024 }
    );

    const parsed = JSON.parse(stdout || '{}') as {
      format?: { duration?: string; bit_rate?: string };
      streams?: Array<{
        codec_type?: string;
        codec_name?: string;
        width?: number;
        height?: number;
        r_frame_rate?: string;
        avg_frame_rate?: string;
        bit_rate?: string;
        duration?: string;
      }>;
    };

    const streams = Array.isArray(parsed.streams) ? parsed.streams : [];
    const videoStream = streams.find((s) => s.codec_type === 'video');
    if (!videoStream || !videoStream.width || !videoStream.height) {
      throw new Error('No valid video stream detected inside this file.');
    }
    const audioStream = streams.find((s) => s.codec_type === 'audio');
    const durationSec = Number(
      parsed.format?.duration || videoStream.duration || 0
    );
    if (!Number.isFinite(durationSec) || durationSec <= 0) {
      throw new Error('Video duration could not be verified.');
    }

    const totalBitrateBps = Number(parsed.format?.bit_rate || 0) || Math.round((stat.size * 8) / durationSec);
    const audioBitrateBps = Number(audioStream?.bit_rate || (audioStream ? 128_000 : 0));

    return {
      durationSec: Number(durationSec.toFixed(3)),
      width: Number(videoStream.width),
      height: Number(videoStream.height),
      fps: parseFrameRate(videoStream.avg_frame_rate || videoStream.r_frame_rate),
      hasAudio: Boolean(audioStream),
      audioCodec: audioStream?.codec_name || null,
      videoCodec: videoStream.codec_name || null,
      audioBitrateKbps: Math.round(audioBitrateBps / 1000),
      totalBitrateKbps: Math.round(totalBitrateBps / 1000),
      sizeBytes: stat.size,
    };
  }

  async verifyOutputIntegrity(filePath: string, maxAllowedBytes: number): Promise<{
    ok: boolean;
    sizeBytes: number;
    probe?: VideoProbeInfo;
    reason?: string;
  }> {
    if (!fs.existsSync(filePath)) {
      return { ok: false, sizeBytes: 0, reason: 'Compressed file missing on disk.' };
    }
    const stat = fs.statSync(filePath);
    if (stat.size <= 0) {
      return { ok: false, sizeBytes: stat.size, reason: 'Compressed output is 0 bytes.' };
    }
    if (stat.size > maxAllowedBytes) {
      return {
        ok: false,
        sizeBytes: stat.size,
        reason: `Output measured ${stat.size.toLocaleString()} bytes (${bytesToMiB(stat.size)} MiB), exceeding limit ${maxAllowedBytes.toLocaleString()} bytes (${bytesToMiB(maxAllowedBytes)} MiB).`,
      };
    }

    try {
      const probe = await this.probeVideo(filePath);
      if (probe.width <= 0 || probe.height <= 0 || probe.durationSec <= 0) {
        return { ok: false, sizeBytes: stat.size, reason: 'Output stream metadata check failed.' };
      }
      // Decode check on the first packet/second to ensure playable stream integrity
      await execFileAsync(
        '/usr/bin/ffmpeg',
        ['-v', 'error', '-i', filePath, '-t', '0.5', '-f', 'null', '-'],
        { shell: false, timeout: 15_000 }
      );
      return { ok: true, sizeBytes: stat.size, probe };
    } catch (err) {
      return {
        ok: false,
        sizeBytes: stat.size,
        reason: err instanceof Error ? err.message : 'FFprobe integrity verification failed.',
      };
    }
  }

  async createJobFromUpload(params: {
    tempFilePath: string;
    originalName: string;
    targetMiB: number;
    maxRetries?: number;
    resolutionCap?: number | null;
    fpsCap?: number | null;
    audioBitrateCapKbps?: number | null;
  }): Promise<CompressionJobRecord> {
    const ext = path.extname(params.originalName || '').toLowerCase() || '.mp4';
    if (!SUPPORTED_VIDEO_EXTS.has(ext)) {
      try { fs.unlinkSync(params.tempFilePath); } catch {}
      throw new Error(`Unsupported video format "${ext}". Use MP4, MOV, WEBM, MKV, or AVI.`);
    }

    const storedInputName = `${crypto.randomUUID()}${ext}`;
    const confinedInput = this.resolveConfined(this.inputDir, storedInputName);
    if (!confinedInput) {
      try { fs.unlinkSync(params.tempFilePath); } catch {}
      throw new Error('Failed to allocate safe input path.');
    }

    fs.renameSync(params.tempFilePath, confinedInput);

    try {
      const probe = await this.probeVideo(confinedInput);
      return this.registerJob({
        originalName: path.basename(params.originalName).replace(/[\r\n"\\/:*?<>|]+/g, '_'),
        sourceType: 'upload',
        inputStoredName: storedInputName,
        probe,
        targetMiB: params.targetMiB,
        maxRetries: params.maxRetries,
        resolutionCap: params.resolutionCap ?? null,
        fpsCap: params.fpsCap ?? null,
        audioBitrateCapKbps: params.audioBitrateCapKbps ?? null,
      });
    } catch (err) {
      try { fs.unlinkSync(confinedInput); } catch {}
      throw err;
    }
  }

  async createJobFromSample(params: {
    sampleFilename: string;
    targetMiB: number;
    maxRetries?: number;
    resolutionCap?: number | null;
    fpsCap?: number | null;
    audioBitrateCapKbps?: number | null;
  }): Promise<CompressionJobRecord> {
    const samplePath = this.resolveConfined(this.publicSamplesDir, params.sampleFilename);
    if (!samplePath || !fs.existsSync(samplePath)) {
      throw new Error('Selected platform sample video was not found.');
    }
    const ext = path.extname(samplePath).toLowerCase() || '.mp4';
    const storedInputName = `${crypto.randomUUID()}${ext}`;
    const confinedInput = this.resolveConfined(this.inputDir, storedInputName);
    if (!confinedInput) {
      throw new Error('Failed to allocate safe sample copy path.');
    }
    fs.copyFileSync(samplePath, confinedInput);

    try {
      const probe = await this.probeVideo(confinedInput);
      return this.registerJob({
        originalName: path.basename(params.sampleFilename),
        sourceType: 'sample',
        inputStoredName: storedInputName,
        probe,
        targetMiB: params.targetMiB,
        maxRetries: params.maxRetries,
        resolutionCap: params.resolutionCap ?? null,
        fpsCap: params.fpsCap ?? null,
        audioBitrateCapKbps: params.audioBitrateCapKbps ?? null,
      });
    } catch (err) {
      try { fs.unlinkSync(confinedInput); } catch {}
      throw err;
    }
  }

  private registerJob(params: {
    originalName: string;
    sourceType: 'upload' | 'sample';
    inputStoredName: string;
    probe: VideoProbeInfo;
    targetMiB: number;
    maxRetries?: number;
    resolutionCap: number | null;
    fpsCap: number | null;
    audioBitrateCapKbps: number | null;
  }): CompressionJobRecord {
    const targetMiB = Math.min(500, Math.max(0.1, Number(params.targetMiB) || DEFAULT_MAX_MIB));
    const maxAllowedBytes = Math.floor(targetMiB * MIB_BYTES);
    const maxRetries = Math.min(5, Math.max(1, Math.round(params.maxRetries ?? 4)));
    const now = new Date().toISOString();

    const job: CompressionJobRecord = {
      id: `cmp_${crypto.randomUUID().slice(0, 12)}`,
      originalName: params.originalName,
      sourceType: params.sourceType,
      inputStoredName: params.inputStoredName,
      originalSizeBytes: params.probe.sizeBytes,
      originalSizeMiB: bytesToMiB(params.probe.sizeBytes),
      originalProbe: params.probe,
      targetMiB: Number(targetMiB.toFixed(2)),
      maxAllowedBytes,
      maxRetries,
      resolutionCap: params.resolutionCap,
      fpsCap: params.fpsCap,
      audioBitrateCapKbps: params.audioBitrateCapKbps,
      status: 'queued',
      stageLabel: 'Queued for iterative compression',
      progressPercent: 0,
      currentAttempt: 0,
      integrityVerified: false,
      validationResult: 'PENDING',
      validationMessage: `Pending compression <= ${maxAllowedBytes.toLocaleString()} bytes (${targetMiB.toFixed(2)} MiB).`,
      downloadReady: false,
      attempts: [],
      createdAt: now,
      updatedAt: now,
    };

    this.jobs.unshift(job);
    this.saveJobs();
    return job;
  }

  listJobs(): CompressionJobRecord[] {
    return this.jobs.slice(0, 40);
  }

  getJob(id: string): CompressionJobRecord | undefined {
    return this.jobs.find((j) => j.id === id);
  }

  startCompression(
    id: string,
    overrides?: {
      targetMiB?: number;
      maxRetries?: number;
      resolutionCap?: number | null;
      fpsCap?: number | null;
      audioBitrateCapKbps?: number | null;
    }
  ): CompressionJobRecord {
    const job = this.getJob(id);
    if (!job) throw new Error('Compression job not found.');
    if (job.status === 'processing' || job.status === 'verifying') {
      throw new Error('Compression job is already running.');
    }

    if (overrides?.targetMiB !== undefined) {
      const nextMiB = Math.min(500, Math.max(0.1, Number(overrides.targetMiB)));
      job.targetMiB = Number(nextMiB.toFixed(2));
      job.maxAllowedBytes = Math.floor(nextMiB * MIB_BYTES);
    }
    if (overrides?.maxRetries !== undefined) {
      job.maxRetries = Math.min(5, Math.max(1, Math.round(overrides.maxRetries)));
    }
    if (overrides?.resolutionCap !== undefined) {
      job.resolutionCap = overrides.resolutionCap;
    }
    if (overrides?.fpsCap !== undefined) {
      job.fpsCap = overrides.fpsCap;
    }
    if (overrides?.audioBitrateCapKbps !== undefined) {
      job.audioBitrateCapKbps = overrides.audioBitrateCapKbps;
    }

    // Clear prior output file if retrying with stricter parameters
    if (job.outputStoredName) {
      const oldOut = this.resolveConfined(this.outputDir, job.outputStoredName);
      if (oldOut && fs.existsSync(oldOut)) {
        try { fs.unlinkSync(oldOut); } catch {}
      }
      job.outputStoredName = undefined;
    }

    this.cancelledIds.delete(job.id);
    job.status = 'processing';
    job.stageLabel = 'Starting FFmpeg iterative encoder';
    job.progressPercent = 2;
    job.currentAttempt = 0;
    job.actualSizeBytes = undefined;
    job.actualSizeMiB = undefined;
    job.reductionPercent = undefined;
    job.outputProbe = undefined;
    job.integrityVerified = false;
    job.validationResult = 'PENDING';
    job.validationMessage = `Enforcing strict ceiling <= ${job.maxAllowedBytes.toLocaleString()} bytes (${job.targetMiB} MiB).`;
    job.downloadReady = false;
    job.attempts = [];
    job.suggestedAdjustment = undefined;
    job.error = undefined;
    job.updatedAt = new Date().toISOString();
    this.saveJobs();

    void this.runCompressionLoop(job);
    return job;
  }

  cancelJob(id: string): CompressionJobRecord {
    const job = this.getJob(id);
    if (!job) throw new Error('Compression job not found.');
    this.cancelledIds.add(id);

    const proc = this.activeProcesses.get(id);
    if (proc && !proc.killed) {
      try {
        proc.kill('SIGKILL');
      } catch {
        // Ignore kill error if already exited
      }
    }

    job.status = 'cancelled';
    job.stageLabel = 'Cancelled by user';
    job.downloadReady = false;
    job.validationResult = 'FAILED';
    job.validationMessage = 'Job cancelled before verified completion.';
    job.updatedAt = new Date().toISOString();
    this.saveJobs();
    return job;
  }

  deleteJob(id: string): boolean {
    const idx = this.jobs.findIndex((j) => j.id === id);
    if (idx === -1) return false;
    const job = this.jobs[idx];

    if (job.status === 'processing' || job.status === 'verifying') {
      this.cancelJob(id);
    }

    const inputPath = this.resolveConfined(this.inputDir, job.inputStoredName);
    if (inputPath && fs.existsSync(inputPath)) {
      try { fs.unlinkSync(inputPath); } catch {}
    }
    if (job.outputStoredName) {
      const outputPath = this.resolveConfined(this.outputDir, job.outputStoredName);
      if (outputPath && fs.existsSync(outputPath)) {
        try { fs.unlinkSync(outputPath); } catch {}
      }
    }

    this.jobs.splice(idx, 1);
    this.saveJobs();
    return true;
  }

  clearCompletedAndFailed(): number {
    const removable = this.jobs.filter(
      (j) => j.status !== 'processing' && j.status !== 'verifying'
    );
    let count = 0;
    for (const j of removable) {
      if (this.deleteJob(j.id)) count += 1;
    }
    return count;
  }

  getVerifiedDownloadPath(id: string): {
    ok: boolean;
    filePath?: string;
    downloadName?: string;
    actualBytes?: number;
    error?: string;
    statusCode?: number;
  } {
    const job = this.getJob(id);
    if (!job) {
      return { ok: false, error: 'Compression job not found.', statusCode: 404 };
    }
    if (job.status !== 'completed' || !job.downloadReady || !job.integrityVerified || !job.outputStoredName) {
      return {
        ok: false,
        error: 'Download blocked: compressed video has not passed strict byte-size and integrity verification.',
        statusCode: 409,
      };
    }

    const confined = this.resolveConfined(this.outputDir, job.outputStoredName);
    if (!confined || !fs.existsSync(confined)) {
      return { ok: false, error: 'Verified output file missing on storage.', statusCode: 404 };
    }

    const stat = fs.statSync(confined);
    if (stat.size <= 0 || stat.size > job.maxAllowedBytes) {
      // Safety net: strictly refuse any oversized output
      job.status = 'failed';
      job.downloadReady = false;
      job.validationResult = 'FAILED';
      job.validationMessage = `Blocked oversized file (${stat.size.toLocaleString()} bytes > limit ${job.maxAllowedBytes.toLocaleString()} bytes).`;
      this.saveJobs();
      return {
        ok: false,
        error: `Download blocked: measured output (${stat.size.toLocaleString()} bytes) exceeds ${job.maxAllowedBytes.toLocaleString()} byte limit.`,
        statusCode: 409,
      };
    }

    const stem = path.parse(job.originalName).name.replace(/[^\w.-]+/g, '_');
    return {
      ok: true,
      filePath: confined,
      downloadName: `${stem}_compressed_${job.targetMiB}MiB.mp4`,
      actualBytes: stat.size,
    };
  }

  private runFfmpegPass(
    job: CompressionJobRecord,
    args: string[],
    durationSec: number
  ): Promise<{ exitCode: number | null; stderrTail: string }> {
    return new Promise((resolve) => {
      const child = spawn('/usr/bin/ffmpeg', args, { shell: false });
      this.activeProcesses.set(job.id, child);
      let stderrTail = '';

      child.stderr.on('data', (chunk: Buffer) => {
        const text = chunk.toString('utf8');
        stderrTail = (stderrTail + text).slice(-2400);
        const currentSec = parseFfmpegTimeToSec(text);
        if (currentSec !== null && durationSec > 0) {
          const pct = Math.min(95, Math.max(5, Math.round((currentSec / durationSec) * 90) + 5));
          if (Math.abs(pct - job.progressPercent) >= 3) {
            job.progressPercent = pct;
            job.updatedAt = new Date().toISOString();
          }
        }
      });

      child.on('close', (code) => {
        this.activeProcesses.delete(job.id);
        resolve({ exitCode: code, stderrTail });
      });

      child.on('error', (err) => {
        this.activeProcesses.delete(job.id);
        resolve({ exitCode: -1, stderrTail: err.message });
      });
    });
  }

  private async runCompressionLoop(job: CompressionJobRecord): Promise<void> {
    const startTs = Date.now();
    const inputPath = this.resolveConfined(this.inputDir, job.inputStoredName);
    if (!inputPath || !fs.existsSync(inputPath)) {
      job.status = 'failed';
      job.stageLabel = 'Input file missing';
      job.validationResult = 'FAILED';
      job.validationMessage = 'Original uploaded video was not found.';
      job.error = 'Original video missing.';
      job.updatedAt = new Date().toISOString();
      this.saveJobs();
      return;
    }

    const orig = job.originalProbe;
    const maxAttempts = job.maxRetries;
    let adaptiveSafetyFactor = 0.90;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      if (this.cancelledIds.has(job.id)) return;

      const attemptStart = Date.now();
      job.currentAttempt = attempt;
      job.status = 'processing';
      job.stageLabel = `Pass ${attempt} of ${maxAttempts} — Encoding & targeting <= ${job.targetMiB} MiB`;
      job.progressPercent = Math.max(5, Math.round(((attempt - 1) / maxAttempts) * 20) + 5);
      job.updatedAt = new Date().toISOString();
      this.saveJobs();

      // Determine progressive resolution, fps, and audio scaling on retries
      let heightCap = job.resolutionCap || orig.height;
      let fpsCap = job.fpsCap || Math.min(30, orig.fps);
      let desiredAudioKbps = orig.hasAudio ? (job.audioBitrateCapKbps || 96) : 0;

      if (attempt === 2) {
        heightCap = Math.min(heightCap, 720);
        fpsCap = Math.min(fpsCap, 30);
        if (orig.hasAudio) desiredAudioKbps = Math.min(desiredAudioKbps, 80);
      } else if (attempt === 3) {
        heightCap = Math.min(heightCap, 540);
        fpsCap = Math.min(fpsCap, 24);
        if (orig.hasAudio) desiredAudioKbps = Math.min(desiredAudioKbps, 64);
      } else if (attempt === 4) {
        heightCap = Math.min(heightCap, 480);
        fpsCap = Math.min(fpsCap, 20);
        if (orig.hasAudio) desiredAudioKbps = Math.min(desiredAudioKbps, 48);
      } else if (attempt >= 5) {
        heightCap = Math.min(heightCap, 360);
        fpsCap = Math.min(fpsCap, 16);
        if (orig.hasAudio) desiredAudioKbps = Math.min(desiredAudioKbps, 32);
      }

      // Calculate target height/width keeping aspect ratio and even dimensions
      const scaleRatio = orig.height > heightCap ? heightCap / orig.height : 1;
      const targetHeight = makeEven(orig.height * scaleRatio);
      const targetWidth = makeEven(orig.width * scaleRatio);

      // Compute exact total bitrate budget inside maxAllowedBytes with safetyFactor,
      // while capping against source bitrate so compact videos are never inflated
      const safeBytesBudget = Math.floor(job.maxAllowedBytes * adaptiveSafetyFactor);
      const budgetTotalKbps = Math.floor((safeBytesBudget * 8) / (orig.durationSec * 1000));
      const sourceTotalKbps = Math.max(
        96,
        orig.totalBitrateKbps || Math.floor((orig.sizeBytes * 8) / (orig.durationSec * 1000))
      );
      const compressionCeilingKbps =
        orig.sizeBytes <= job.maxAllowedBytes
          ? Math.max(80, Math.floor(sourceTotalKbps * 0.85))
          : Math.max(80, Math.floor(sourceTotalKbps * 0.94));
      const totalTargetKbps = Math.min(budgetTotalKbps, compressionCeilingKbps);

      let actualAudioKbps = 0;
      if (orig.hasAudio) {
        // Keep audio under 30% of budget and <= original audio bitrate; disable only if ultra-tight (< 40 kbps)
        const sourceAudioCap = orig.audioBitrateKbps > 0 ? Math.min(desiredAudioKbps, orig.audioBitrateKbps) : desiredAudioKbps;
        const audioCeiling = Math.floor(totalTargetKbps * 0.30);
        if (audioCeiling >= 24) {
          actualAudioKbps = Math.max(24, Math.min(sourceAudioCap, audioCeiling));
        } else {
          actualAudioKbps = 0;
        }
      }

      const rawVideoKbps = totalTargetKbps - actualAudioKbps;
      const videoBitrateKbps = Math.max(28, rawVideoKbps);

      const tmpName = `${job.id}_pass_${attempt}_${crypto.randomUUID().slice(0, 6)}.mp4`;
      const tmpOutPath = this.resolveConfined(this.tempDir, tmpName);
      if (!tmpOutPath) {
        job.status = 'failed';
        job.error = 'Failed to allocate temporary encode path.';
        this.saveJobs();
        return;
      }

      const vfFilter = `scale=${targetWidth}:${targetHeight}:flags=lanczos`;
      const ffmpegArgs = [
        '-y',
        '-i',
        inputPath,
        '-vf',
        vfFilter,
        '-r',
        String(fpsCap),
        '-c:v',
        'libx264',
        '-preset',
        attempt >= 3 ? 'medium' : 'fast',
        '-b:v',
        `${videoBitrateKbps}k`,
        '-maxrate',
        `${Math.max(30, Math.floor(videoBitrateKbps * 1.04))}k`,
        '-bufsize',
        `${Math.max(40, Math.floor(videoBitrateKbps * 1.15))}k`,
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
      ];

      if (actualAudioKbps > 0) {
        ffmpegArgs.push('-c:a', 'aac', '-b:a', `${actualAudioKbps}k`, '-ac', '2');
      } else {
        ffmpegArgs.push('-an');
      }

      ffmpegArgs.push(tmpOutPath);

      const { exitCode, stderrTail } = await this.runFfmpegPass(
        job,
        ffmpegArgs,
        orig.durationSec
      );

      if (this.cancelledIds.has(job.id)) {
        try { if (fs.existsSync(tmpOutPath)) fs.unlinkSync(tmpOutPath); } catch {}
        return;
      }

      if (exitCode !== 0 || !fs.existsSync(tmpOutPath)) {
        try { if (fs.existsSync(tmpOutPath)) fs.unlinkSync(tmpOutPath); } catch {}
        job.attempts.push({
          attempt,
          safetyFactor: Number(adaptiveSafetyFactor.toFixed(3)),
          targetWidth,
          targetHeight,
          targetFps: fpsCap,
          videoBitrateKbps,
          audioBitrateKbps: actualAudioKbps,
          measuredBytes: 0,
          measuredMiB: 0,
          passedSizeCheck: false,
          passedIntegrityCheck: false,
          durationMs: Date.now() - attemptStart,
          note: `FFmpeg exited with code ${exitCode}: ${stderrTail.slice(-160)}`,
        });
        adaptiveSafetyFactor = Math.max(0.45, adaptiveSafetyFactor * 0.85);
        this.saveJobs();
        continue;
      }

      // Step 5 & 6: Measure actual generated file size in bytes & compare strictly against maxAllowedBytes
      job.status = 'verifying';
      job.stageLabel = `Verifying Pass ${attempt} byte size & stream integrity`;
      job.progressPercent = 96;
      this.saveJobs();

      const stat = fs.statSync(tmpOutPath);
      const measuredBytes = stat.size;
      const measuredMiB = bytesToMiB(measuredBytes);

      if (measuredBytes <= 0 || measuredBytes > job.maxAllowedBytes) {
        // Strictly reject & delete oversized output
        try { fs.unlinkSync(tmpOutPath); } catch {}

        const overshootRatio = measuredBytes > 0 ? job.maxAllowedBytes / measuredBytes : 0.7;
        const note = `Measured ${measuredBytes.toLocaleString()} bytes (${measuredMiB} MiB) exceeded strict ceiling ${job.maxAllowedBytes.toLocaleString()} bytes (${job.targetMiB} MiB). Automatically tightening parameters.`;

        job.attempts.push({
          attempt,
          safetyFactor: Number(adaptiveSafetyFactor.toFixed(3)),
          targetWidth,
          targetHeight,
          targetFps: fpsCap,
          videoBitrateKbps,
          audioBitrateKbps: actualAudioKbps,
          measuredBytes,
          measuredMiB,
          passedSizeCheck: false,
          passedIntegrityCheck: false,
          durationMs: Date.now() - attemptStart,
          note,
        });

        // Adjust safety factor cleanly below measured overshoot ratio
        adaptiveSafetyFactor = Math.max(
          0.40,
          Math.min(adaptiveSafetyFactor * 0.86, adaptiveSafetyFactor * overshootRatio * 0.88)
        );
        this.saveJobs();
        continue;
      }

      // Step 11: Final FFprobe & decode integrity check
      const integrity = await this.verifyOutputIntegrity(tmpOutPath, job.maxAllowedBytes);
      if (!integrity.ok || !integrity.probe) {
        try { fs.unlinkSync(tmpOutPath); } catch {}
        job.attempts.push({
          attempt,
          safetyFactor: Number(adaptiveSafetyFactor.toFixed(3)),
          targetWidth,
          targetHeight,
          targetFps: fpsCap,
          videoBitrateKbps,
          audioBitrateKbps: actualAudioKbps,
          measuredBytes,
          measuredMiB,
          passedSizeCheck: true,
          passedIntegrityCheck: false,
          durationMs: Date.now() - attemptStart,
          note: `Integrity verification failed: ${integrity.reason || 'Corrupt stream'}`,
        });
        adaptiveSafetyFactor = Math.max(0.45, adaptiveSafetyFactor * 0.88);
        this.saveJobs();
        continue;
      }

      // Passed BOTH strict byte limit and stream integrity!
      const finalOutName = `${job.id}_verified.mp4`;
      const finalOutPath = this.resolveConfined(this.outputDir, finalOutName);
      if (!finalOutPath) {
        try { fs.unlinkSync(tmpOutPath); } catch {}
        job.status = 'failed';
        job.error = 'Failed to store verified output file.';
        this.saveJobs();
        return;
      }

      fs.renameSync(tmpOutPath, finalOutPath);
      const finalSize = fs.statSync(finalOutPath).size;
      const reductionPct = Number(
        (((job.originalSizeBytes - finalSize) / Math.max(1, job.originalSizeBytes)) * 100).toFixed(2)
      );

      job.attempts.push({
        attempt,
        safetyFactor: Number(adaptiveSafetyFactor.toFixed(3)),
        targetWidth,
        targetHeight,
        targetFps: fpsCap,
        videoBitrateKbps,
        audioBitrateKbps: actualAudioKbps,
        measuredBytes: finalSize,
        measuredMiB: bytesToMiB(finalSize),
        passedSizeCheck: true,
        passedIntegrityCheck: true,
        durationMs: Date.now() - attemptStart,
        note: `PASSED: ${finalSize.toLocaleString()} bytes (${bytesToMiB(finalSize)} MiB) <= ${job.maxAllowedBytes.toLocaleString()} bytes.`,
      });

      job.outputStoredName = finalOutName;
      job.actualSizeBytes = finalSize;
      job.actualSizeMiB = bytesToMiB(finalSize);
      job.reductionPercent = reductionPct;
      job.outputProbe = integrity.probe;
      job.integrityVerified = true;
      job.validationResult = 'PASSED';
      job.validationMessage = `SUCCESS: Final output is ${bytesToMiB(finalSize)} MiB (${finalSize.toLocaleString()} bytes) — verified within the ${job.targetMiB} MiB (${job.maxAllowedBytes.toLocaleString()} bytes) ceiling.`;
      job.downloadReady = true;
      job.status = 'completed';
      job.stageLabel = 'Verified & ready for download';
      job.progressPercent = 100;
      job.processingDurationMs = Date.now() - startTs;
      job.updatedAt = new Date().toISOString();
      this.saveJobs();
      return;
    }

    // All retries failed to hit strict limit
    const lastAttempt = job.attempts[job.attempts.length - 1];
    const lastBytes = lastAttempt?.measuredBytes || 0;
    const minPracticalMiB = Number(
      Math.max(0.5, (orig.durationSec * 42_000) / (8 * MIB_BYTES)).toFixed(2)
    );

    job.status = 'require_adjustment';
    job.stageLabel = 'Retry limit reached — settings adjustment needed';
    job.progressPercent = 100;
    job.downloadReady = false;
    job.integrityVerified = false;
    job.validationResult = 'FAILED';
    job.actualSizeBytes = lastBytes > 0 ? lastBytes : undefined;
    job.actualSizeMiB = lastBytes > 0 ? bytesToMiB(lastBytes) : undefined;
    job.processingDurationMs = Date.now() - startTs;
    job.validationMessage =
      lastBytes > 0
        ? `FAILED: After ${maxAttempts} pass(es), smallest measured output was ${bytesToMiB(lastBytes)} MiB (${lastBytes.toLocaleString()} bytes), still exceeding ${job.targetMiB} MiB (${job.maxAllowedBytes.toLocaleString()} bytes). Oversized file was blocked and deleted.`
        : `FAILED: Compression could not verify an output within ${job.targetMiB} MiB after ${maxAttempts} pass(es).`;
    job.error = job.validationMessage;
    job.suggestedAdjustment = {
      resolutionCap: 360,
      fpsCap: 15,
      audioBitrateKbps: 24,
      recommendedMaxMiB: Math.max(job.targetMiB, minPracticalMiB),
      reason: `For a ${orig.durationSec.toFixed(1)}s video, apply 360p / 15fps / 24kbps audio or select >= ${minPracticalMiB} MiB target size.`,
    };
    job.updatedAt = new Date().toISOString();
    this.saveJobs();
  }
}
