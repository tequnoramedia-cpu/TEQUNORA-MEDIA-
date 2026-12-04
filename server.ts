import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import nodemailer from 'nodemailer';
import { createServer as createViteServer } from 'vite';
import {
  DEFAULT_MAX_MIB,
  MAX_UPLOAD_VIDEO_BYTES,
  VideoCompressorManager,
} from './server/videoCompressor.ts';
import {
  EMAIL_MAX_ATTACHMENT_BYTES,
  EmailDeliveryService,
  isValidEmailAddress,
  sanitizeHeaderText,
} from './server/emailService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_FILE = path.join(__dirname, '.tequnora-store.json');
const BACKUP_DIR = path.join(__dirname, '.tequnora-backups');
const STORAGE_ROOT = path.join(__dirname, 'storage');
const QUARANTINE_DIR = path.join(STORAGE_ROOT, 'quarantine');
const REQUEST_FILES_DIR = path.join(STORAGE_ROOT, 'uploads', 'requests');
const DELIVERABLE_FILES_DIR = path.join(STORAGE_ROOT, 'uploads', 'deliverables');

for (const dir of [BACKUP_DIR, QUARANTINE_DIR, REQUEST_FILES_DIR, DELIVERABLE_FILES_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

const PORT = Number(process.env.PORT || 3000);
const envRecipient = process.env.INQUIRY_RECIPIENT_EMAIL?.trim();
const OFFICIAL_EMAIL =
  envRecipient && envRecipient !== 'tequnoramedia@gmai.com' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(envRecipient)
    ? envRecipient
    : 'tequnoramedisa@gmail.com';
const OFFICIAL_WHATSAPP = '+254137493510';

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB per file
const MAX_UPLOAD_FILES = 10;

const SERVICE_SLUGS = [
  'video-production-cinematography',
  'photography',
  'film-making-storytelling',
  'web-design-web-development',
  'software-engineering-programming',
  'application-development',
  'graphic-design-creative-digital-projects',
  'ui-ux-digital-experiences',
];

const VALID_HUB_CODES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const VALID_PORTFOLIO_CATEGORIES = [
  'Video production',
  'Photography',
  'Cinematography',
  'Film making',
  'Web development',
  'Application development',
  'Software engineering',
  'Graphic design',
  'UI/UX',
];

const PROJECT_STATUSES = [
  'Request Received',
  'Under Review',
  'Payment Pending',
  'In Progress',
  'Awaiting Client Feedback',
  'Revision in Progress',
  'Completed',
  'Delivered',
] as const;

type ProjectStatus = (typeof PROJECT_STATUSES)[number];

const RECOMMENDATION_CATEGORIES = [
  'New Features',
  'Improvements to Existing Services',
  'New Services to Introduce',
  'Website & Application Improvements',
  'General Suggestions',
] as const;

type RecommendationCategory = (typeof RECOMMENDATION_CATEGORIES)[number];

const RECOMMENDATION_STATUSES = [
  'New',
  'Under Consideration',
  'Planned',
  'Implemented',
  'Archived',
] as const;

type RecommendationStatus = (typeof RECOMMENDATION_STATUSES)[number];

const BLOCKED_EXTENSIONS = new Set([
  '.exe',
  '.bat',
  '.cmd',
  '.sh',
  '.bash',
  '.ps1',
  '.vbs',
  '.vbe',
  '.js',
  '.mjs',
  '.cjs',
  '.ts',
  '.tsx',
  '.jsx',
  '.php',
  '.py',
  '.rb',
  '.pl',
  '.dll',
  '.so',
  '.dylib',
  '.msi',
  '.jar',
  '.html',
  '.htm',
  '.hta',
  '.scr',
  '.com',
  '.pif',
  '.reg',
]);

const ALLOWED_EXTENSION_MAP: Record<
  string,
  { category: 'video' | 'image' | 'audio' | 'document' | 'archive' | 'other'; mimes: string[] }
> = {
  '.jpg': { category: 'image', mimes: ['image/jpeg', 'image/pjpeg'] },
  '.jpeg': { category: 'image', mimes: ['image/jpeg', 'image/pjpeg'] },
  '.png': { category: 'image', mimes: ['image/png'] },
  '.webp': { category: 'image', mimes: ['image/webp'] },
  '.gif': { category: 'image', mimes: ['image/gif'] },
  '.svg': { category: 'image', mimes: ['image/svg+xml'] },
  '.mp4': { category: 'video', mimes: ['video/mp4', 'application/mp4'] },
  '.mov': { category: 'video', mimes: ['video/quicktime'] },
  '.webm': { category: 'video', mimes: ['video/webm', 'audio/webm'] },
  '.mkv': { category: 'video', mimes: ['video/x-matroska', 'application/octet-stream'] },
  '.mp3': { category: 'audio', mimes: ['audio/mpeg', 'audio/mp3'] },
  '.wav': { category: 'audio', mimes: ['audio/wav', 'audio/x-wav', 'audio/wave'] },
  '.aac': { category: 'audio', mimes: ['audio/aac', 'audio/x-aac'] },
  '.ogg': { category: 'audio', mimes: ['audio/ogg', 'application/ogg'] },
  '.m4a': { category: 'audio', mimes: ['audio/mp4', 'audio/x-m4a'] },
  '.pdf': { category: 'document', mimes: ['application/pdf'] },
  '.txt': { category: 'document', mimes: ['text/plain'] },
  '.csv': { category: 'document', mimes: ['text/csv', 'application/vnd.ms-excel', 'text/plain'] },
  '.md': { category: 'document', mimes: ['text/markdown', 'text/plain'] },
  '.json': { category: 'document', mimes: ['application/json', 'text/plain'] },
  '.doc': { category: 'document', mimes: ['application/msword'] },
  '.docx': {
    category: 'document',
    mimes: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  },
  '.xls': { category: 'document', mimes: ['application/vnd.ms-excel'] },
  '.xlsx': {
    category: 'document',
    mimes: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  },
  '.ppt': { category: 'document', mimes: ['application/vnd.ms-powerpoint'] },
  '.pptx': {
    category: 'document',
    mimes: ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  },
  '.zip': {
    category: 'archive',
    mimes: ['application/zip', 'application/x-zip-compressed', 'multipart/x-zip'],
  },
};

interface UserRecord {
  id: string;
  name: string;
  email: string;
  phoneNumber?: string;
  organization: string;
  role: 'client' | 'admin';
  status: 'active' | 'suspended';
  passwordHash: string;
  createdAt: string;
  updatedAt?: string;
}

interface StoredFileRecord {
  id: string;
  kind: 'request_attachment' | 'deliverable';
  enquiryId: string;
  originalName: string;
  storedName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  category: 'video' | 'image' | 'audio' | 'document' | 'archive' | 'other';
  uploadedByUserId: string | null;
  uploadedByName: string;
  scanStatus: string;
  createdAt: string;
}

interface DeliverableRecord {
  id: string;
  enquiryId: string;
  title: string;
  description: string;
  deliveryInstructions: string;
  deliverableType: 'video' | 'image' | 'document' | 'audio' | 'website' | 'archive' | 'other';
  fileId?: string;
  externalUrl?: string;
  versionLabel: string;
  uploadedBy: string;
  createdAt: string;
}

interface RevisionRequestRecord {
  id: string;
  enquiryId: string;
  userId: string;
  requestedByName: string;
  message: string;
  status: 'Open' | 'In Progress' | 'Resolved';
  adminReply?: string;
  createdAt: string;
  updatedAt: string;
}

interface EnquiryRecord {
  id: string;
  referenceCode: string;
  idempotencyKey?: string;
  userId: string | null;
  clientName: string;
  clientEmail: string;
  phoneNumber: string;
  organization: string;
  serviceRequested: string;
  projectTitle: string;
  projectDescription: string;
  expectedBudget: string;
  preferredCompletionDate: string;
  additionalRequirements: string;
  projectLink: string;
  objective: string;
  attachedFiles: string[];
  attachmentFileIds: string[];
  deliverables: DeliverableRecord[];
  revisions: RevisionRequestRecord[];
  requirements: string;
  serviceCategories: string[];
  liveUiModules: string[];
  status: ProjectStatus;
  priority: 'Standard' | 'Priority' | 'Enterprise';
  assignedTo: string;
  progressNotes: string;
  privacyConsentAt?: string;
  emailDispatchStatus: 'sent' | 'not_configured' | 'failed';
  emailDispatchNote: string;
  completedAt?: string;
  deliveredAt?: string;
  ratingId?: string;
  ratingRevisionAuthorized?: boolean;
  guestUploadTokenHash?: string;
  guestUploadTokenExp?: number;
  createdAt: string;
  updatedAt: string;
}

interface RatingRecord {
  id: string;
  enquiryId: string;
  referenceCode: string;
  serviceRequested: string;
  projectTitle: string;
  userId: string;
  clientName: string;
  organization: string;
  overallRating: number;
  serviceQualityRating: number;
  satisfactionRating: number;
  communicationRating: number;
  deliveryTimeRating: number;
  feedback: string;
  improvementSuggestions: string;
  adminResponse?: string;
  adminRespondedAt?: string;
  revisionCount: number;
  createdAt: string;
  updatedAt: string;
}

interface RecommendationRecord {
  id: string;
  userId: string | null;
  name: string;
  email: string;
  category: RecommendationCategory;
  title: string;
  message: string;
  status: RecommendationStatus;
  adminResponse?: string;
  adminRespondedAt?: string;
  createdAt: string;
  updatedAt: string;
}

interface NotificationRecord {
  id: string;
  userId: string | null;
  targetRole?: 'client' | 'admin';
  enquiryId?: string;
  title: string;
  message: string;
  category: 'project' | 'delivery' | 'rating' | 'recommendation' | 'platform' | 'security';
  read: boolean;
  createdAt: string;
}

interface SecurityLogRecord {
  id: string;
  eventType: string;
  severity: 'info' | 'warning' | 'critical';
  actorEmail?: string;
  ipAddress?: string;
  detail: string;
  createdAt: string;
}

interface BackupRecord {
  id: string;
  filename: string;
  sizeBytes: number;
  reason: string;
  createdAt: string;
}

interface ServiceOverrideRecord {
  tagline?: string;
  description?: string;
  updatedAt: string;
}

interface CustomPortfolioRecord {
  id: string;
  title: string;
  series: string;
  primaryCategory: string;
  categories: string[];
  mediaType: 'youtube' | 'image' | 'portal';
  duration: string;
  year: string;
  src: string;
  youtubeId?: string;
  externalUrl?: string;
  summary: string;
  details: string;
  highlights: string[];
  createdAt: string;
}

interface StoreData {
  signingSecret: string;
  adminPasswordHash?: string;
  users: UserRecord[];
  enquiries: EnquiryRecord[];
  files: StoredFileRecord[];
  ratings: RatingRecord[];
  recommendations: RecommendationRecord[];
  notifications: NotificationRecord[];
  securityLogs: SecurityLogRecord[];
  backups: BackupRecord[];
  cms: {
    serviceOverrides: Record<string, ServiceOverrideRecord>;
    customPortfolio: CustomPortfolioRecord[];
  };
}

interface AuthenticatedRequest extends Request {
  authUser?: UserRecord;
  authViaCookie?: boolean;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  const originalBuf = Buffer.from(originalHex, 'hex');
  if (derivedBuf.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, originalBuf);
}

function timingSafeComparePlain(input: string, secret: string): boolean {
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(secret).digest();
  return crypto.timingSafeEqual(a, b);
}

function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim()
  );
}

function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isSafeLocalAssetPath(rawPath: string): boolean {
  return /^\/assets\/[A-Za-z0-9_.\-/]+$/.test(rawPath.trim());
}

