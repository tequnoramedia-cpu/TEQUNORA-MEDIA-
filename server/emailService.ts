import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';

export const EMAIL_MAX_ATTACHMENT_BYTES = 20 * 1048576; // 20 MiB = 20,971,520 bytes

export interface EmailProviderStatus {
  configured: boolean;
  activeProvider: 'smtp' | 'resend' | null;
  officialRecipient: string;
  maxAttachmentBytes: number;
  maxAttachmentMiB: number;
  missingVariables: string[];
  setupSummary: string;
}

export interface EmailDeliveryLog {
  id: string;
  provider: 'smtp' | 'resend';
  providerMessageId: string;
  recipientDomain: string;
  subjectLength: number;
  hasAttachment: boolean;
  attachmentSizeBytes: number;
  deliveryState: 'accepted' | 'delivered' | 'bounced' | 'complained' | 'delayed' | 'failed';
  createdAt: string;
  updatedAt: string;
}

const BLOCKED_EMAIL_ATTACHMENT_EXTS = new Set([
  '.exe', '.bat', '.cmd', '.sh', '.bash', '.ps1', '.vbs', '.vbe',
  '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.php', '.py',
  '.rb', '.pl', '.dll', '.so', '.dylib', '.msi', '.jar', '.html',
  '.htm', '.hta', '.scr', '.com', '.pif', '.reg',
]);

export function sanitizeHeaderText(val: string, maxLen: number): string {
  return val.replace(/[\r\n]+/g, ' ').trim().slice(0, maxLen);
}

