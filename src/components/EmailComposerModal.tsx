import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  Loader2,
  Mail,
  Paperclip,
  Send,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { buildMailtoUrl, TEQUNORA_IDENTITY } from '../data/tequnoraData';

export interface EmailComposerPrefill {
  to?: string;
  subject?: string;
  message?: string;
  compressJobId?: string;
  compressedAttachmentLabel?: string;
}

interface EmailStatusResponse {
  configured: boolean;
  activeProvider: 'smtp' | 'resend' | null;
  officialRecipient: string;
  maxAttachmentBytes: number;
  maxAttachmentMiB: number;
  missingVariables: string[];
  setupSummary: string;
}

interface EmailComposerModalProps {
  open: boolean;
  prefill: EmailComposerPrefill | null;
  currentUser: { name: string; email: string } | null;
  onClose: () => void;
}

const MAX_ATTACHMENT_BYTES = 20 * 1048576; // 20 MiB = 20,971,520 bytes

export function EmailComposerModal({
  open,
  prefill,
  currentUser,
  onClose,
}: EmailComposerModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [providerStatus, setProviderStatus] = useState<EmailStatusResponse | null>(null);
  const [to, setTo] = useState(TEQUNORA_IDENTITY.officialEmail);
  const [senderName, setSenderName] = useState(currentUser?.name || '');
  const [replyTo, setReplyTo] = useState(currentUser?.email || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [compressJobId, setCompressJobId] = useState<string>('');
  const [compressedLabel, setCompressedLabel] = useState<string>('');
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);

  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}_${Math.random()}`
  );
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [waitingConfigInfo, setWaitingConfigInfo] = useState<{
    message: string;
    missingVariables: string[];
    fallbackMailto: string;
  } | null>(null);
  const [acceptedReceipt, setAcceptedReceipt] = useState<{
    provider: string;
    messageId: string;
    note: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setWaitingConfigInfo(null);
    setAcceptedReceipt(null);
    setTo(prefill?.to || TEQUNORA_IDENTITY.officialEmail);
    setSubject(prefill?.subject || 'TEQUNORA MEDIA — Service & Project Inquiry');
    setMessage(prefill?.message || '');
    setCompressJobId(prefill?.compressJobId || '');
    setCompressedLabel(prefill?.compressedAttachmentLabel || '');
    setAttachmentFile(null);
    setSenderName((prev) => prev || currentUser?.name || '');
    setReplyTo((prev) => prev || currentUser?.email || '');
    setIdempotencyKey(
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}_${Math.random()}`
    );

    fetch('/api/email/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setProviderStatus(data);
      })
      .catch(() => {});
  }, [open, prefill, currentUser]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleAttachmentPick = (file: File | null) => {
    setErrorMsg(null);
    if (!file) {
      setAttachmentFile(null);
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setErrorMsg(
        `File "${file.name}" (${(file.size / 1048576).toFixed(2)} MiB) exceeds the strict 20 MiB (20,971,520 bytes) email attachment limit. Use the Video Compressor Studio first.`
      );
      return;
    }
    setCompressJobId('');
    setCompressedLabel('');
    setAttachmentFile(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (sending) return;

    setErrorMsg(null);
    setWaitingConfigInfo(null);
    setAcceptedReceipt(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to.trim())) {
      setErrorMsg('Please enter a valid recipient email address.');
      return;
    }
    if (senderName.trim().length < 2) {
      setErrorMsg('Please enter your full name (minimum 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(replyTo.trim())) {
      setErrorMsg('Please enter a valid reply-to email address so TEQUNORA can respond.');
      return;
    }
    if (subject.trim().length < 2) {
      setErrorMsg('Please enter an email subject.');
      return;
    }
    if (message.trim().length < 5) {
      setErrorMsg('Please write your message (minimum 5 characters).');
      return;
    }

    setSending(true);
    try {
      let res: Response;
      if (attachmentFile) {
        const fd = new FormData();
        fd.append('to', to.trim());
        fd.append('senderName', senderName.trim());
        fd.append('replyTo', replyTo.trim());
        fd.append('subject', subject.trim());
        fd.append('message', message.trim());
        fd.append('idempotencyKey', idempotencyKey);
        fd.append('attachment', attachmentFile);

        res = await fetch('/api/email/send', {
          method: 'POST',
          headers: { 'X-Requested-With': 'TEQUNORA-Web' },
          body: fd,
        });
      } else {
        res = await fetch('/api/email/send', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'TEQUNORA-Web',
          },
          body: JSON.stringify({
            to: to.trim(),
            senderName: senderName.trim(),
            replyTo: replyTo.trim(),
            subject: subject.trim(),
            message: message.trim(),
            compressJobId: compressJobId || undefined,
            idempotencyKey,
          }),
        });
      }

      const data = await res.json().catch(() => ({}));

      if (res.status === 503 || data.status === 'not_configured') {
        setWaitingConfigInfo({
          message:
            data.error ||
            'External email delivery is waiting for server environment configuration.',
          missingVariables: Array.isArray(data.missingVariables)
            ? data.missingVariables
            : ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'or RESEND_API_KEY'],
          fallbackMailto:
            data.fallbackMailto ||
            buildMailtoUrl(
              subject.trim(),
              `From: ${senderName.trim()} (${replyTo.trim()})\n\n${message.trim()}`
            ),
        });
        return;
      }

      if (!res.ok) {
        setErrorMsg(data.error || `Email dispatch failed (HTTP ${res.status}).`);
        return;
      }

      setAcceptedReceipt({
        provider: data.provider || 'smtp',
        messageId: data.messageId || 'accepted',
        note: data.note || 'Email accepted for real delivery.',
      });
      setIdempotencyKey(
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}_${Math.random()}`
      );
    } catch {
      setErrorMsg('Network error contacting TEQUNORA email server.');
    } finally {
      setSending(false);
    }
  };

  const fallbackMailHref = buildMailtoUrl(
    subject.trim() || 'TEQUNORA MEDIA Inquiry',
    `From: ${senderName.trim()} (${replyTo.trim()})\n\n${message.trim()}`
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="email-composer-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Mail className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0" />
            <div>
              <h2
                id="email-composer-title"
                className="font-display text-lg font-bold text-slate-900 dark:text-white"
              >
                Send Email — {TEQUNORA_IDENTITY.companyName}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Real server-side email dispatch with optional &lt;= 20 MiB file or compressed video attachment
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close email composer"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="overflow-y-auto px-6 py-5 space-y-4">
          {/* Provider Configuration Transparency Banner */}
          {providerStatus && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-start gap-2 ${
                providerStatus.configured
                  ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
                  : 'border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
              }`}
            >
              {providerStatus.configured ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              )}
              <div className="space-y-0.5">
                <p className="font-semibold">
                  {providerStatus.configured
                    ? `Live Email Provider Active (${providerStatus.activeProvider?.toUpperCase()})`
                    : 'Provider Status: Waiting for Configuration'}
                </p>
                <p className="text-[11px] opacity-90">{providerStatus.setupSummary}</p>
              </div>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300"
            >
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {waitingConfigInfo && (
            <div
              role="status"
              className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/35 p-4 space-y-2.5 text-xs"
            >
              <p className="font-bold text-amber-900 dark:text-amber-200">
                Real Email Dispatch Blocked — Waiting for Provider Configuration
              </p>
              <p className="text-amber-800 dark:text-amber-300">
                {waitingConfigInfo.message} Missing environment variables:{' '}
                <code className="font-mono font-semibold">
                  {waitingConfigInfo.missingVariables.join(', ')}
                </code>
                . Set them in AI Studio Secrets or <code className="font-mono">.env</code> to activate instant direct sending.
              </p>
              <a
                href={waitingConfigInfo.fallbackMailto}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Send via Your Device Email App Instead</span>
              </a>
            </div>
          )}

          {acceptedReceipt && (
            <div
              role="status"
              className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/35 p-4 space-y-1.5 text-xs"
            >
              <p className="font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Email Accepted by Delivery Provider</span>
              </p>
              <p className="text-emerald-800 dark:text-emerald-300">{acceptedReceipt.note}</p>
              <p className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                Provider: {acceptedReceipt.provider.toUpperCase()} · ID: {acceptedReceipt.messageId}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="eml-to"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Recipient Email *
              </label>
              <input
                id="eml-to"
                type="email"
                required
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="w-full min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="eml-reply-to"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Your Reply-To Email *
              </label>
              <input
                id="eml-reply-to"
                type="email"
                required
                value={replyTo}
                onChange={(e) => setReplyTo(e.target.value)}
                placeholder="you@example.com"
                className="w-full min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="eml-sender-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Your Full Name *
              </label>
              <input
                id="eml-sender-name"
                type="text"
                required
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="Full name"
                className="w-full min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="eml-subject"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Subject *
              </label>
              <input
                id="eml-subject"
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="eml-message"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Message *
            </label>
            <textarea
              id="eml-message"
              rows={5}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write your project brief, inquiry, or message..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
            />
          </div>

          {/* Attachment Section */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060913] p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Paperclip className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                <span>Optional File Attachment (Max 20 MiB = 20,971,520 B)</span>
              </span>

              <input
                ref={fileInputRef}
                type="file"
                onChange={(e) => {
                  handleAttachmentPick(e.target.files?.[0] || null);
                  e.target.value = '';
                }}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] px-3 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
              >
                Choose File
              </button>
            </div>

            {compressJobId && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2 text-[11px] text-emerald-800 dark:text-emerald-200">
                <span className="flex items-center gap-1.5 truncate">
                  <FileCheck2 className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    Attached Verified Video: {compressedLabel || compressJobId}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCompressJobId('');
                    setCompressedLabel('');
                  }}
                  className="text-red-600 dark:text-red-400 font-semibold hover:underline shrink-0"
                >
                  Detach
                </button>
              </div>
            )}

            {attachmentFile && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/30 px-3 py-2 text-[11px] text-blue-800 dark:text-blue-200">
                <span className="truncate">
                  {attachmentFile.name} ({(attachmentFile.size / 1048576).toFixed(2)} MiB)
                </span>
                <button
                  type="button"
                  onClick={() => setAttachmentFile(null)}
                  className="text-red-600 dark:text-red-400 font-semibold hover:underline shrink-0"
                >
                  Remove
                </button>
              </div>
            )}
          </div>

          {/* Submit & External Mail Fallback */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 pt-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="submit"
                disabled={sending}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
              >
                {sending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>{sending ? 'Sending Email...' : 'Send Email Now'}</span>
              </button>

              <a
                href={fallbackMailHref}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>External Mail App</span>
              </a>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              Close
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