function safeDownloadFilename(name: string): string {
  const cleaned = path.basename(name).replace(/[\r\n"\\/:*?<>|]+/g, '_').trim();
  return cleaned || 'tequnora-file';
}

function mapLegacyStatus(raw: string | undefined): ProjectStatus {
  if (!raw) return 'Request Received';
  if ((PROJECT_STATUSES as readonly string[]).includes(raw)) {
    return raw as ProjectStatus;
  }
  switch (raw) {
    case 'Submitted':
      return 'Request Received';
    case 'Assessment':
      return 'Under Review';
    case 'In Development':
      return 'In Progress';
    case 'Preview & Refinement':
      return 'Awaiting Client Feedback';
    case 'Deployed':
      return 'Delivered';
    default:
      return 'Request Received';
  }
}

function getFileDirectory(kind: StoredFileRecord['kind']): string {
  return kind === 'deliverable' ? DELIVERABLE_FILES_DIR : REQUEST_FILES_DIR;
}

function resolveConfinedPath(baseDir: string, storedName: string): string | null {
  const cleanName = path.basename(storedName);
  if (!cleanName || cleanName !== storedName) return null;
  const resolved = path.resolve(baseDir, cleanName);
  const normalizedBase = path.resolve(baseDir);
  if (!resolved.startsWith(normalizedBase + path.sep)) return null;
  return resolved;
}

function computeFileSha256(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

function inspectFileSignature(
  filePath: string,
  ext: string
): { ok: boolean; reason?: string } {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.alloc(4096);
    const bytesRead = fs.readSync(fd, buf, 0, 4096, 0);
    const head = buf.subarray(0, bytesRead);

    if (bytesRead === 0) {
      return { ok: false, reason: 'Empty files cannot be uploaded.' };
    }

    // Block executable binaries regardless of file extension
    if (bytesRead >= 2 && head[0] === 0x4d && head[1] === 0x5a) {
      return { ok: false, reason: 'Executable Windows PE signature detected and blocked.' };
    }
    if (
      bytesRead >= 4 &&
      head[0] === 0x7f &&
      head[1] === 0x45 &&
      head[2] === 0x4c &&
      head[3] === 0x46
    ) {
      return { ok: false, reason: 'Executable ELF binary signature detected and blocked.' };
    }
    if (
      bytesRead >= 4 &&
      ((head[0] === 0xcf && head[1] === 0xfa && head[2] === 0xed && head[3] === 0xfe) ||
        (head[0] === 0xfe && head[1] === 0xed && head[2] === 0xfa && head[3] === 0xcf) ||
        (head[0] === 0xca && head[1] === 0xfe && head[2] === 0xba && head[3] === 0xbe))
    ) {
      return { ok: false, reason: 'Executable Mach-O/Java binary signature detected and blocked.' };
    }
    if (bytesRead >= 2 && head[0] === 0x23 && head[1] === 0x21) {
      return { ok: false, reason: 'Script shebang header detected and blocked.' };
    }

    // Format-specific magic-byte verification
    if (ext === '.png') {
      if (!(bytesRead >= 4 && head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47)) {
        return { ok: false, reason: 'File contents do not match PNG image header.' };
      }
    } else if (ext === '.jpg' || ext === '.jpeg') {
      if (!(bytesRead >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        return { ok: false, reason: 'File contents do not match JPEG image header.' };
      }
    } else if (ext === '.gif') {
      const ascii = head.subarray(0, 6).toString('ascii');
      if (!ascii.startsWith('GIF87a') && !ascii.startsWith('GIF89a')) {
        return { ok: false, reason: 'File contents do not match GIF header.' };
      }
    } else if (ext === '.webp') {
      if (
        bytesRead < 12 ||
        head.subarray(0, 4).toString('ascii') !== 'RIFF' ||
        head.subarray(8, 12).toString('ascii') !== 'WEBP'
      ) {
        return { ok: false, reason: 'File contents do not match WEBP image header.' };
      }
    } else if (ext === '.pdf') {
      if (!head.subarray(0, 5).toString('ascii').startsWith('%PDF-')) {
        return { ok: false, reason: 'File contents do not match PDF document header.' };
      }
    } else if (ext === '.zip' || ext === '.docx' || ext === '.xlsx' || ext === '.pptx') {
      const isZip =
        bytesRead >= 4 &&
        head[0] === 0x50 &&
        head[1] === 0x4b &&
        ((head[2] === 0x03 && head[3] === 0x04) || (head[2] === 0x05 && head[3] === 0x06));
      if (!isZip) {
        return { ok: false, reason: 'Archive or Office XML file header verification failed.' };
      }
    } else if (ext === '.mp4' || ext === '.mov' || ext === '.m4a') {
      if (bytesRead < 12 || head.subarray(4, 8).toString('ascii') !== 'ftyp') {
        return { ok: false, reason: 'File contents do not match ISO-BMFF media container.' };
      }
    } else if (ext === '.webm' || ext === '.mkv') {
      if (
        bytesRead < 4 ||
        !(head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3)
      ) {
        return { ok: false, reason: 'File contents do not match Matroska/WebM media header.' };
      }
    } else if (ext === '.svg') {
      const text = fs.readFileSync(filePath, 'utf8').toLowerCase();
      if (!text.includes('<svg')) {
        return { ok: false, reason: 'Invalid SVG document.' };
      }
      if (/<script|on\w+\s*=|javascript:/i.test(text)) {
        return { ok: false, reason: 'Active script payloads inside SVG files are prohibited.' };
      }
    }

    return { ok: true };
  } finally {
    fs.closeSync(fd);
  }
}

async function sendTransactionalEmail(params: {
  to: string;
  replyTo?: string;
  subject: string;
  text: string;
}): Promise<{ status: 'sent' | 'not_configured' | 'failed'; note: string }> {
  if (!isSmtpConfigured()) {
    return {
      status: 'not_configured',
      note: `Saved in TEQUNORA backend storage. External SMTP relay credentials are not configured in this environment, so please also use the Email or WhatsApp follow-up links for ${OFFICIAL_EMAIL} / ${OFFICIAL_WHATSAPP}.`,
    };
  }

  try {
    const port = Number(process.env.SMTP_PORT || 587);
    const secure = process.env.SMTP_SECURE === 'true' || port === 465;
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    const fromAddress = process.env.SMTP_FROM || process.env.SMTP_USER || OFFICIAL_EMAIL;
    await transporter.sendMail({
      from: fromAddress,
      to: params.to,
      replyTo: params.replyTo || OFFICIAL_EMAIL,
      subject: params.subject,
      text: params.text,
    });
    return {
      status: 'sent',
      note: `Saved in backend database and dispatched via SMTP.`,
    };
  } catch (err) {
    console.error('SMTP dispatch error:', err);
    return {
      status: 'failed',
      note: `Saved in backend database, but SMTP dispatch encountered an error. Direct Email (${OFFICIAL_EMAIL}) and WhatsApp (${OFFICIAL_WHATSAPP}) remain active.`,
    };
  }
}

function createInitialStore(): StoreData {
  const now = new Date().toISOString();
  const clientId = 'usr_client_demo';
  const adminId = 'usr_admin_demo';

  return {
    signingSecret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
    users: [
      {
        id: clientId,
        name: 'Amara Ochieng',
        email: 'client@tequnora.platform',
        phoneNumber: '+254700104203',
        organization: 'Horizon Civic Media',
        role: 'client',
        status: 'active',
        passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
        createdAt: now,
        updatedAt: now,
      },
      {
        id: adminId,
        name: 'TEQUNORA Operations Lead',
        email: 'admin@tequnora.platform',
        phoneNumber: OFFICIAL_WHATSAPP,
        organization: 'TEQUNORA MEDIA',
        role: 'admin',
        status: 'active',
        passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
        createdAt: now,
        updatedAt: now,
      },
    ],
    enquiries: [
      {
        id: 'enq_001',
        referenceCode: 'TEQ-2030-104',
        userId: clientId,
        clientName: 'Amara Ochieng',
        clientEmail: 'client@tequnora.platform',
        phoneNumber: '+254700104203',
        organization: 'Horizon Civic Media',
        serviceRequested: 'D. Web Design & Web Development',
        projectTitle: 'TEQUNORA Live UI & Vision 2030 Media Hub',
        projectDescription:
          'Integrate Live UI immersive hero, Vision 2030 documentary reels, interactive service detail hubs, and client project intake workflow.',
        expectedBudget: 'Custom Quote',
        preferredCompletionDate: '2026-12-20',
        additionalRequirements:
          'Dynamic UI, Ambient UI particle network, Fluid page transitions, Reduced-motion accessibility, and Dark/Light theme support.',
        projectLink: 'https://tequnora-project-gallery.lovable.app',
        objective:
          'Integrate Live UI immersive hero, Vision 2030 documentary reels, interactive service detail hubs, and client project intake workflow.',
        attachedFiles: [],
        attachmentFileIds: [],
        deliverables: [],
        revisions: [],
        requirements:
          'Dynamic UI, Ambient UI particle network, Fluid page transitions, Reduced-motion accessibility, and Dark/Light theme support.',
        serviceCategories: ['01', '04', '05', '10', '11'],
        liveUiModules: ['Dynamic UI', 'Ambient UI', 'Immersive UI', 'Micro-interactions'],
        status: 'In Progress',
        priority: 'Enterprise',
        assignedTo: 'Lead Web & Live UI Engineer',
        progressNotes: 'Core service divisions A–H and Live UI modules integrated on staging.',
        emailDispatchStatus: 'not_configured',
        emailDispatchNote: 'Seeded sample workspace project record.',
        createdAt: new Date(Date.now() - 86400000 * 4).toISOString(),
        updatedAt: new Date(Date.now() - 3600000 * 6).toISOString(),
      },
      {
        id: 'enq_002',
        referenceCode: 'TEQ-2030-109',
        userId: clientId,
        clientName: 'Amara Ochieng',
        clientEmail: 'client@tequnora.platform',
        phoneNumber: '+254700109203',
        organization: 'Horizon Civic Media',
        serviceRequested: 'E. Software Engineering & Programming',
        projectTitle: 'Client Portal & Milestone Tracking System',
        projectDescription:
          'Build an interactive project search and client brief intake pipeline with database persistence and real-time milestone notifications.',
        expectedBudget: 'Milestone Tiers',
        preferredCompletionDate: '2026-12-28',
        additionalRequirements:
          'Software engineering, backend databases, role-based Client and Administrator dashboards, and testing & debugging verification.',
        projectLink: 'https://tequnora-platform-in-0su7.bolt.host',
        objective:
          'Build an interactive project search and client brief intake pipeline with database persistence and real-time milestone notifications.',
        attachedFiles: [],
        attachmentFileIds: [],
        deliverables: [
          {
            id: 'del_seed_portal',
            enquiryId: 'enq_002',
            title: 'Staging Web Portal Build Preview',
            description: 'Interactive staging deployment ready for client milestone review.',
            deliveryInstructions:
              'Open the staging portal link below to inspect navigation, forms, and responsive layouts. Submit feedback or request revisions if adjustments are needed.',
            deliverableType: 'website',
            externalUrl: 'https://tequnora-platform-in-0su7.bolt.host',
            versionLabel: 'v1.0 Staging',
            uploadedBy: 'TEQUNORA Operations Lead',
            createdAt: new Date(Date.now() - 3600000 * 12).toISOString(),
          },
        ],
        revisions: [],
        requirements:
          'Software engineering, backend databases, role-based Client and Administrator dashboards, and testing & debugging verification.',
        serviceCategories: ['05', '06', '07', '08', '09'],
        liveUiModules: ['Generative UI', 'Real-Time UI', 'Reactive UI'],
        status: 'Awaiting Client Feedback',
        priority: 'Priority',
        assignedTo: 'Full-Stack Systems Team',
        progressNotes: 'Staging deployment ready for review in your delivery centre.',
        emailDispatchStatus: 'not_configured',
        emailDispatchNote: 'Seeded sample workspace project record.',
        createdAt: new Date(Date.now() - 86400000 * 9).toISOString(),
        updatedAt: new Date(Date.now() - 3600000 * 12).toISOString(),
      },
    ],
    files: [],
    ratings: [],
    recommendations: [],
    notifications: [
      {
        id: 'notif_1',
        userId: clientId,
        targetRole: 'client',
        enquiryId: 'enq_001',
        title: 'Project TEQ-2030-104 is In Progress',
        message: 'Live UI & Vision 2030 media evidence modules are now integrated in staging.',
        category: 'project',
        read: false,
        createdAt: new Date(Date.now() - 3600000 * 4).toISOString(),
      },
      {
        id: 'notif_2',
        userId: clientId,
        targetRole: 'client',
        enquiryId: 'enq_002',
        title: 'Staging Build Ready for Review (TEQ-2030-109)',
        message: 'Open your Completed Projects & Results Centre to preview the staging build.',
        category: 'delivery',
        read: false,
        createdAt: new Date(Date.now() - 86400000).toISOString(),
      },
    ],
    securityLogs: [
      {
        id: 'sec_init',
        eventType: 'SYSTEM_INITIALIZED',
        severity: 'info',
        detail: 'TEQUNORA security controls, file confinement, and audit logging initialized.',
        createdAt: now,
      },
    ],
    backups: [],
    cms: {
      serviceOverrides: {},
      customPortfolio: [],
    },
  };
}

function normalizeUser(u: Partial<UserRecord>): UserRecord {
  return {
    id: u.id || `usr_${crypto.randomUUID().slice(0, 8)}`,
    name: u.name || 'User',
    email: u.email || '',
    phoneNumber: u.phoneNumber || '',
    organization: u.organization || 'Independent Client',
    role: u.role === 'admin' ? 'admin' : 'client',
    status: u.status === 'suspended' ? 'suspended' : 'active',
    passwordHash: u.passwordHash || '',
    createdAt: u.createdAt || new Date().toISOString(),
    updatedAt: u.updatedAt || u.createdAt || new Date().toISOString(),
  };
}

function normalizeEnquiry(e: Partial<EnquiryRecord>): EnquiryRecord {
  return {
    id: e.id || `enq_${crypto.randomUUID().slice(0, 8)}`,
    referenceCode: e.referenceCode || 'TEQ-2030-100',
    idempotencyKey: e.idempotencyKey,
    userId: e.userId ?? null,
    clientName: e.clientName || 'Client',
    clientEmail: e.clientEmail || '',
    phoneNumber: e.phoneNumber || '',
    organization: e.organization || 'Independent Client',
    serviceRequested: e.serviceRequested || 'Custom Multi-Service Engagement',
    projectTitle: e.projectTitle || (e.objective ? e.objective.slice(0, 64) : 'TEQUNORA Project'),
    projectDescription: e.projectDescription || e.objective || '',
    expectedBudget: e.expectedBudget || '',
    preferredCompletionDate: e.preferredCompletionDate || '',
    additionalRequirements: e.additionalRequirements || e.requirements || '',
    projectLink: e.projectLink || 'New Build / Greenfield Project',
    objective: e.objective || e.projectDescription || '',
    attachedFiles: Array.isArray(e.attachedFiles) ? e.attachedFiles : [],
    attachmentFileIds: Array.isArray(e.attachmentFileIds) ? e.attachmentFileIds : [],
    deliverables: Array.isArray(e.deliverables) ? e.deliverables : [],
    revisions: Array.isArray(e.revisions) ? e.revisions : [],
    requirements: e.requirements || e.additionalRequirements || '',
    serviceCategories: Array.isArray(e.serviceCategories) ? e.serviceCategories : [],
    liveUiModules: Array.isArray(e.liveUiModules) ? e.liveUiModules : [],
    status: mapLegacyStatus(e.status),
    priority: e.priority || 'Standard',
    assignedTo: typeof e.assignedTo === 'string' ? e.assignedTo : 'TEQUNORA Production Team',
    progressNotes: typeof e.progressNotes === 'string' ? e.progressNotes : '',
    privacyConsentAt: e.privacyConsentAt,
    emailDispatchStatus: e.emailDispatchStatus || 'not_configured',
    emailDispatchNote: e.emailDispatchNote || 'Stored in TEQUNORA backend database.',
    completedAt: e.completedAt,
    deliveredAt: e.deliveredAt,
    ratingId: e.ratingId,
    ratingRevisionAuthorized: Boolean(e.ratingRevisionAuthorized),
    guestUploadTokenHash: e.guestUploadTokenHash,
    guestUploadTokenExp: e.guestUploadTokenExp,
    createdAt: e.createdAt || new Date().toISOString(),
    updatedAt: e.updatedAt || new Date().toISOString(),
  };
}

function saveStore(data: StoreData): void {
  const tmpPath = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, DATA_FILE);
}

function createBackupSnapshot(data: StoreData, reason: string): BackupRecord {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `tequnora-backup-${stamp}.json`;
  const target = path.join(BACKUP_DIR, filename);
  const json = JSON.stringify(data, null, 2);
  fs.writeFileSync(target, json, 'utf8');
  const stat = fs.statSync(target);
  const record: BackupRecord = {
    id: `bkp_${crypto.randomUUID().slice(0, 8)}`,
    filename,
    sizeBytes: stat.size,
    reason,
    createdAt: new Date().toISOString(),
  };
  data.backups.unshift(record);
  data.backups = data.backups.slice(0, 12);

  // Prune old snapshot files beyond 12
  try {
    const kept = new Set(data.backups.map((b) => b.filename));
    for (const file of fs.readdirSync(BACKUP_DIR)) {
      if (file.endsWith('.json') && !kept.has(file)) {
        fs.unlinkSync(path.join(BACKUP_DIR, file));
      }
    }
  } catch {
    // Ignore cleanup errors
  }

  saveStore(data);
  return record;
}

function loadStore(): StoreData {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoreData>;
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.enquiries)) {
        const normalized: StoreData = {
          signingSecret:
            parsed.signingSecret || process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
          adminPasswordHash: parsed.adminPasswordHash,
          users: parsed.users.map(normalizeUser),
          enquiries: parsed.enquiries.map(normalizeEnquiry),
          files: Array.isArray(parsed.files) ? parsed.files : [],
          ratings: Array.isArray(parsed.ratings) ? parsed.ratings : [],
          recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
          notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
          securityLogs: Array.isArray(parsed.securityLogs) ? parsed.securityLogs : [],
          backups: Array.isArray(parsed.backups) ? parsed.backups : [],
          cms: {
            serviceOverrides:
              parsed.cms && typeof parsed.cms.serviceOverrides === 'object'
                ? parsed.cms.serviceOverrides
                : {},
            customPortfolio:
              parsed.cms && Array.isArray(parsed.cms.customPortfolio)
                ? parsed.cms.customPortfolio
                : [],
          },
        };
        return normalized;
      }
    }
  } catch {
    // Fallback to initial store
  }
  const initial = createInitialStore();
  saveStore(initial);
  return initial;
}