export function isValidEmailAddress(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export class EmailDeliveryService {
  private readonly logsFile: string;
  private logs: EmailDeliveryLog[] = [];
  private recentSendHashes = new Map<string, number>();
  private usedIdempotencyKeys = new Map<string, number>();

  constructor(storageRoot: string, private readonly officialRecipient: string) {
    this.logsFile = path.join(storageRoot, 'email-delivery-logs.json');
    fs.mkdirSync(storageRoot, { recursive: true });
    this.loadLogs();
  }

  private loadLogs(): void {
    try {
      if (fs.existsSync(this.logsFile)) {
        const parsed = JSON.parse(fs.readFileSync(this.logsFile, 'utf8'));
        if (Array.isArray(parsed)) this.logs = parsed;
      }
    } catch {
      this.logs = [];
    }
  }

  private saveLogs(): void {
    const tmp = `${this.logsFile}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.logs.slice(0, 120), null, 2), 'utf8');
    fs.renameSync(tmp, this.logsFile);
  }

  getProviderStatus(): EmailProviderStatus {
    const hasSmtp = Boolean(
      process.env.SMTP_HOST?.trim() &&
        process.env.SMTP_USER?.trim() &&
        process.env.SMTP_PASS?.trim()
    );
    const hasResend = Boolean(process.env.RESEND_API_KEY?.trim());

    const activeProvider: 'smtp' | 'resend' | null = hasResend
      ? 'resend'
      : hasSmtp
        ? 'smtp'
        : null;

    const missingVariables: string[] = [];
    if (!hasSmtp && !hasResend) {
      if (!process.env.SMTP_HOST?.trim()) missingVariables.push('SMTP_HOST');
      if (!process.env.SMTP_USER?.trim()) missingVariables.push('SMTP_USER');
      if (!process.env.SMTP_PASS?.trim()) missingVariables.push('SMTP_PASS');
      missingVariables.push('or RESEND_API_KEY');
    }

    return {
      configured: activeProvider !== null,
      activeProvider,
      officialRecipient: this.officialRecipient,
      maxAttachmentBytes: EMAIL_MAX_ATTACHMENT_BYTES,
      maxAttachmentMiB: 20,
      missingVariables,
      setupSummary: activeProvider
        ? `Real email dispatch is active via ${activeProvider === 'resend' ? 'Resend HTTPS API' : 'SMTP Relay'}.`
        : 'Waiting for configuration: add SMTP_HOST, SMTP_USER, and SMTP_PASS (or RESEND_API_KEY) in Secrets / .env to send real emails directly from the browser.',
    };
  }

  getLogs(): EmailDeliveryLog[] {
    return this.logs.slice(0, 50);
  }

  checkDuplicateSubmission(params: {
    idempotencyKey?: string;
    to: string;
    replyTo: string;
    subject: string;
    message: string;
    attachmentSignature?: string;
  }): boolean {
    const now = Date.now();
    // Prune older entries (> 5 min)
    for (const [k, ts] of this.recentSendHashes.entries()) {
      if (now - ts > 30_000) this.recentSendHashes.delete(k);
    }
    for (const [k, ts] of this.usedIdempotencyKeys.entries()) {
      if (now - ts > 300_000) this.usedIdempotencyKeys.delete(k);
    }

    if (params.idempotencyKey && this.usedIdempotencyKeys.has(params.idempotencyKey)) {
      return true;
    }

    const hash = crypto
      .createHash('sha256')
      .update(
        `${params.to}|${params.replyTo}|${params.subject}|${params.message}|${params.attachmentSignature || ''}`
      )
      .digest('hex');

    if (this.recentSendHashes.has(hash)) {
      return true;
    }

    this.recentSendHashes.set(hash, now);
    if (params.idempotencyKey) {
      this.usedIdempotencyKeys.set(params.idempotencyKey, now);
    }
    return false;
  }

  validateAttachmentFile(filePath: string, originalName: string): { ok: boolean; error?: string; sizeBytes?: number } {
    const ext = path.extname(originalName || '').toLowerCase();
    if (!ext || BLOCKED_EMAIL_ATTACHMENT_EXTS.has(ext)) {
      return { ok: false, error: `Attachment type "${ext || 'unknown'}" is blocked for security.` };
    }
    if (!fs.existsSync(filePath)) {
      return { ok: false, error: 'Attachment file could not be read.' };
    }
    const stat = fs.statSync(filePath);
    if (stat.size <= 0) {
      return { ok: false, error: 'Empty attachment files cannot be sent.' };
    }
    if (stat.size > EMAIL_MAX_ATTACHMENT_BYTES) {
      return {
        ok: false,
        error: `Attachment (${(stat.size / 1048576).toFixed(2)} MiB) exceeds the strict 20 MiB (20,971,520 bytes) email attachment limit.`,
      };
    }
    return { ok: true, sizeBytes: stat.size };
  }

  async sendEmail(params: {
    to: string;
    senderName: string;
    replyTo: string;
    subject: string;
    message: string;
    attachment?: {
      filename: string;
      filePath: string;
      contentType?: string;
      sizeBytes: number;
    };
  }): Promise<
    | { ok: true; provider: 'smtp' | 'resend'; messageId: string; log: EmailDeliveryLog }
    | { ok: false; code: 'not_configured' | 'provider_error'; error: string }
  > {
    const status = this.getProviderStatus();
    if (!status.configured || !status.activeProvider) {
      return {
        ok: false,
        code: 'not_configured',
        error: status.setupSummary,
      };
    }

    const toDomain = params.to.split('@')[1] || 'unknown';
    const cleanSubject = sanitizeHeaderText(params.subject, 200);
    const formattedBody = [
      `Sender Name: ${sanitizeHeaderText(params.senderName, 120)}`,
      `Reply-To Email: ${params.replyTo}`,
      '',
      params.message,
      '',
      '---',
      'Sent via TEQUNORA MEDIA Platform',
    ].join('\n');

    if (status.activeProvider === 'resend') {
      try {
        const fromAddress =
          process.env.EMAIL_FROM?.trim() ||
          process.env.SMTP_FROM?.trim() ||
          'TEQUNORA MEDIA <onboarding@resend.dev>';

        const payload: Record<string, unknown> = {
          from: fromAddress,
          to: [params.to],
          reply_to: params.replyTo,
          subject: cleanSubject,
          text: formattedBody,
        };

        if (params.attachment) {
          const contentBase64 = fs.readFileSync(params.attachment.filePath).toString('base64');
          payload.attachments = [
            {
              filename: params.attachment.filename,
              content: contentBase64,
            },
          ];
        }

        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY?.trim()}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        const data = (await response.json().catch(() => ({}))) as { id?: string; message?: string };
        if (!response.ok || !data.id) {
          return {
            ok: false,
            code: 'provider_error',
            error: data.message || `Resend email API rejected the request (HTTP ${response.status}).`,
          };
        }

        const log = this.recordLog({
          provider: 'resend',
          providerMessageId: data.id,
          recipientDomain: toDomain,
          subjectLength: cleanSubject.length,
          hasAttachment: Boolean(params.attachment),
          attachmentSizeBytes: params.attachment?.sizeBytes || 0,
        });
        return { ok: true, provider: 'resend', messageId: data.id, log };
      } catch (err) {
        return {
          ok: false,
          code: 'provider_error',
          error: err instanceof Error ? err.message : 'Resend API network request failed.',
        };
      }
    }

    // SMTP Relay Dispatch
    try {
      const port = Number(process.env.SMTP_PORT || 587);
      const secure = process.env.SMTP_SECURE === 'true' || port === 465;
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST?.trim(),
        port,
        secure,
        auth: {
          user: process.env.SMTP_USER?.trim(),
          pass: process.env.SMTP_PASS?.trim(),
        },
      });
      const fromAddress =
        process.env.SMTP_FROM?.trim() ||
        process.env.EMAIL_FROM?.trim() ||
        process.env.SMTP_USER?.trim() ||
        this.officialRecipient;

      const info = await transporter.sendMail({
        from: fromAddress,
        to: params.to,
        replyTo: params.replyTo,
        subject: cleanSubject,
        text: formattedBody,
        ...(params.attachment
          ? {
              attachments: [
                {
                  filename: params.attachment.filename,
                  path: params.attachment.filePath,
                  contentType: params.attachment.contentType,
                },
              ],
            }
          : {}),
      });

      const msgId = String(info.messageId || `smtp_${crypto.randomUUID().slice(0, 10)}`);
      const log = this.recordLog({
        provider: 'smtp',
        providerMessageId: msgId,
        recipientDomain: toDomain,
        subjectLength: cleanSubject.length,
        hasAttachment: Boolean(params.attachment),
        attachmentSizeBytes: params.attachment?.sizeBytes || 0,
      });
      return { ok: true, provider: 'smtp', messageId: msgId, log };
    } catch (err) {
      return {
        ok: false,
        code: 'provider_error',
        error: err instanceof Error ? err.message : 'SMTP relay rejected or failed to deliver email.',
      };
    }
  }

  private recordLog(params: {
    provider: 'smtp' | 'resend';
    providerMessageId: string;
    recipientDomain: string;
    subjectLength: number;
    hasAttachment: boolean;
    attachmentSizeBytes: number;
  }): EmailDeliveryLog {
    const now = new Date().toISOString();
    const entry: EmailDeliveryLog = {
      id: `eml_${crypto.randomUUID().slice(0, 10)}`,
      provider: params.provider,
      providerMessageId: params.providerMessageId,
      recipientDomain: params.recipientDomain,
      subjectLength: params.subjectLength,
      hasAttachment: params.hasAttachment,
      attachmentSizeBytes: params.attachmentSizeBytes,
      deliveryState: 'accepted',
      createdAt: now,
      updatedAt: now,
    };
    this.logs.unshift(entry);
    this.saveLogs();
    return entry;
  }

  updateDeliveryStateFromWebhook(
    providerMessageId: string,
    state: EmailDeliveryLog['deliveryState']
  ): EmailDeliveryLog | null {
    const entry = this.logs.find((l) => l.providerMessageId === providerMessageId);
    if (!entry) return null;
    entry.deliveryState = state;
    entry.updatedAt = new Date().toISOString();
    this.saveLogs();
    return entry;
  }
}