function signToken(payload: { sub: string; role: string; exp: number }, secret: string): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(
  token: string,
  secret: string
): { sub: string; role: string; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      sub: string;
      role: string;
      exp: number;
    };
    if (!parsed || typeof parsed.sub !== 'string' || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function sanitizeUser(user: UserRecord) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phoneNumber: user.phoneNumber || '',
    organization: user.organization,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
  };
}

function sanitizeFileMeta(file: StoredFileRecord) {
  return {
    id: file.id,
    originalName: file.originalName,
    mimeType: file.mimeType,
    sizeBytes: file.sizeBytes,
    category: file.category,
    scanStatus: file.scanStatus,
    createdAt: file.createdAt,
  };
}

function hydrateEnquiryForResponse(enquiry: EnquiryRecord, store: StoreData) {
  const fileMap = new Map(store.files.map((f) => [f.id, f]));
  const attachmentFiles = enquiry.attachmentFileIds
    .map((id) => fileMap.get(id))
    .filter((f): f is StoredFileRecord => Boolean(f))
    .map(sanitizeFileMeta);

  const deliverables = enquiry.deliverables.map((d) => ({
    ...d,
    fileMeta: d.fileId && fileMap.get(d.fileId) ? sanitizeFileMeta(fileMap.get(d.fileId)!) : null,
  }));

  const { guestUploadTokenHash: _h, guestUploadTokenExp: _e, ...safeEnquiry } = enquiry;
  return {
    ...safeEnquiry,
    attachmentFiles,
    deliverables,
  };
}

function computeRatingSummary(ratings: RatingRecord[]) {
  const total = ratings.length;
  if (total === 0) {
    return {
      totalReviews: 0,
      averageOverall: 0,
      averageServiceQuality: 0,
      averageSatisfaction: 0,
      averageCommunication: 0,
      averageDeliveryTime: 0,
    };
  }
  const avg = (fn: (r: RatingRecord) => number) =>
    Number((ratings.reduce((acc, r) => acc + fn(r), 0) / total).toFixed(2));
  return {
    totalReviews: total,
    averageOverall: avg((r) => r.overallRating),
    averageServiceQuality: avg((r) => r.serviceQualityRating),
    averageSatisfaction: avg((r) => r.satisfactionRating),
    averageCommunication: avg((r) => r.communicationRating),
    averageDeliveryTime: avg((r) => r.deliveryTimeRating),
  };
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/[^0-9]/g, '');
  return digits.length >= 7 && digits.length <= 16;
}

function isValidRatingScore(val: unknown): val is number {
  return typeof val === 'number' && Number.isInteger(val) && val >= 1 && val <= 5;
}

function getBaseUrl(req: Request): string {
  if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
    return process.env.APP_URL.replace(/\/+$/, '');
  }
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
  const host = req.headers['x-forwarded-host'] || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

function setSessionCookie(res: Response, token: string): void {
  const maxAgeSec = 7 * 86400;
  res.setHeader(
    'Set-Cookie',
    `tequnora_session=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    'tequnora_session=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned'
  );
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  const store = loadStore();
  const compressor = new VideoCompressorManager(
    STORAGE_ROOT,
    path.join(__dirname, 'public', 'assets')
  );
  const emailService = new EmailDeliveryService(STORAGE_ROOT, OFFICIAL_EMAIL);

  function addSecurityLog(
    eventType: string,
    severity: SecurityLogRecord['severity'],
    detail: string,
    req?: Request,
    actorEmail?: string
  ) {
    store.securityLogs.unshift({
      id: `sec_${crypto.randomUUID().slice(0, 8)}`,
      eventType,
      severity,
      actorEmail,
      ipAddress: req ? req.ip || req.socket.remoteAddress || 'unknown' : undefined,
      detail,
      createdAt: new Date().toISOString(),
    });
    store.securityLogs = store.securityLogs.slice(0, 200);
  }

  function addNotification(params: {
    userId: string | null;
    targetRole?: 'client' | 'admin';
    enquiryId?: string;
    title: string;
    message: string;
    category: NotificationRecord['category'];
  }) {
    store.notifications.unshift({
      id: `notif_${crypto.randomUUID().slice(0, 8)}`,
      userId: params.userId,
      targetRole: params.targetRole,
      enquiryId: params.enquiryId,
      title: params.title,
      message: params.message,
      category: params.category,
      read: false,
      createdAt: new Date().toISOString(),
    });
    store.notifications = store.notifications.slice(0, 500);
  }

  // Initial startup backup & periodic 6-hour backup
  if (store.backups.length === 0) {
    createBackupSnapshot(store, 'Startup baseline backup');
  }
  setInterval(() => {
    try {
      createBackupSnapshot(store, 'Scheduled 6-hour automated backup');
    } catch (err) {
      console.error('Scheduled backup failed:', err);
    }
  }, 6 * 60 * 60 * 1000).unref();

  // Sliding-window rate limiter per IP + bucket
  const rateBuckets = new Map<string, number[]>();
  function checkRateLimit(bucket: string, limit: number, windowMs: number) {
    return (req: Request, res: Response, next: NextFunction) => {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      const key = `${bucket}:${clientIp}`;
      const now = Date.now();
      const cutoff = now - windowMs;
      const timestamps = (rateBuckets.get(key) || []).filter((ts) => ts > cutoff);
      if (timestamps.length >= limit) {
        addSecurityLog('RATE_LIMIT_TRIGGERED', 'warning', `Rate limit exceeded on bucket ${bucket}`, req);
        saveStore(store);
        res.status(429).json({
          error: 'Too many requests in a short window. Please pause briefly and try again.',
        });
        return;
      }
      timestamps.push(now);
      rateBuckets.set(key, timestamps);
      if (rateBuckets.size > 2000) {
        for (const [k, list] of rateBuckets.entries()) {
          if (list.every((ts) => ts <= cutoff)) {
            rateBuckets.delete(k);
          }
        }
      }
      next();
    };
  }

  // HTTP security & cache headers
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    if (req.path.startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-store');
    } else if (req.path.startsWith('/assets/')) {
      res.setHeader('Cache-Control', 'public, max-age=86400');
    }
    next();
  });

  function extractToken(req: Request): { token: string | null; viaCookie: boolean } {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      return { token: authHeader.slice(7).trim(), viaCookie: false };
    }
    const cookieHeader = req.headers.cookie;
    if (cookieHeader) {
      const cookies = cookieHeader.split(';').map((c) => c.trim());
      for (const item of cookies) {
        if (item.startsWith('tequnora_session=')) {
          const val = decodeURIComponent(item.slice('tequnora_session='.length));
          if (val) return { token: val, viaCookie: true };
        }
      }
    }
    return { token: null, viaCookie: false };
  }

  function attachAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
    const { token, viaCookie } = extractToken(req);
    if (token) {
      const payload = verifyToken(token, store.signingSecret);
      if (payload) {
        const user = store.users.find((u) => u.id === payload.sub);
        if (user && user.status === 'active') {
          req.authUser = user;
          req.authViaCookie = viaCookie;
        }
      }
    }
    next();
  }

  function verifyCookieCsrf(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    const method = req.method.toUpperCase();
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      next();
      return;
    }
    if (!req.authViaCookie) {
      next();
      return;
    }
    const xRequestedWith = req.get('x-requested-with');
    if (xRequestedWith === 'TEQUNORA-Web') {
      next();
      return;
    }
    const originHeader = req.get('origin');
    const expectedHost = (req.get('x-forwarded-host') || req.get('host') || '').toLowerCase();
    if (originHeader && expectedHost) {
      try {
        const originHost = new URL(originHeader).host.toLowerCase();
        if (originHost === expectedHost) {
          next();
          return;
        }
      } catch {
        // Invalid origin falls through
      }
    }
    res.status(403).json({ error: 'Cross-origin cookie request verification failed.' });
  }

  app.use(attachAuth);
  app.use('/api', verifyCookieCsrf);

  // Multer configuration using quarantine directory
  const quarantineUpload = multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, QUARANTINE_DIR),
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname || '').toLowerCase().slice(0, 16);
        cb(null, `${crypto.randomUUID()}${ext}`);
      },
    }),
    limits: {
      fileSize: MAX_UPLOAD_BYTES,
      files: MAX_UPLOAD_FILES,
    },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      if (!ext || BLOCKED_EXTENSIONS.has(ext) || !ALLOWED_EXTENSION_MAP[ext]) {
        cb(
          new Error(
            `File type "${ext || 'unknown'}" is not permitted. Supported: images, videos, audio, PDFs, Office docs, TXT/CSV, and ZIP archives.`
          )
        );
        return;
      }
      cb(null, true);
    },
  });

  function runMultipartUpload(fieldName: string, maxCount: number) {
    const mw = quarantineUpload.array(fieldName, maxCount);
    return (req: Request, res: Response, next: NextFunction) => {
      mw(req, res, (err: unknown) => {
        if (err) {
          if (err instanceof multer.MulterError) {
            if (err.code === 'LIMIT_FILE_SIZE') {
              res.status(400).json({ error: 'Each file must be 50 MB or smaller.' });
              return;
            }
            if (err.code === 'LIMIT_FILE_COUNT') {
              res.status(400).json({ error: `Maximum ${maxCount} files can be uploaded at once.` });
              return;
            }
            res.status(400).json({ error: err.message });
            return;
          }
          res.status(400).json({
            error: err instanceof Error ? err.message : 'File upload validation failed.',
          });
          return;
        }
        next();
      });
    };
  }

  async function finalizeQuarantinedFiles(
    uploadedFiles: Express.Multer.File[],
    kind: StoredFileRecord['kind'],
    enquiryId: string,
    uploadedByUserId: string | null,
    uploadedByName: string,
    req: Request
  ): Promise<{ accepted: StoredFileRecord[]; rejected: string[] }> {
    const targetDir = getFileDirectory(kind);
    const accepted: StoredFileRecord[] = [];
    const rejected: string[] = [];

    for (const f of uploadedFiles) {
      const ext = path.extname(f.originalname || '').toLowerCase();
      const spec = ALLOWED_EXTENSION_MAP[ext];
      if (!spec) {
        try {
          fs.unlinkSync(f.path);
        } catch {}
        rejected.push(`${f.originalname}: unsupported file format`);
        continue;
      }

      const inspection = inspectFileSignature(f.path, ext);
      if (!inspection.ok) {
        try {
          fs.unlinkSync(f.path);
        } catch {}
        addSecurityLog(
          'MALICIOUS_OR_INVALID_UPLOAD_BLOCKED',
          'warning',
          `Blocked upload "${f.originalname}": ${inspection.reason}`,
          req,
          uploadedByName
        );
        rejected.push(`${f.originalname}: ${inspection.reason}`);
        continue;
      }

      const sha256 = await computeFileSha256(f.path);
      const storedName = `${crypto.randomUUID()}${ext}`;
      const finalPath = resolveConfinedPath(targetDir, storedName);
      if (!finalPath) {
        try {
          fs.unlinkSync(f.path);
        } catch {}
        rejected.push(`${f.originalname}: storage path validation failed`);
        continue;
      }

      fs.renameSync(f.path, finalPath);

      const record: StoredFileRecord = {
        id: `fil_${crypto.randomUUID().slice(0, 10)}`,
        kind,
        enquiryId,
        originalName: safeDownloadFilename(f.originalname),
        storedName,
        mimeType: f.mimetype || spec.mimes[0] || 'application/octet-stream',
        sizeBytes: f.size,
        sha256,
        category: spec.category,
        uploadedByUserId,
        uploadedByName,
        scanStatus: 'Verified (extension, MIME & binary signature checked)',
        createdAt: new Date().toISOString(),
      };
      store.files.push(record);
      accepted.push(record);
    }

    return { accepted, rejected };
  }

  function verifyAdminCredential(passcode: string): boolean {
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    if (envPass) {
      return timingSafeComparePlain(passcode, envPass);
    }
    if (store.adminPasswordHash) {
      return verifyPassword(passcode, store.adminPasswordHash);
    }
    return false;
  }

  function getOrEnsureAdminUser(): UserRecord {
    let admin = store.users.find((u) => u.id === 'usr_admin_demo' || u.role === 'admin');
    if (!admin) {
      admin = {
        id: 'usr_admin_demo',
        name: 'TEQUNORA Operations Lead',
        email: 'admin@tequnora.platform',
        phoneNumber: OFFICIAL_WHATSAPP,
        organization: 'TEQUNORA MEDIA',
        role: 'admin',
        status: 'active',
        passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      store.users.push(admin);
      saveStore(store);
    }
    return admin;
  }

  function userCanAccessEnquiry(user: UserRecord, enquiry: EnquiryRecord): boolean {
    if (user.role === 'admin') return true;
    return enquiry.userId === user.id;
  }

  app.get('/robots.txt', (req: Request, res: Response) => {
    const baseUrl = getBaseUrl(req);
    res
      .type('text/plain')
      .send(`User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${baseUrl}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const baseUrl = getBaseUrl(req);
    const paths = [
      '/',
      '/services',
      '/portfolio',
      '/workflow',
      '/faq',
      '/contact',
      ...SERVICE_SLUGS.map((slug) => `/services/${slug}`),
    ];
    const lastmod = new Date().toISOString().split('T')[0];
    const urlsXml = paths
      .map(
        (routePath) =>
          `  <url>\n    <loc>${baseUrl}${routePath}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>weekly</changefreq>\n  </url>`
      )
      .join('\n');

    res
      .type('application/xml')
      .send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`
      );
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    const emailStatus = emailService.getProviderStatus();
    res.json({
      ok: true,
      platform: 'TEQUNORA MEDIA',
      smtpConfigured: isSmtpConfigured(),
      emailConfigured: emailStatus.configured,
      emailProvider: emailStatus.activeProvider,
      officialEmail: OFFICIAL_EMAIL,
      whatsappNumber: OFFICIAL_WHATSAPP,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/config/public', (_req: Request, res: Response) => {
    const emailStatus = emailService.getProviderStatus();
    res.json({
      companyName: 'TEQUNORA MEDIA',
      officialEmail: OFFICIAL_EMAIL,
      whatsappNumber: OFFICIAL_WHATSAPP,
      smtpConfigured: isSmtpConfigured(),
      emailConfigured: emailStatus.configured,
      emailProvider: emailStatus.activeProvider,
      maxUploadMb: Math.round(MAX_UPLOAD_BYTES / (1024 * 1024)),
      maxUploadFiles: MAX_UPLOAD_FILES,
    });
  });

  app.get('/api/auth/admin-status', (_req: Request, res: Response) => {
    const envConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
    const claimed = Boolean(store.adminPasswordHash);
    res.json({
      envConfigured,
      claimed,
      configured: envConfigured || claimed,
    });
  });

  app.post(
    '/api/auth/admin-claim',
    checkRateLimit('auth', 20, 60_000),
    (req: Request, res: Response) => {
      if (process.env.ADMIN_PASSCODE?.trim() || store.adminPasswordHash) {
        res.status(409).json({
          error: 'Administrator passcode is already configured. Please sign in with it.',
        });
        return;
      }
      const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
      if (passcode.length < 8 || passcode.length > 128) {
        res.status(400).json({
          error: 'Administrator passcode must be between 8 and 128 characters.',
        });
        return;
      }

      store.adminPasswordHash = hashPassword(passcode);
      const adminUser = getOrEnsureAdminUser();
      addSecurityLog('ADMIN_CLAIMED', 'info', 'Initial administrator passcode claimed.', req, adminUser.email);
      saveStore(store);

      const token = signToken(
        { sub: adminUser.id, role: adminUser.role, exp: Date.now() + 7 * 86400000 },
        store.signingSecret
      );
      setSessionCookie(res, token);
      res.status(201).json({ user: sanitizeUser(adminUser), token });
    }
  );

  app.post(
    '/api/auth/admin-login',
    checkRateLimit('auth', 25, 60_000),
    (req: Request, res: Response) => {
      const envConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
      if (!envConfigured && !store.adminPasswordHash) {
        res.status(403).json({
          error: 'Administrator passcode has not been claimed yet. Complete first-run setup first.',
        });
        return;
      }

      const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
      if (!passcode || !verifyAdminCredential(passcode)) {
        addSecurityLog('ADMIN_LOGIN_FAILED', 'warning', 'Invalid administrator passcode attempt.', req);
        saveStore(store);
        res.status(401).json({ error: 'Invalid administrator passcode.' });
        return;
      }

      const adminUser = getOrEnsureAdminUser();
      addSecurityLog('ADMIN_LOGIN_SUCCESS', 'info', 'Administrator signed into console.', req, adminUser.email);
      saveStore(store);

      const token = signToken(
        { sub: adminUser.id, role: adminUser.role, exp: Date.now() + 7 * 86400000 },
        store.signingSecret
      );
      setSessionCookie(res, token);
      res.json({ user: sanitizeUser(adminUser), token });
    }
  );

  app.get('/api/auth/me', (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    res.json({ user: sanitizeUser(req.authUser) });
  });

  app.post(
    '/api/auth/register',
    checkRateLimit('auth', 20, 60_000),
    (req: Request, res: Response) => {
      const { name, email, organization, phoneNumber, password } = req.body ?? {};
      const cleanName = typeof name === 'string' ? name.trim().slice(0, 120) : '';
      const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase().slice(0, 160) : '';
      const cleanOrg = typeof organization === 'string' ? organization.trim().slice(0, 120) : '';
      const cleanPhone = typeof phoneNumber === 'string' ? phoneNumber.trim().slice(0, 40) : '';
      const cleanPassword = typeof password === 'string' ? password : '';

      if (cleanName.length < 2) {
        res.status(400).json({ error: 'Please enter your full name (minimum 2 characters).' });
        return;
      }
      if (!isValidEmail(cleanEmail)) {
        res.status(400).json({ error: 'Please provide a valid email address.' });
        return;
      }
      if (cleanPhone && !isValidPhone(cleanPhone)) {
        res.status(400).json({ error: 'Please provide a valid phone number.' });
        return;
      }
      if (cleanPassword.length < 6 || cleanPassword.length > 128) {
        res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
        return;
      }
      if (store.users.some((u) => u.email === cleanEmail)) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const now = new Date().toISOString();
      const newUser: UserRecord = {
        id: `usr_${crypto.randomUUID().slice(0, 8)}`,
        name: cleanName,
        email: cleanEmail,
        phoneNumber: cleanPhone,
        organization: cleanOrg || 'Independent Creator',
        role: 'client',
        status: 'active',
        passwordHash: hashPassword(cleanPassword),
        createdAt: now,
        updatedAt: now,
      };

      store.users.push(newUser);
      addNotification({
        userId: newUser.id,
        targetRole: 'client',
        title: 'Welcome to TEQUNORA MEDIA',
        message:
          'Your client workspace is active. Submit requests, upload files, track milestones, and download completed deliverables anytime.',
        category: 'platform',
      });
      addSecurityLog('USER_REGISTERED', 'info', `New client account registered: ${cleanEmail}`, req, cleanEmail);
      saveStore(store);

      const token = signToken(
        { sub: newUser.id, role: newUser.role, exp: Date.now() + 7 * 86400000 },
        store.signingSecret
      );
      setSessionCookie(res, token);
      res.status(201).json({ user: sanitizeUser(newUser), token });
    }
  );

  app.post(
    '/api/auth/login',
    checkRateLimit('auth', 25, 60_000),
    (req: Request, res: Response) => {
      const { email, password } = req.body ?? {};
      const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
      const cleanPassword = typeof password === 'string' ? password : '';

      const user = store.users.find((u) => u.email === cleanEmail);
      if (!user) {
        addSecurityLog('CLIENT_LOGIN_FAILED', 'warning', `Unknown email login attempt: ${cleanEmail}`, req, cleanEmail);
        saveStore(store);
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      if (user.status === 'suspended') {
        res.status(403).json({
          error: `This account has been suspended. Please contact ${OFFICIAL_EMAIL} for assistance.`,
        });
        return;
      }

      if (user.role === 'admin') {
        if (!verifyAdminCredential(cleanPassword)) {
          addSecurityLog('ADMIN_LOGIN_FAILED', 'warning', 'Invalid admin password login attempt.', req, cleanEmail);
          saveStore(store);
          res.status(401).json({ error: 'Invalid administrator credentials.' });
          return;
        }
      } else if (!verifyPassword(cleanPassword, user.passwordHash)) {
        addSecurityLog('CLIENT_LOGIN_FAILED', 'warning', `Invalid password attempt for ${cleanEmail}`, req, cleanEmail);
        saveStore(store);
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      addSecurityLog('USER_LOGIN_SUCCESS', 'info', `Signed in: ${cleanEmail}`, req, cleanEmail);
      saveStore(store);

      const token = signToken(
        { sub: user.id, role: user.role, exp: Date.now() + 7 * 86400000 },
        store.signingSecret
      );
      setSessionCookie(res, token);
      res.json({ user: sanitizeUser(user), token });
    }
  );

  app.post(
    '/api/auth/demo',
    checkRateLimit('auth', 25, 60_000),
    (req: Request, res: Response) => {
      if (req.body?.role === 'admin') {
        res.status(403).json({
          error:
            'Administrator console requires verified administrator authentication and cannot be bypassed via preview mode.',
        });
        return;
      }
      const user = store.users.find((u) => u.id === 'usr_client_demo');
      if (!user) {
        res.status(404).json({ error: 'Client preview profile unavailable.' });
        return;
      }
      const token = signToken(
        { sub: user.id, role: user.role, exp: Date.now() + 7 * 86400000 },
        store.signingSecret
      );
      setSessionCookie(res, token);
      res.json({ user: sanitizeUser(user), token });
    }
  );

  app.post('/api/auth/logout', (_req: Request, res: Response) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  app.patch('/api/auth/profile', (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const { name, organization, phoneNumber, currentPassword, newPassword } = req.body ?? {};
    const user = store.users.find((u) => u.id === req.authUser?.id);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    if (typeof name === 'string') {
      const cleanName = name.trim().slice(0, 120);
      if (cleanName.length < 2) {
        res.status(400).json({ error: 'Full name must be at least 2 characters.' });
        return;
      }
      user.name = cleanName;
    }
    if (typeof organization === 'string') {
      user.organization = organization.trim().slice(0, 120) || 'Independent Client';
    }
    if (typeof phoneNumber === 'string') {
      const cleanPhone = phoneNumber.trim().slice(0, 40);
      if (cleanPhone && !isValidPhone(cleanPhone)) {
        res.status(400).json({ error: 'Please provide a valid phone number.' });
        return;
      }
      user.phoneNumber = cleanPhone;
    }
    if (typeof newPassword === 'string' && newPassword.length > 0) {
      if (user.role === 'admin') {
        res.status(400).json({ error: 'Administrator passcode is managed via ADMIN_PASSCODE environment settings.' });
        return;
      }
      if (typeof currentPassword !== 'string' || !verifyPassword(currentPassword, user.passwordHash)) {
        res.status(400).json({ error: 'Current password is incorrect.' });
        return;
      }
      if (newPassword.length < 6 || newPassword.length > 128) {
        res.status(400).json({ error: 'New password must be between 6 and 128 characters.' });
        return;
      }
      user.passwordHash = hashPassword(newPassword);
      addSecurityLog('PASSWORD_UPDATED', 'info', 'Client updated account password.', req, user.email);
    }

    user.updatedAt = new Date().toISOString();
    saveStore(store);
    res.json({ user: sanitizeUser(user) });
  });

  // Public project status tracker (requires matching referenceCode + clientEmail)
  app.post(
    '/api/enquiries/track',
    checkRateLimit('track', 20, 60_000),
    (req: Request, res: Response) => {
      const ref = typeof req.body?.referenceCode === 'string' ? req.body.referenceCode.trim().toUpperCase() : '';
      const email = typeof req.body?.clientEmail === 'string' ? req.body.clientEmail.trim().toLowerCase() : '';

      if (!ref || !isValidEmail(email)) {
        res.status(400).json({ error: 'Enter both your Project Reference Code and Email Address.' });
        return;
      }

      const match = store.enquiries.find(
        (e) => e.referenceCode.toUpperCase() === ref && e.clientEmail.toLowerCase() === email
      );
      if (!match) {
        res.status(404).json({
          error: 'No project matched that Reference Code and Email Address combination.',
        });
        return;
      }

      res.json({
        project: {
          referenceCode: match.referenceCode,
          projectTitle: match.projectTitle,
          serviceRequested: match.serviceRequested,
          status: match.status,
          assignedTo: match.assignedTo,
          progressNotes: match.progressNotes,
          preferredCompletionDate: match.preferredCompletionDate,
          deliverablesCount: match.deliverables.length,
          attachmentCount: match.attachmentFileIds.length,
          completedAt: match.completedAt,
          deliveredAt: match.deliveredAt,
          updatedAt: match.updatedAt,
          requiresSignInForDownloads: match.deliverables.length > 0,
        },
      });
    }
  );

  app.get('/api/enquiries', (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required to access workspace projects.' });
      return;
    }
    const baseItems =
      req.authUser.role === 'admin'
        ? store.enquiries
        : store.enquiries.filter((e) => e.userId === req.authUser?.id);

    const statusParam = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const serviceParam = typeof req.query.service === 'string' ? req.query.service.trim().toLowerCase() : '';
    const qParam = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
    const offset = Math.max(Number(req.query.offset) || 0, 0);

    const filtered = baseItems.filter((item) => {
      if (statusParam && statusParam !== 'All' && item.status !== statusParam) {
        return false;
      }
      if (
        serviceParam &&
        serviceParam !== 'all' &&
        !item.serviceRequested.toLowerCase().includes(serviceParam)
      ) {
        return false;
      }
      if (qParam) {
        const matched =
          item.referenceCode.toLowerCase().includes(qParam) ||
          item.clientName.toLowerCase().includes(qParam) ||
          item.organization.toLowerCase().includes(qParam) ||
          item.projectTitle.toLowerCase().includes(qParam) ||
          item.objective.toLowerCase().includes(qParam);
        if (!matched) return false;
      }
      return true;
    });

    const pageItems = filtered
      .slice(offset, offset + limit)
      .map((item) => hydrateEnquiryForResponse(item, store));

    res.json({
      enquiries: pageItems,
      totalCount: filtered.length,
      limit,
      offset,
      stats: {
        total: baseItems.length,
        inProgress: baseItems.filter(
          (e) =>
            e.status === 'Under Review' ||
            e.status === 'In Progress' ||
            e.status === 'Revision in Progress'
        ).length,
        reviewReady: baseItems.filter((e) => e.status === 'Awaiting Client Feedback').length,
        completedOrDelivered: baseItems.filter(
          (e) => e.status === 'Completed' || e.status === 'Delivered'
        ).length,
      },
    });
  });

  app.post(
    '/api/enquiries',
    checkRateLimit('enquiries', 15, 60_000),
    async (req: AuthenticatedRequest, res: Response) => {
      const body = req.body ?? {};
      const clientName = typeof body.clientName === 'string' ? body.clientName.trim().slice(0, 160) : '';
      const clientEmail =
        typeof body.clientEmail === 'string' ? body.clientEmail.trim().toLowerCase().slice(0, 160) : '';
      const phoneNumber = typeof body.phoneNumber === 'string' ? body.phoneNumber.trim().slice(0, 40) : '';
      const organization =
        typeof body.organization === 'string'
          ? body.organization.trim().slice(0, 160) || 'Independent Client'
          : 'Independent Client';
      const serviceRequested =
        typeof body.serviceRequested === 'string' ? body.serviceRequested.trim().slice(0, 160) : '';
      const projectTitle = typeof body.projectTitle === 'string' ? body.projectTitle.trim().slice(0, 180) : '';
      const rawDescription =
        typeof body.projectDescription === 'string'
          ? body.projectDescription.trim().slice(0, 3000)
          : typeof body.objective === 'string'
            ? body.objective.trim().slice(0, 3000)
            : '';
      const expectedBudget =
        typeof body.expectedBudget === 'string' ? body.expectedBudget.trim().slice(0, 120) : '';
      const preferredCompletionDate =
        typeof body.preferredCompletionDate === 'string'
          ? body.preferredCompletionDate.trim().slice(0, 40)
          : '';
      const additionalRequirements =
        typeof body.additionalRequirements === 'string'
          ? body.additionalRequirements.trim().slice(0, 1500)
          : typeof body.requirements === 'string'
            ? body.requirements.trim().slice(0, 1500)
            : '';
      const projectLink = typeof body.projectLink === 'string' ? body.projectLink.trim().slice(0, 500) : '';
      const privacyConsent = body.privacyConsent === true;
      const idempotencyKey =
        typeof body.idempotencyKey === 'string' ? body.idempotencyKey.trim().slice(0, 120) : '';
      const priority =
        body.priority === 'Enterprise' || body.priority === 'Priority' ? body.priority : 'Standard';
      const attachedFiles = Array.isArray(body.attachedFiles)
        ? body.attachedFiles
            .filter((f: unknown): f is string => typeof f === 'string' && f.trim().length > 0)
            .map((f: string) => f.trim().slice(0, 160))
            .slice(0, 12)
        : [];
      const serviceCategories = Array.isArray(body.serviceCategories)
        ? body.serviceCategories
            .filter((c: unknown): c is string => typeof c === 'string')
            .map((c: string) => c.trim().slice(0, 12))
            .slice(0, 14)
        : [];
      const liveUiModules = Array.isArray(body.liveUiModules)
        ? body.liveUiModules
            .filter((m: unknown): m is string => typeof m === 'string')
            .map((m: string) => m.trim().slice(0, 60))
            .slice(0, 12)
        : [];

      if (clientName.length < 2) {
        res.status(400).json({ error: 'Client full name is required (minimum 2 characters).' });
        return;
      }
      if (!isValidEmail(clientEmail)) {
        res.status(400).json({ error: 'A valid client email address is required.' });
        return;
      }
      if (!isValidPhone(phoneNumber)) {
        res.status(400).json({ error: 'A valid contact phone or WhatsApp number is required.' });
        return;
      }
      if (serviceRequested.length < 2) {
        res.status(400).json({ error: 'Please choose the service requested.' });
        return;
      }
      if (projectTitle.length < 3) {
        res.status(400).json({ error: 'Please enter a concise project title (minimum 3 characters).' });
        return;
      }
      if (rawDescription.length < 10) {
        res.status(400).json({
          error: 'Please provide a project description (minimum 10 characters).',
        });
        return;
      }
      if (!preferredCompletionDate) {
        res.status(400).json({ error: 'Please select a preferred completion date.' });
        return;
      }
      if (projectLink && !isSafeHttpUrl(projectLink)) {
        res.status(400).json({
          error: 'Reference website URL must start with https:// or http://.',
        });
        return;
      }
      if (!privacyConsent) {
        res.status(400).json({
          error: 'Please confirm the Privacy & Data Protection notice before submitting your inquiry.',
        });
        return;
      }

      if (idempotencyKey) {
        const existingByKey = store.enquiries.find((e) => e.idempotencyKey === idempotencyKey);
        if (existingByKey) {
          res.status(409).json({
            error: `Duplicate submission blocked. This inquiry was already recorded as ${existingByKey.referenceCode}.`,
            referenceCode: existingByKey.referenceCode,
          });
          return;
        }
      }

      const tenMinutesAgo = Date.now() - 10 * 60 * 1000;
      const recentDuplicate = store.enquiries.find(
        (e) =>
          e.clientEmail === clientEmail &&
          e.projectTitle.toLowerCase() === projectTitle.toLowerCase() &&
          e.serviceRequested.toLowerCase() === serviceRequested.toLowerCase() &&
          new Date(e.createdAt).getTime() >= tenMinutesAgo
      );
      if (recentDuplicate) {
        res.status(409).json({
          error: `A matching inquiry for "${projectTitle}" was already submitted recently (Reference: ${recentDuplicate.referenceCode}).`,
          referenceCode: recentDuplicate.referenceCode,
        });
        return;
      }

      const now = new Date().toISOString();
      const refNum = Math.floor(200 + Math.random() * 799);
      const rawUploadToken = crypto.randomBytes(24).toString('hex');
      const uploadTokenHash = crypto.createHash('sha256').update(rawUploadToken).digest('hex');

      const created: EnquiryRecord = {
        id: `enq_${crypto.randomUUID().slice(0, 8)}`,
        referenceCode: `TEQ-2030-${refNum}`,
        idempotencyKey: idempotencyKey || undefined,
        userId: req.authUser ? req.authUser.id : null,
        clientName,
        clientEmail,
        phoneNumber,
        organization,
        serviceRequested,
        projectTitle,
        projectDescription: rawDescription,
        expectedBudget,
        preferredCompletionDate,
        additionalRequirements,
        projectLink: projectLink || 'New Build / Greenfield Project',
        objective: `${projectTitle} — ${rawDescription}`,
        attachedFiles,
        attachmentFileIds: [],
        deliverables: [],
        revisions: [],
        requirements: additionalRequirements || 'Standard TEQUNORA assessment & responsive optimization.',
        serviceCategories,
        liveUiModules,
        status: 'Request Received',
        priority,
        assignedTo: 'TEQUNORA Intake Desk',
        progressNotes: 'Request received and queued for review.',
        privacyConsentAt: now,
        emailDispatchStatus: 'not_configured',
        emailDispatchNote: '',
        guestUploadTokenHash: uploadTokenHash,
        guestUploadTokenExp: Date.now() + 15 * 60 * 1000,
        createdAt: now,
        updatedAt: now,
      };

      const dispatchResult = await sendTransactionalEmail({
        to: OFFICIAL_EMAIL,
        replyTo: clientEmail,
        subject: `[TEQUNORA Inquiry ${created.referenceCode}] ${created.serviceRequested} — ${created.projectTitle}`,
        text: [
          `New Client Service Request (${created.referenceCode})`,
          `Client Name: ${created.clientName}`,
          `Email: ${created.clientEmail}`,
          `Phone: ${created.phoneNumber}`,
          `Organization: ${created.organization}`,
          `Service Requested: ${created.serviceRequested}`,
          `Project Title: ${created.projectTitle}`,
          `Expected Budget: ${created.expectedBudget || 'Not specified'}`,
          `Preferred Completion Date: ${created.preferredCompletionDate}`,
          `Priority: ${created.priority}`,
          `Project Link: ${created.projectLink}`,
          '',
          'Project Description:',
          created.projectDescription,
          '',
          'Additional Requirements:',
          created.additionalRequirements || 'None specified',
        ].join('\n'),
      });
      created.emailDispatchStatus = dispatchResult.status;
      created.emailDispatchNote = dispatchResult.note;

      // Also notify client via SMTP if configured
      if (isSmtpConfigured()) {
        await sendTransactionalEmail({
          to: clientEmail,
          subject: `TEQUNORA MEDIA Received Your Request (${created.referenceCode})`,
          text: `Hello ${created.clientName},\n\nThank you for submitting "${created.projectTitle}" (${created.serviceRequested}).\nYour tracking reference code is ${created.referenceCode}.\n\nOur team will review your brief and respond shortly.\n\nTEQUNORA MEDIA\n${OFFICIAL_EMAIL} | ${OFFICIAL_WHATSAPP}`,
        });
      }

      store.enquiries.unshift(created);
      if (req.authUser) {
        addNotification({
          userId: req.authUser.id,
          targetRole: 'client',
          enquiryId: created.id,
          title: `Service Request ${created.referenceCode} Received`,
          message: `We received "${created.projectTitle}" (${created.serviceRequested}).`,
          category: 'project',
        });
      }
      addNotification({
        userId: null,
        targetRole: 'admin',
        enquiryId: created.id,
        title: `New Service Request ${created.referenceCode}`,
        message: `${created.clientName} (${created.organization}) requested ${created.serviceRequested}.`,
        category: 'project',
      });
      saveStore(store);

      res.status(201).json({
        enquiry: hydrateEnquiryForResponse(created, store),
        uploadToken: rawUploadToken,
      });
    }
  );

  // Real multipart file upload for supporting materials on a service request
  app.post(
    '/api/enquiries/:id/files',
    checkRateLimit('uploads', 25, 60_000),
    runMultipartUpload('files', MAX_UPLOAD_FILES),
    async (req: AuthenticatedRequest, res: Response) => {
      const files = (req.files as Express.Multer.File[]) || [];
      const cleanupTemp = () => {
        for (const f of files) {
          try {
            if (fs.existsSync(f.path)) fs.unlinkSync(f.path);
          } catch {}
        }
      };

      const enquiry = store.enquiries.find((e) => e.id === req.params.id);
      if (!enquiry) {
        cleanupTemp();
        res.status(404).json({ error: 'Service request not found.' });
        return;
      }

      let authorized = false;
      if (req.authUser && userCanAccessEnquiry(req.authUser, enquiry)) {
        authorized = true;
      } else {
        const uploadToken = req.get('x-upload-token') || '';
        if (
          uploadToken &&
          enquiry.guestUploadTokenHash &&
          enquiry.guestUploadTokenExp &&
          Date.now() <= enquiry.guestUploadTokenExp
        ) {
          const presentedHash = crypto.createHash('sha256').update(uploadToken).digest('hex');
          if (timingSafeComparePlain(presentedHash, enquiry.guestUploadTokenHash)) {
            authorized = true;
          }
        }
      }

      if (!authorized) {
        cleanupTemp();
        res.status(403).json({ error: 'Not authorized to upload files to this service request.' });
        return;
      }

      if (files.length === 0) {
        res.status(400).json({ error: 'Please select at least one valid file to upload.' });
        return;
      }

      const actorName = req.authUser ? req.authUser.name : enquiry.clientName;
      const { accepted, rejected } = await finalizeQuarantinedFiles(
        files,
        'request_attachment',
        enquiry.id,
        req.authUser ? req.authUser.id : enquiry.userId,
        actorName,
        req
      );

      for (const rec of accepted) {
        enquiry.attachmentFileIds.push(rec.id);
        if (!enquiry.attachedFiles.includes(rec.originalName)) {
          enquiry.attachedFiles.push(rec.originalName);
        }
      }
      enquiry.updatedAt = new Date().toISOString();

      if (accepted.length > 0) {
        addNotification({
          userId: null,
          targetRole: 'admin',
          enquiryId: enquiry.id,
          title: `${accepted.length} file(s) uploaded for ${enquiry.referenceCode}`,
          message: `${actorName} uploaded supporting files: ${accepted.map((a) => a.originalName).join(', ')}`,
          category: 'project',
        });
      }
      saveStore(store);

      res.status(accepted.length > 0 ? 201 : 400).json({
        uploaded: accepted.map(sanitizeFileMeta),
        rejected,
        enquiry: hydrateEnquiryForResponse(enquiry, store),
      });
    }
  );

  // Authorized file download
  app.get('/api/files/:fileId/download', (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Sign in required to download project files.' });
      return;
    }
    const fileRec = store.files.find((f) => f.id === req.params.fileId);
    if (!fileRec) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    const enquiry = store.enquiries.find((e) => e.id === fileRec.enquiryId);
    if (!enquiry || !userCanAccessEnquiry(req.authUser, enquiry)) {
      res.status(403).json({ error: 'Access denied to this file.' });
      return;
    }

    const baseDir = getFileDirectory(fileRec.kind);
    const resolved = resolveConfinedPath(baseDir, fileRec.storedName);
    if (!resolved || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Stored file missing on disk.' });
      return;
    }

    res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'");
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${safeDownloadFilename(fileRec.originalName)}"`
    );
    res.setHeader('Content-Type', fileRec.mimeType || 'application/octet-stream');
    fs.createReadStream(resolved).pipe(res);
  });

  // Authorized file inline preview (supports Range for video/audio)
  app.get('/api/files/:fileId/preview', (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Sign in required to preview files.' });
      return;
    }
    const fileRec = store.files.find((f) => f.id === req.params.fileId);
    if (!fileRec) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    const enquiry = store.enquiries.find((e) => e.id === fileRec.enquiryId);
    if (!enquiry || !userCanAccessEnquiry(req.authUser, enquiry)) {
      res.status(403).json({ error: 'Access denied to this file.' });
      return;
    }

    const baseDir = getFileDirectory(fileRec.kind);
    const resolved = resolveConfinedPath(baseDir, fileRec.storedName);
    if (!resolved || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Stored file missing on disk.' });
      return;
    }

    // Force attachment for SVG & ZIP to block script execution
    const ext = path.extname(fileRec.originalName).toLowerCase();
    if (ext === '.svg' || fileRec.category === 'archive') {
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${safeDownloadFilename(fileRec.originalName)}"`
      );
    } else {
      res.setHeader('Content-Disposition', 'inline');
    }

    res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'; media-src 'self'; img-src 'self'");
    res.setHeader('X-Content-Type-Options', 'nosniff');

    const stat = fs.statSync(resolved);
    const range = req.headers.range;
    if (range && (fileRec.category === 'video' || fileRec.category === 'audio')) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
      if (isNaN(start) || start >= stat.size || end >= stat.size || start > end) {
        res.status(416).setHeader('Content-Range', `bytes */${stat.size}`).end();
        return;
      }
      const chunkSize = end - start + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': fileRec.mimeType,
      });
      fs.createReadStream(resolved, { start, end }).pipe(res);
      return;
    }

    res.setHeader('Content-Length', stat.size);
    res.setHeader('Content-Type', fileRec.mimeType);
    fs.createReadStream(resolved).pipe(res);
  });

  // Admin: update enquiry status (8 statuses), assignedTo, or progressNotes
  app.patch('/api/enquiries/:id', async (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser || req.authUser.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required to update project status.' });
      return;
    }
    const { id } = req.params;
    const { status, progressNotes, assignedTo } = req.body ?? {};

    const item = store.enquiries.find((e) => e.id === id);
    if (!item) {
      res.status(404).json({ error: 'Project enquiry not found.' });
      return;
    }

    const previousStatus = item.status;

    if (status !== undefined) {
      if (!(PROJECT_STATUSES as readonly string[]).includes(status)) {
        res.status(400).json({ error: 'Invalid workflow status.' });
        return;
      }
      item.status = status as ProjectStatus;
      if (status === 'Completed' && !item.completedAt) {
        item.completedAt = new Date().toISOString();
      }
      if (status === 'Delivered') {
        if (!item.completedAt) item.completedAt = new Date().toISOString();
        item.deliveredAt = new Date().toISOString();
      }
    }

    if (typeof assignedTo === 'string') {
      item.assignedTo = assignedTo.trim().slice(0, 120) || 'TEQUNORA Production Team';
    }

    if (typeof progressNotes === 'string') {
      item.progressNotes = progressNotes.trim().slice(0, 2000);
    }

    item.updatedAt = new Date().toISOString();

    if (status !== undefined && status !== previousStatus) {
      const notifCategory: NotificationRecord['category'] =
        status === 'Completed' || status === 'Delivered' ? 'delivery' : 'project';

      if (item.userId) {
        addNotification({
          userId: item.userId,
          targetRole: 'client',
          enquiryId: item.id,
          title: `${item.referenceCode} status updated to ${status}`,
          message:
            item.progressNotes ||
            `TEQUNORA MEDIA updated "${item.projectTitle}" to "${status}".`,
          category: notifCategory,
        });
      }

      if (isSmtpConfigured() && isValidEmail(item.clientEmail)) {
        await sendTransactionalEmail({
          to: item.clientEmail,
          subject: `[TEQUNORA ${item.referenceCode}] Status Update: ${status}`,
          text: `Hello ${item.clientName},\n\nYour project "${item.projectTitle}" (${item.referenceCode}) has moved to status: ${status}.\n\nNotes: ${item.progressNotes || 'Updated in your TEQUNORA Client Portal.'}\n\nSign in to your Client Portal to view progress or download completed results.\n\nTEQUNORA MEDIA\n${OFFICIAL_EMAIL}`,
        });
      }
    }

    addSecurityLog(
      'PROJECT_UPDATED',
      'info',
      `Updated ${item.referenceCode} (status: ${item.status}, assigned: ${item.assignedTo})`,
      req,
      req.authUser.email
    );
    saveStore(store);

    res.json({ enquiry: hydrateEnquiryForResponse(item, store) });
  });

  // Admin: send explicit "Additional Information Required" request to client
  app.post('/api/enquiries/:id/request-info', async (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser || req.authUser.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required.' });
      return;
    }
    const item = store.enquiries.find((e) => e.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Project enquiry not found.' });
      return;
    }
    const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 1500) : '';
    if (message.length < 5) {
      res.status(400).json({ error: 'Please specify what additional information is needed.' });
      return;
    }

    item.progressNotes = `Additional information requested: ${message}`;
    item.status = 'Awaiting Client Feedback';
    item.updatedAt = new Date().toISOString();

    if (item.userId) {
      addNotification({
        userId: item.userId,
        targetRole: 'client',
        enquiryId: item.id,
        title: `Additional Information Needed (${item.referenceCode})`,
        message,
        category: 'project',
      });
    }

    if (isSmtpConfigured() && isValidEmail(item.clientEmail)) {
      await sendTransactionalEmail({
        to: item.clientEmail,
        subject: `[TEQUNORA ${item.referenceCode}] Additional Information Needed`,
        text: `Hello ${item.clientName},\n\nOur team needs a quick detail regarding "${item.projectTitle}" (${item.referenceCode}):\n\n${message}\n\nYou can upload files or reply through your Client Portal or WhatsApp (${OFFICIAL_WHATSAPP}).`,
      });
    }

    saveStore(store);
    res.json({ enquiry: hydrateEnquiryForResponse(item, store) });
  });

  // Admin: upload completed project deliverable (file and/or live URL)
  app.post(
    '/api/admin/enquiries/:id/deliverables',
    runMultipartUpload('file', 1),
    async (req: AuthenticatedRequest, res: Response) => {
      const files = (req.files as Express.Multer.File[]) || [];
      const cleanupTemp = () => {
        for (const f of files) {
          try {
            if (fs.existsSync(f.path)) fs.unlinkSync(f.path);
          } catch {}
        }
      };

      if (!req.authUser || req.authUser.role !== 'admin') {
        cleanupTemp();
        res.status(403).json({ error: 'Administrator privileges required to upload deliverables.' });
        return;
      }

      const item = store.enquiries.find((e) => e.id === req.params.id);
      if (!item) {
        cleanupTemp();
        res.status(404).json({ error: 'Project enquiry not found.' });
        return;
      }

      const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 160) : '';
      const description =
        typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 1000) : '';
      const deliveryInstructions =
        typeof req.body?.deliveryInstructions === 'string'
          ? req.body.deliveryInstructions.trim().slice(0, 1500)
          : '';
      const versionLabel =
        typeof req.body?.versionLabel === 'string' && req.body.versionLabel.trim()
          ? req.body.versionLabel.trim().slice(0, 40)
          : 'v1.0 Final';
      const rawExternalUrl =
        typeof req.body?.externalUrl === 'string' ? req.body.externalUrl.trim().slice(0, 500) : '';
      const requestedType = typeof req.body?.deliverableType === 'string' ? req.body.deliverableType : '';
      const targetStatus =
        req.body?.targetStatus === 'Completed' || req.body?.targetStatus === 'Delivered'
          ? req.body.targetStatus
          : 'Delivered';

      if (title.length < 2) {
        cleanupTemp();
        res.status(400).json({ error: 'Deliverable title is required (minimum 2 characters).' });
        return;
      }

      if (rawExternalUrl && !isSafeHttpUrl(rawExternalUrl)) {
        cleanupTemp();
        res.status(400).json({ error: 'External delivery link must begin with https:// or http://.' });
        return;
      }

      if (files.length === 0 && !rawExternalUrl) {
        res.status(400).json({
          error: 'Upload a completed project file or provide a live website/delivery URL.',
        });
        return;
      }

      let uploadedFileId: string | undefined;
      let inferredType: DeliverableRecord['deliverableType'] = 'website';

      if (files.length > 0) {
        const { accepted, rejected } = await finalizeQuarantinedFiles(
          files,
          'deliverable',
          item.id,
          req.authUser.id,
          req.authUser.name,
          req
        );
        if (accepted.length === 0) {
          res.status(400).json({ error: rejected[0] || 'Deliverable file failed security validation.' });
          return;
        }
        uploadedFileId = accepted[0].id;
        inferredType = accepted[0].category;
      }

      const validTypes: DeliverableRecord['deliverableType'][] = [
        'video',
        'image',
        'document',
        'audio',
        'website',
        'archive',
        'other',
      ];
      const finalType = validTypes.includes(requestedType as DeliverableRecord['deliverableType'])
        ? (requestedType as DeliverableRecord['deliverableType'])
        : inferredType;

      const now = new Date().toISOString();
      const deliverable: DeliverableRecord = {
        id: `del_${crypto.randomUUID().slice(0, 8)}`,
        enquiryId: item.id,
        title,
        description: description || 'Completed project deliverable uploaded by TEQUNORA MEDIA.',
        deliveryInstructions:
          deliveryInstructions ||
          'Use the Download button to save your final deliverable, or Preview it directly in your browser.',
        deliverableType: finalType,
        ...(uploadedFileId ? { fileId: uploadedFileId } : {}),
        ...(rawExternalUrl ? { externalUrl: rawExternalUrl } : {}),
        versionLabel,
        uploadedBy: req.authUser.name,
        createdAt: now,
      };

      item.deliverables.unshift(deliverable);
      item.status = targetStatus;
      if (!item.completedAt) item.completedAt = now;
      if (targetStatus === 'Delivered') item.deliveredAt = now;
      item.progressNotes = `Deliverable "${title}" uploaded and marked ${targetStatus}.`;
      item.updatedAt = now;

      if (item.userId) {
        addNotification({
          userId: item.userId,
          targetRole: 'client',
          enquiryId: item.id,
          title: `Your Results Are Ready: ${item.referenceCode}`,
          message: `Completed deliverable "${title}" for "${item.projectTitle}" is ready in your Delivery Centre.`,
          category: 'delivery',
        });
      }

      if (isSmtpConfigured() && isValidEmail(item.clientEmail)) {
        await sendTransactionalEmail({
          to: item.clientEmail,
          subject: `[TEQUNORA ${item.referenceCode}] Your Completed Results Are Ready`,
          text: `Hello ${item.clientName},\n\nGreat news! Your project "${item.projectTitle}" (${item.referenceCode}) is ${targetStatus}.\nDeliverable uploaded: ${title} (${versionLabel}).\n\nInstructions: ${deliverable.deliveryInstructions}\n\nLog in to your TEQUNORA Client Portal -> "My Completed Projects / Receive Your Results" to preview and download your files.\n\nTEQUNORA MEDIA\n${OFFICIAL_EMAIL}`,
        });
      }

      addSecurityLog(
        'DELIVERABLE_UPLOADED',
        'info',
        `Delivered "${title}" for ${item.referenceCode}`,
        req,
        req.authUser.email
      );
      saveStore(store);

      res.status(201).json({
        deliverable,
        enquiry: hydrateEnquiryForResponse(item, store),
      });
    }
  );

  // Admin: remove a deliverable
  app.delete(
    '/api/admin/enquiries/:id/deliverables/:deliverableId',
    (req: AuthenticatedRequest, res: Response) => {
      if (!req.authUser || req.authUser.role !== 'admin') {
        res.status(403).json({ error: 'Administrator privileges required.' });
        return;
      }
      const item = store.enquiries.find((e) => e.id === req.params.id);
      if (!item) {
        res.status(404).json({ error: 'Project enquiry not found.' });
        return;
      }
      const del = item.deliverables.find((d) => d.id === req.params.deliverableId);
      if (!del) {
        res.status(404).json({ error: 'Deliverable not found.' });
        return;
      }
      if (del.fileId) {
        const fRec = store.files.find((f) => f.id === del.fileId);
        if (fRec) {
          const resolved = resolveConfinedPath(DELIVERABLE_FILES_DIR, fRec.storedName);
          if (resolved && fs.existsSync(resolved)) {
            try {
              fs.unlinkSync(resolved);
            } catch {}
          }
          store.files = store.files.filter((f) => f.id !== del.fileId);
        }
      }
      item.deliverables = item.deliverables.filter((d) => d.id !== del.id);
      item.updatedAt = new Date().toISOString();
      saveStore(store);
      res.json({ enquiry: hydrateEnquiryForResponse(item, store) });
    }
  );

  // Client: submit revision request on an owned project
  app.post('/api/enquiries/:id/revisions', async (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required to request a revision.' });
      return;
    }
    const item = store.enquiries.find((e) => e.id === req.params.id);
    if (!item || !userCanAccessEnquiry(req.authUser, item)) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 2000) : '';
    if (message.length < 5) {
      res.status(400).json({ error: 'Please describe the revisions needed (minimum 5 characters).' });
      return;
    }

    const now = new Date().toISOString();
    const rev: RevisionRequestRecord = {
      id: `rev_${crypto.randomUUID().slice(0, 8)}`,
      enquiryId: item.id,
      userId: req.authUser.id,
      requestedByName: req.authUser.name,
      message,
      status: 'Open',
      createdAt: now,
      updatedAt: now,
    };

    item.revisions.unshift(rev);
    item.status = 'Revision in Progress';
    item.progressNotes = `Client revision requested: ${message}`;
    item.updatedAt = now;

    addNotification({
      userId: null,
      targetRole: 'admin',
      enquiryId: item.id,
      title: `Revision Requested for ${item.referenceCode}`,
      message: `${req.authUser.name} requested revisions: ${message}`,
      category: 'delivery',
    });
    addNotification({
      userId: req.authUser.id,
      targetRole: 'client',
      enquiryId: item.id,
      title: `Revision Request Logged (${item.referenceCode})`,
      message: 'Your revision request is now marked "Revision in Progress" and assigned to our team.',
      category: 'delivery',
    });

    if (isSmtpConfigured()) {
      await sendTransactionalEmail({
        to: OFFICIAL_EMAIL,
        replyTo: req.authUser.email,
        subject: `[TEQUNORA Revision ${item.referenceCode}] ${item.projectTitle}`,
        text: `Client ${req.authUser.name} (${req.authUser.email}) requested a revision for ${item.referenceCode}:\n\n${message}`,
      });
    }

    saveStore(store);
    res.status(201).json({ revision: rev, enquiry: hydrateEnquiryForResponse(item, store) });
  });

  // Admin: reply/resolve revision request
  app.patch('/api/enquiries/:id/revisions/:revId', (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser || req.authUser.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required.' });
      return;
    }
    const item = store.enquiries.find((e) => e.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    const rev = item.revisions.find((r) => r.id === req.params.revId);
    if (!rev) {
      res.status(404).json({ error: 'Revision request not found.' });
      return;
    }

    if (
      req.body?.status === 'Open' ||
      req.body?.status === 'In Progress' ||
      req.body?.status === 'Resolved'
    ) {
      rev.status = req.body.status;
    }
    if (typeof req.body?.adminReply === 'string') {
      rev.adminReply = req.body.adminReply.trim().slice(0, 1500);
    }
    rev.updatedAt = new Date().toISOString();
    item.updatedAt = rev.updatedAt;

    if (item.userId && rev.adminReply) {
      addNotification({
        userId: item.userId,
        targetRole: 'client',
        enquiryId: item.id,
        title: `Revision Update on ${item.referenceCode}`,
        message: rev.adminReply,
        category: 'delivery',
      });
    }

    saveStore(store);
    res.json({ revision: rev, enquiry: hydrateEnquiryForResponse(item, store) });
  });

  // Genuine Client Ratings & Satisfaction System
  app.get('/api/ratings', (_req: Request, res: Response) => {
    const summary = computeRatingSummary(store.ratings);
    res.json({
      summary,
      ratings: store.ratings.map(({ userId: _u, ...rest }) => rest),
    });
  });

  app.post(
    '/api/ratings',
    checkRateLimit('ratings', 15, 60_000),
    (req: AuthenticatedRequest, res: Response) => {
      if (!req.authUser) {
        res.status(401).json({ error: 'Please sign in to submit a verified service rating.' });
        return;
      }

      const body = req.body ?? {};
      const enquiryId = typeof body.enquiryId === 'string' ? body.enquiryId.trim() : '';
      const enquiry = store.enquiries.find((e) => e.id === enquiryId);

      if (!enquiry || !userCanAccessEnquiry(req.authUser, enquiry)) {
        res.status(404).json({ error: 'Matching completed project not found in your account.' });
        return;
      }

      if (enquiry.status !== 'Completed' && enquiry.status !== 'Delivered') {
        res.status(400).json({
          error: 'Ratings can only be submitted once your project has been marked Completed or Delivered.',
        });
        return;
      }

      const existing = store.ratings.find((r) => r.enquiryId === enquiry.id);
      if (existing && !enquiry.ratingRevisionAuthorized) {
        res.status(409).json({
          error:
            'You have already submitted a verified rating for this delivered project. Contact an administrator if an authorized revision is needed.',
        });
        return;
      }

      const {
        overallRating,
        serviceQualityRating,
        satisfactionRating,
        communicationRating,
        deliveryTimeRating,
        feedback,
        improvementSuggestions,
      } = body;

      if (
        !isValidRatingScore(overallRating) ||
        !isValidRatingScore(serviceQualityRating) ||
        !isValidRatingScore(satisfactionRating) ||
        !isValidRatingScore(communicationRating) ||
        !isValidRatingScore(deliveryTimeRating)
      ) {
        res.status(400).json({ error: 'All five rating categories must be between 1 and 5 stars.' });
        return;
      }

      const cleanFeedback = typeof feedback === 'string' ? feedback.trim().slice(0, 2000) : '';
      const cleanImprovements =
        typeof improvementSuggestions === 'string' ? improvementSuggestions.trim().slice(0, 1500) : '';

      if (cleanFeedback.length < 10) {
        res.status(400).json({ error: 'Please share written feedback (minimum 10 characters).' });
        return;
      }

      const now = new Date().toISOString();
      if (existing && enquiry.ratingRevisionAuthorized) {
        existing.overallRating = overallRating;
        existing.serviceQualityRating = serviceQualityRating;
        existing.satisfactionRating = satisfactionRating;
        existing.communicationRating = communicationRating;
        existing.deliveryTimeRating = deliveryTimeRating;
        existing.feedback = cleanFeedback;
        existing.improvementSuggestions = cleanImprovements;
        existing.revisionCount += 1;
        existing.updatedAt = now;
        enquiry.ratingRevisionAuthorized = false;

        addNotification({
          userId: null,
          targetRole: 'admin',
          enquiryId: enquiry.id,
          title: `Revised Rating Submitted (${enquiry.referenceCode})`,
          message: `${req.authUser.name} updated their rating to ${overallRating}/5 stars.`,
          category: 'rating',
        });
        saveStore(store);

        const { userId: _u, ...safeRating } = existing;
        res.json({ rating: safeRating, summary: computeRatingSummary(store.ratings) });
        return;
      }

      const created: RatingRecord = {
        id: `rat_${crypto.randomUUID().slice(0, 8)}`,
        enquiryId: enquiry.id,
        referenceCode: enquiry.referenceCode,
        serviceRequested: enquiry.serviceRequested,
        projectTitle: enquiry.projectTitle,
        userId: req.authUser.id,
        clientName: req.authUser.name,
        organization: req.authUser.organization,
        overallRating,
        serviceQualityRating,
        satisfactionRating,
        communicationRating,
        deliveryTimeRating,
        feedback: cleanFeedback,
        improvementSuggestions: cleanImprovements,
        revisionCount: 0,
        createdAt: now,
        updatedAt: now,
      };

      store.ratings.unshift(created);
      enquiry.ratingId = created.id;
      enquiry.ratingRevisionAuthorized = false;

      addNotification({
        userId: null,
        targetRole: 'admin',
        enquiryId: enquiry.id,
        title: `New ${overallRating}-Star Client Rating (${enquiry.referenceCode})`,
        message: `${req.authUser.name} rated "${enquiry.projectTitle}": "${cleanFeedback.slice(0, 90)}"`,
        category: 'rating',
      });
      saveStore(store);

      const { userId: _u, ...safeRating } = created;
      res.status(201).json({ rating: safeRating, summary: computeRatingSummary(store.ratings) });
    }
  );

  app.patch('/api/admin/ratings/:id/respond', (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser || req.authUser.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required.' });
      return;
    }
    const rating = store.ratings.find((r) => r.id === req.params.id);
    if (!rating) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    const responseText =
      typeof req.body?.adminResponse === 'string' ? req.body.adminResponse.trim().slice(0, 1500) : '';
    if (responseText.length < 3) {
      res.status(400).json({ error: 'Please write a response (minimum 3 characters).' });
      return;
    }
    rating.adminResponse = responseText;
    rating.adminRespondedAt = new Date().toISOString();
    rating.updatedAt = rating.adminRespondedAt;

    addNotification({
      userId: rating.userId,
      targetRole: 'client',
      enquiryId: rating.enquiryId,
      title: `TEQUNORA Responded to Your Review (${rating.referenceCode})`,
      message: responseText,
      category: 'rating',
    });
    saveStore(store);

    const { userId: _u, ...safeRating } = rating;
    res.json({ rating: safeRating });
  });

  app.post(
    '/api/admin/enquiries/:id/authorize-rating-revision',
    (req: AuthenticatedRequest, res: Response) => {
      if (!req.authUser || req.authUser.role !== 'admin') {
        res.status(403).json({ error: 'Administrator privileges required.' });
        return;
      }
      const enquiry = store.enquiries.find((e) => e.id === req.params.id);
      if (!enquiry) {
        res.status(404).json({ error: 'Project enquiry not found.' });
        return;
      }
      enquiry.ratingRevisionAuthorized = true;
      enquiry.updatedAt = new Date().toISOString();
      if (enquiry.userId) {
        addNotification({
          userId: enquiry.userId,
          targetRole: 'client',
          enquiryId: enquiry.id,
          title: `Rating Revision Enabled (${enquiry.referenceCode})`,
          message: 'An administrator authorized a rating update for this completed project.',
          category: 'rating',
        });
      }
      saveStore(store);
      res.json({ enquiry: hydrateEnquiryForResponse(enquiry, store) });
    }
  );

  // Client Recommendation & Suggestion Centre ("SHARE YOUR IDEAS AND RECOMMENDATIONS")
  app.get('/api/recommendations', (req: AuthenticatedRequest, res: Response) => {
    const isAdmin = req.authUser?.role === 'admin';
    const items = store.recommendations.map((rec) => ({
      id: rec.id,
      name: rec.name,
      ...(isAdmin ? { email: rec.email } : {}),
      category: rec.category,
      title: rec.title,
      message: rec.message,
      status: rec.status,
      adminResponse: rec.adminResponse,
      adminRespondedAt: rec.adminRespondedAt,
      createdAt: rec.createdAt,
      updatedAt: rec.updatedAt,
    }));
    res.json({ recommendations: items });
  });

  app.post(
    '/api/recommendations',
    checkRateLimit('recommendations', 15, 60_000),
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body ?? {};
      const category = body.category as RecommendationCategory;
      const title = typeof body.title === 'string' ? body.title.trim().slice(0, 140) : '';
      const message = typeof body.message === 'string' ? body.message.trim().slice(0, 2000) : '';
      const name =
        typeof body.name === 'string' && body.name.trim()
          ? body.name.trim().slice(0, 100)
          : req.authUser?.name || 'Community Visitor';
      const email =
        typeof body.email === 'string' && body.email.trim()
          ? body.email.trim().toLowerCase().slice(0, 160)
          : req.authUser?.email || '';

      if (!(RECOMMENDATION_CATEGORIES as readonly string[]).includes(category)) {
        res.status(400).json({ error: 'Please select a valid recommendation category.' });
        return;
      }
      if (title.length < 3) {
        res.status(400).json({ error: 'Please provide a concise subject or idea title.' });
        return;
      }
      if (message.length < 10) {
        res.status(400).json({ error: 'Please write your suggestion or idea (minimum 10 characters).' });
        return;
      }
      if (email && !isValidEmail(email)) {
        res.status(400).json({ error: 'Optional contact email must be a valid email address.' });
        return;
      }

      const now = new Date().toISOString();
      const rec: RecommendationRecord = {
        id: `idea_${crypto.randomUUID().slice(0, 8)}`,
        userId: req.authUser ? req.authUser.id : null,
        name,
        email,
        category,
        title,
        message,
        status: 'New',
        createdAt: now,
        updatedAt: now,
      };

      store.recommendations.unshift(rec);
      addNotification({
        userId: null,
        targetRole: 'admin',
        title: `New Suggestion: ${category}`,
        message: `${name} suggested "${title}"`,
        category: 'recommendation',
      });
      saveStore(store);

      const { email: _e, userId: _u, ...publicRec } = rec;
      res.status(201).json({ recommendation: publicRec });
    }
  );

  app.patch('/api/admin/recommendations/:id', (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser || req.authUser.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required.' });
      return;
    }
    const rec = store.recommendations.find((r) => r.id === req.params.id);
    if (!rec) {
      res.status(404).json({ error: 'Recommendation not found.' });
      return;
    }
    if (req.body?.status !== undefined) {
      if (!(RECOMMENDATION_STATUSES as readonly string[]).includes(req.body.status)) {
        res.status(400).json({ error: 'Invalid recommendation status.' });
        return;
      }
      rec.status = req.body.status as RecommendationStatus;
    }
    if (typeof req.body?.adminResponse === 'string') {
      rec.adminResponse = req.body.adminResponse.trim().slice(0, 1500);
      rec.adminRespondedAt = new Date().toISOString();
    }
    rec.updatedAt = new Date().toISOString();

    if (rec.userId) {
      addNotification({
        userId: rec.userId,
        targetRole: 'client',
        title: `Update on Your Idea: "${rec.title}"`,
        message: rec.adminResponse || `Status changed to ${rec.status}.`,
        category: 'recommendation',
      });
    }
    saveStore(store);
    res.json({ recommendation: rec });
  });

  // Admin: Client Accounts & Platform Activity / Security / Backups
  app.get('/api/admin/clients', (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser || req.authUser.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required.' });
      return;
    }
    const clients = store.users.map((u) => {
      const requestCount = store.enquiries.filter((e) => e.userId === u.id).length;
      const deliveredCount = store.enquiries.filter(
        (e) => e.userId === u.id && (e.status === 'Completed' || e.status === 'Delivered')
      ).length;
      return {
        ...sanitizeUser(u),
        requestCount,
        deliveredCount,
      };
    });
    res.json({ clients });
  });

  app.patch('/api/admin/clients/:id/status', (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser || req.authUser.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required.' });
      return;
    }
    const target = store.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }
    if (target.role === 'admin') {
      res.status(400).json({ error: 'Administrator account status cannot be suspended here.' });
      return;
    }
    const nextStatus = req.body?.status === 'suspended' ? 'suspended' : 'active';
    target.status = nextStatus;
    target.updatedAt = new Date().toISOString();
    addSecurityLog(
      'ACCOUNT_STATUS_CHANGED',
      'warning',
      `Account ${target.email} set to ${nextStatus}`,
      req,
      req.authUser.email
    );
    saveStore(store);
    res.json({ client: sanitizeUser(target) });
  });

  app.get('/api/admin/security-overview', (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser || req.authUser.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required.' });
      return;
    }
    res.json({
      securityLogs: store.securityLogs.slice(0, 50),
      backups: store.backups,
      integrations: {
        smtpConfigured: isSmtpConfigured(),
        adminPasscodeViaEnv: Boolean(process.env.ADMIN_PASSCODE?.trim()),
        uploadInspection: 'Extension allowlist + MIME verification + Binary magic-byte inspection + SHA-256 checksum + Non-public confined storage',
        externalAntivirusDaemon: 'Not installed in runtime environment (ClamAV/VirusTotal external webhook optional)',
        totalStoredFiles: store.files.length,
        totalStorageBytes: store.files.reduce((acc, f) => acc + f.sizeBytes, 0),
      },
    });
  });

  app.post('/api/admin/backups', (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser || req.authUser.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required.' });
      return;
    }
    const bkp = createBackupSnapshot(store, `Manual admin snapshot by ${req.authUser.name}`);
    addSecurityLog('BACKUP_CREATED', 'info', `Manual backup created: ${bkp.filename}`, req, req.authUser.email);
    saveStore(store);
    res.status(201).json({ backup: bkp, backups: store.backups });
  });

  // Public CMS read for custom portfolio items & service division descriptions
  app.get('/api/cms', (_req: Request, res: Response) => {
    res.json({
      serviceOverrides: store.cms.serviceOverrides,
      customPortfolio: store.cms.customPortfolio,
    });
  });

  // Admin: update service division tagline/description
  app.put('/api/cms/services/:code', (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser || req.authUser.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required.' });
      return;
    }
    const code = String(req.params.code || '').toUpperCase();
    if (!VALID_HUB_CODES.includes(code)) {
      res.status(400).json({ error: 'Invalid service division code.' });
      return;
    }
    const tagline = typeof req.body?.tagline === 'string' ? req.body.tagline.trim().slice(0, 180) : '';
    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 1500) : '';

    if (tagline.length < 4 && description.length < 10) {
      res.status(400).json({ error: 'Provide a tagline or description update.' });
      return;
    }

    store.cms.serviceOverrides[code] = {
      ...(tagline ? { tagline } : {}),
      ...(description ? { description } : {}),
      updatedAt: new Date().toISOString(),
    };
    saveStore(store);
    res.json({ serviceOverrides: store.cms.serviceOverrides });
  });

  app.delete('/api/cms/services/:code', (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser || req.authUser.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required.' });
      return;
    }
    const code = String(req.params.code || '').toUpperCase();
    delete store.cms.serviceOverrides[code];
    saveStore(store);
    res.json({ serviceOverrides: store.cms.serviceOverrides });
  });

  // Admin: add a verified portfolio project entry
  app.post('/api/cms/portfolio', (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser || req.authUser.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required.' });
      return;
    }
    const body = req.body ?? {};
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 140) : '';
    const series = typeof body.series === 'string' ? body.series.trim().slice(0, 100) : 'TEQUNORA Production';
    const primaryCategory =
      typeof body.primaryCategory === 'string' && VALID_PORTFOLIO_CATEGORIES.includes(body.primaryCategory)
        ? body.primaryCategory
        : 'Web development';
    const mediaType =
      body.mediaType === 'youtube' || body.mediaType === 'image' || body.mediaType === 'portal'
        ? body.mediaType
        : 'portal';
    const rawSrc = typeof body.src === 'string' ? body.src.trim().slice(0, 400) : '';
    const rawExternal = typeof body.externalUrl === 'string' ? body.externalUrl.trim().slice(0, 400) : '';
    const rawYoutubeId = typeof body.youtubeId === 'string' ? body.youtubeId.trim() : '';
    const summary = typeof body.summary === 'string' ? body.summary.trim().slice(0, 500) : '';
    const details = typeof body.details === 'string' ? body.details.trim().slice(0, 1000) : summary;
    const year =
      typeof body.year === 'string' && /^\d{4}$/.test(body.year.trim()) ? body.year.trim() : '2026';

    if (title.length < 3) {
      res.status(400).json({ error: 'Portfolio title is required (minimum 3 characters).' });
      return;
    }
    if (summary.length < 10) {
      res.status(400).json({ error: 'Portfolio summary is required (minimum 10 characters).' });
      return;
    }

    let safeSrc = '/assets/aistudio/Creative___Tech_Journey_53c5dd6f.png';
    if (mediaType === 'youtube') {
      if (!/^[A-Za-z0-9_-]{6,20}$/.test(rawYoutubeId)) {
        res.status(400).json({ error: 'A valid YouTube video ID is required for YouTube embeds.' });
        return;
      }
      safeSrc = `https://www.youtube.com/embed/${rawYoutubeId}?rel=0`;
    } else if (rawSrc) {
      if (!isSafeLocalAssetPath(rawSrc) && !isSafeHttpUrl(rawSrc)) {
        res.status(400).json({ error: 'Media source must be a local /assets/ path or https:// URL.' });
        return;
      }
      safeSrc = rawSrc;
    }

    if (rawExternal && !isSafeHttpUrl(rawExternal)) {
      res.status(400).json({ error: 'External URL must start with https:// or http://.' });
      return;
    }

    const created: CustomPortfolioRecord = {
      id: `cms_${crypto.randomUUID().slice(0, 8)}`,
      title,
      series,
      primaryCategory,
      categories: [primaryCategory],
      mediaType,
      duration: mediaType === 'youtube' ? 'YouTube' : mediaType === 'portal' ? 'Live Project' : 'Media Asset',
      year,
      src: safeSrc,
      ...(mediaType === 'youtube' ? { youtubeId: rawYoutubeId } : {}),
      ...(rawExternal ? { externalUrl: rawExternal } : {}),
      summary,
      details,
      highlights: [primaryCategory, year],
      createdAt: new Date().toISOString(),
    };

    store.cms.customPortfolio.unshift(created);
    saveStore(store);
    res.status(201).json({ item: created, customPortfolio: store.cms.customPortfolio });
  });

  app.delete('/api/cms/portfolio/:id', (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser || req.authUser.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required.' });
      return;
    }
    const { id } = req.params;
    const before = store.cms.customPortfolio.length;
    store.cms.customPortfolio = store.cms.customPortfolio.filter((item) => item.id !== id);
    if (store.cms.customPortfolio.length === before) {
      res.status(404).json({ error: 'Custom portfolio entry not found.' });
      return;
    }
    saveStore(store);
    res.json({ customPortfolio: store.cms.customPortfolio });
  });

  // Notifications API
  app.get('/api/notifications', (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const list =
      req.authUser.role === 'admin'
        ? store.notifications.filter((n) => n.targetRole === 'admin' || n.userId === req.authUser?.id).slice(0, 50)
        : store.notifications.filter((n) => n.userId === req.authUser?.id).slice(0, 50);
    res.json({ notifications: list });
  });

  app.post('/api/notifications/:id/read', (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const notif = store.notifications.find((n) => n.id === req.params.id);
    if (!notif) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    if (req.authUser.role !== 'admin' && notif.userId !== req.authUser.id) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
    notif.read = true;
    saveStore(store);
    res.json({ ok: true });
  });

  app.post('/api/notifications/read-all', (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    for (const notif of store.notifications) {
      if (
        (req.authUser.role === 'admin' && (notif.targetRole === 'admin' || notif.userId === req.authUser.id)) ||
        notif.userId === req.authUser.id
      ) {
        notif.read = true;
      }
    }
    saveStore(store);
    res.json({ ok: true });
  });

  // ============================================================================
  // Phase 18: Strict MiB Video Compressor Studio Endpoints
  // ============================================================================
  const compressorVideoUpload = multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, QUARANTINE_DIR),
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname || '').toLowerCase().slice(0, 12) || '.mp4';
        cb(null, `cmp_up_${crypto.randomUUID()}${ext}`);
      },
    }),
    limits: {
      fileSize: MAX_UPLOAD_VIDEO_BYTES,
      files: 1,
    },
  });

  function runSingleVideoUpload(req: Request, res: Response, next: NextFunction) {
    const contentType = req.get('content-type') || '';
    if (!contentType.includes('multipart/form-data')) {
      next();
      return;
    }
    const mw = compressorVideoUpload.single('video');
    mw(req, res, (err: unknown) => {
      if (err) {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
          res.status(400).json({ error: 'Uploaded video must be 250 MB or smaller.' });
          return;
        }
        res.status(400).json({ error: err instanceof Error ? err.message : 'Video upload failed.' });
        return;
      }
      next();
    });
  }

  app.get('/api/compress/samples', (_req: Request, res: Response) => {
    res.json({
      samples: compressor.listAvailableSamples(),
      defaultMaxMiB: DEFAULT_MAX_MIB,
      defaultMaxBytes: 20971520,
    });
  });

  app.get('/api/compress/jobs', (_req: Request, res: Response) => {
    res.json({ jobs: compressor.listJobs() });
  });

  app.get('/api/compress/jobs/:id', (req: Request, res: Response) => {
    const job = compressor.getJob(req.params.id);
    if (!job) {
      res.status(404).json({ error: 'Compression job not found.' });
      return;
    }
    res.json({ job });
  });

  app.post(
    '/api/compress/upload',
    checkRateLimit('compress_upload', 20, 60_000),
    runSingleVideoUpload,
    async (req: Request, res: Response) => {
      const body = req.body ?? {};
      const parsedMiB = Number(body.targetMiB ?? DEFAULT_MAX_MIB);
      if (!Number.isFinite(parsedMiB) || parsedMiB < 0.1 || parsedMiB > 500) {
        if (req.file?.path) {
          try { fs.unlinkSync(req.file.path); } catch {}
        }
        res.status(400).json({ error: 'Maximum output size must be between 0.1 MiB and 500 MiB.' });
        return;
      }

      const maxRetries = Number(body.maxRetries ?? 4);
      const resolutionCap = body.resolutionCap ? Number(body.resolutionCap) : null;
      const fpsCap = body.fpsCap ? Number(body.fpsCap) : null;
      const audioBitrateCapKbps = body.audioBitrateCapKbps ? Number(body.audioBitrateCapKbps) : null;
      const autoStart = body.autoStart !== 'false' && body.autoStart !== false;

      try {
        let job;
        if (req.file) {
          job = await compressor.createJobFromUpload({
            tempFilePath: req.file.path,
            originalName: req.file.originalname,
            targetMiB: parsedMiB,
            maxRetries,
            resolutionCap,
            fpsCap,
            audioBitrateCapKbps,
          });
        } else if (typeof body.sampleFilename === 'string' && body.sampleFilename.trim()) {
          job = await compressor.createJobFromSample({
            sampleFilename: path.basename(body.sampleFilename.trim()),
            targetMiB: parsedMiB,
            maxRetries,
            resolutionCap,
            fpsCap,
            audioBitrateCapKbps,
          });
        } else {
          res.status(400).json({ error: 'Please select a video file or platform sample to compress.' });
          return;
        }

        if (autoStart) {
          job = compressor.startCompression(job.id);
        }
        res.status(201).json({ job });
      } catch (err) {
        if (req.file?.path && fs.existsSync(req.file.path)) {
          try { fs.unlinkSync(req.file.path); } catch {}
        }
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Unable to process video file.',
        });
      }
    }
  );

  app.post('/api/compress/jobs/:id/start', (req: Request, res: Response) => {
    const body = req.body ?? {};
    const targetMiB = body.targetMiB !== undefined ? Number(body.targetMiB) : undefined;
    if (targetMiB !== undefined && (!Number.isFinite(targetMiB) || targetMiB < 0.1 || targetMiB > 500)) {
      res.status(400).json({ error: 'Target size must be between 0.1 and 500 MiB.' });
      return;
    }
    try {
      const job = compressor.startCompression(req.params.id, {
        ...(targetMiB !== undefined ? { targetMiB } : {}),
        ...(body.maxRetries !== undefined ? { maxRetries: Number(body.maxRetries) } : {}),
        ...(body.resolutionCap !== undefined
          ? { resolutionCap: body.resolutionCap ? Number(body.resolutionCap) : null }
          : {}),
        ...(body.fpsCap !== undefined ? { fpsCap: body.fpsCap ? Number(body.fpsCap) : null } : {}),
        ...(body.audioBitrateCapKbps !== undefined
          ? { audioBitrateCapKbps: body.audioBitrateCapKbps ? Number(body.audioBitrateCapKbps) : null }
          : {}),
      });
      res.json({ job });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Could not start compression job.',
      });
    }
  });

  app.post('/api/compress/jobs/:id/cancel', (req: Request, res: Response) => {
    try {
      const job = compressor.cancelJob(req.params.id);
      res.json({ job });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Job not found.' });
    }
  });

  app.get('/api/compress/jobs/:id/download', (req: Request, res: Response) => {
    const check = compressor.getVerifiedDownloadPath(req.params.id);
    if (!check.ok || !check.filePath || !check.downloadName) {
      res.status(check.statusCode || 409).json({
        error: check.error || 'Download blocked by strict size verification.',
      });
      return;
    }
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('X-Verified-Bytes', String(check.actualBytes || 0));
    res.download(check.filePath, safeDownloadFilename(check.downloadName));
  });

  app.delete('/api/compress/jobs/:id', (req: Request, res: Response) => {
    const deleted = compressor.deleteJob(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Compression job not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/compress/jobs/clear', (_req: Request, res: Response) => {
    const removed = compressor.clearCompletedAndFailed();
    res.json({ ok: true, removed });
  });

  // ============================================================================
  // Phase 20: Operational Real Email Delivery & Webhook Endpoints
  // ============================================================================
  const emailAttachmentUpload = multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, QUARANTINE_DIR),
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname || '').toLowerCase().slice(0, 12);
        cb(null, `eml_att_${crypto.randomUUID()}${ext}`);
      },
    }),
    limits: {
      fileSize: EMAIL_MAX_ATTACHMENT_BYTES,
      files: 1,
    },
  });

  function runOptionalEmailAttachment(req: Request, res: Response, next: NextFunction) {
    const contentType = req.get('content-type') || '';
    if (!contentType.includes('multipart/form-data')) {
      next();
      return;
    }
    const mw = emailAttachmentUpload.single('attachment');
    mw(req, res, (err: unknown) => {
      if (err) {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
          res.status(400).json({
            error: 'Email attachment exceeds the strict 20 MiB (20,971,520 bytes) limit. Compress the video first using our 20 MiB Compressor Studio.',
          });
          return;
        }
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Attachment upload failed.',
        });
        return;
      }
      next();
    });
  }

  app.get('/api/email/status', (_req: Request, res: Response) => {
    res.json(emailService.getProviderStatus());
  });

  app.get('/api/email/logs', (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser || req.authUser.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required to view delivery logs.' });
      return;
    }
    res.json({ logs: emailService.getLogs() });
  });

  app.post(
    '/api/email/send',
    checkRateLimit('email_send', 10, 300_000),
    runOptionalEmailAttachment,
    async (req: Request, res: Response) => {
      const cleanupTempFile = () => {
        if (req.file?.path && fs.existsSync(req.file.path)) {
          try { fs.unlinkSync(req.file.path); } catch {}
        }
      };

      try {
        const body = req.body ?? {};
        const toRaw =
          typeof body.to === 'string' && body.to.trim()
            ? body.to.trim().toLowerCase()
            : OFFICIAL_EMAIL;
        const senderName =
          typeof body.senderName === 'string' ? sanitizeHeaderText(body.senderName, 120) : '';
        const replyTo =
          typeof body.replyTo === 'string' ? body.replyTo.trim().toLowerCase().slice(0, 160) : '';
        const subject =
          typeof body.subject === 'string' ? sanitizeHeaderText(body.subject, 200) : '';
        const message =
          typeof body.message === 'string' ? body.message.trim().slice(0, 10000) : '';
        const idempotencyKey =
          typeof body.idempotencyKey === 'string' ? body.idempotencyKey.trim().slice(0, 64) : undefined;
        const compressJobId =
          typeof body.compressJobId === 'string' ? body.compressJobId.trim() : '';

        if (!isValidEmailAddress(toRaw)) {
          cleanupTempFile();
          res.status(400).json({ error: 'Please enter a valid recipient email address.' });
          return;
        }
        if (senderName.length < 2) {
          cleanupTempFile();
          res.status(400).json({ error: 'Please enter your full name (minimum 2 characters).' });
          return;
        }
        if (!isValidEmailAddress(replyTo)) {
          cleanupTempFile();
          res.status(400).json({ error: 'Please enter a valid reply-to email address.' });
          return;
        }
        if (subject.length < 2) {
          cleanupTempFile();
          res.status(400).json({ error: 'Please enter an email subject (minimum 2 characters).' });
          return;
        }
        if (message.length < 5) {
          cleanupTempFile();
          res.status(400).json({ error: 'Please write a message (minimum 5 characters).' });
          return;
        }

        let attachment:
          | { filename: string; filePath: string; contentType?: string; sizeBytes: number }
          | undefined;

        if (compressJobId) {
          const verified = compressor.getVerifiedDownloadPath(compressJobId);
          if (!verified.ok || !verified.filePath || !verified.downloadName || !verified.actualBytes) {
            cleanupTempFile();
            res.status(409).json({
              error: verified.error || 'Selected compressed video failed verification and cannot be emailed.',
            });
            return;
          }
          if (verified.actualBytes > EMAIL_MAX_ATTACHMENT_BYTES) {
            cleanupTempFile();
            res.status(400).json({
              error: `Compressed video (${(verified.actualBytes / 1048576).toFixed(2)} MiB) exceeds the 20 MiB email attachment ceiling.`,
            });
            return;
          }
          attachment = {
            filename: verified.downloadName,
            filePath: verified.filePath,
            contentType: 'video/mp4',
            sizeBytes: verified.actualBytes,
          };
        } else if (req.file) {
          const check = emailService.validateAttachmentFile(req.file.path, req.file.originalname);
          if (!check.ok || !check.sizeBytes) {
            cleanupTempFile();
            res.status(400).json({ error: check.error || 'Invalid email attachment.' });
            return;
          }
          attachment = {
            filename: safeDownloadFilename(req.file.originalname),
            filePath: req.file.path,
            contentType: req.file.mimetype || 'application/octet-stream',
            sizeBytes: check.sizeBytes,
          };
        }

        const isDuplicate = emailService.checkDuplicateSubmission({
          idempotencyKey,
          to: toRaw,
          replyTo,
          subject,
          message,
          attachmentSignature: attachment ? `${attachment.filename}:${attachment.sizeBytes}` : '',
        });
        if (isDuplicate) {
          cleanupTempFile();
          res.status(409).json({
            error: 'Duplicate email submission blocked within 30 seconds to prevent double sending.',
          });
          return;
        }

        const result = await emailService.sendEmail({
          to: toRaw,
          senderName,
          replyTo,
          subject,
          message,
          attachment,
        });

        cleanupTempFile();

        if (!result.ok) {
          const statusObj = emailService.getProviderStatus();
          const fallbackMailto = `mailto:${encodeURIComponent(toRaw)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`From: ${senderName} (${replyTo})\n\n${message}`)}`;

          if (result.code === 'not_configured') {
            addSecurityLog(
              'EMAIL_WAITING_CONFIG',
              'info',
              `Real email send attempted while external mail provider is unconfigured (target domain: ${toRaw.split('@')[1] || 'unknown'}).`,
              req
            );
            saveStore(store);
            res.status(503).json({
              status: 'not_configured',
              error: result.error,
              missingVariables: statusObj.missingVariables,
              fallbackMailto,
            });
            return;
          }

          addSecurityLog(
            'EMAIL_PROVIDER_FAILED',
            'warning',
            `Email provider delivery error for domain ${toRaw.split('@')[1] || 'unknown'}.`,
            req
          );
          saveStore(store);
          res.status(502).json({
            status: 'failed',
            error: result.error,
            fallbackMailto,
          });
          return;
        }

        addSecurityLog(
          'EMAIL_ACCEPTED',
          'info',
          `Email accepted by ${result.provider} (id=${result.messageId}, attachment=${Boolean(attachment)}).`,
          req
        );
        saveStore(store);

        res.json({
          status: 'accepted',
          provider: result.provider,
          messageId: result.messageId,
          log: result.log,
          note: `Email accepted by ${result.provider === 'resend' ? 'Resend' : 'SMTP'} provider (ID: ${result.messageId}).`,
        });
      } catch (err) {
        cleanupTempFile();
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Unexpected server error handling email request.',
        });
      }
    }
  );

  app.post('/api/email/webhook', (req: Request, res: Response) => {
    const webhookSecret = process.env.EMAIL_WEBHOOK_SECRET?.trim();
    if (webhookSecret) {
      const provided =
        req.get('x-webhook-secret') ||
        (req.get('authorization')?.startsWith('Bearer ')
          ? req.get('authorization')!.slice(7).trim()
          : '');
      if (!provided || !timingSafeComparePlain(provided, webhookSecret)) {
        res.status(401).json({ error: 'Invalid email webhook secret.' });
        return;
      }
    }

    const body = req.body ?? {};
    const eventType = String(body.type || body.event || '').toLowerCase();
    const messageId = String(body.data?.email_id || body.messageId || '').trim();
    if (!messageId) {
      res.status(400).json({ error: 'Missing provider messageId in webhook payload.' });
      return;
    }

    let state: 'accepted' | 'delivered' | 'bounced' | 'complained' | 'delayed' | 'failed' = 'accepted';
    if (eventType.includes('delivered')) state = 'delivered';
    else if (eventType.includes('bounced')) state = 'bounced';
    else if (eventType.includes('complained')) state = 'complained';
    else if (eventType.includes('delayed')) state = 'delayed';
    else if (eventType.includes('failed')) state = 'failed';

    const updated = emailService.updateDeliveryStateFromWebhook(messageId, state);
    res.json({ ok: true, updated: Boolean(updated), state });
  });

  // JSON parse & server error fallback
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Invalid JSON request payload.' });
      return;
    }
    next(err);
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TEQUNORA platform running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TEQUNORA server:', err);
  process.exit(1);
});
