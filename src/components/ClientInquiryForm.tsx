import {
  CheckCircle2,
  FileCheck2,
  FileUp,
  Mail,
  MessageCircle,
  Send,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useState, type DragEvent, type FormEvent } from 'react';
import {
  buildMailtoUrl,
  buildWhatsAppUrl,
  LIVE_UI_TECHNOLOGIES,
  safeHttpUrl,
  SERVICE_CATALOGUE,
  SERVICE_HUBS,
  SUPPORTED_UPLOAD_FORMATS,
  TEQUNORA_IDENTITY,
} from '../data/tequnoraData';
import type { EmailComposerPrefill } from './EmailComposerModal';

export interface SubmittedEnquiryReceipt {
  referenceCode: string;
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
  emailDispatchStatus: 'sent' | 'not_configured' | 'failed';
  emailDispatchNote: string;
  uploadedCount: number;
  uploadedNames: string[];
  uploadWarnings: string[];
}

interface ClientInquiryFormProps {
  idPrefix?: string;
  defaultServiceRequested?: string;
  selectedServices: string[];
  onToggleService: (code: string) => void;
  selectedLiveUi: string[];
  onToggleLiveUi: (name: string) => void;
  prefilledProjectNote: string;
  authToken: string | null;
  currentUser: { name: string; email: string; organization: string } | null;
  onEnquirySubmitted: () => void;
  onOpenWorkspace: () => void;
  onOpenPrivacyPolicy?: () => void;
  onOpenEmailComposer?: (prefill?: EmailComposerPrefill) => void;
  showScopePickers?: boolean;
}

const SERVICE_REQUEST_OPTIONS = [
  ...SERVICE_HUBS.map((hub) => `${hub.code}. ${hub.title}`),
  'Custom Multi-Service Engagement',
];

const MAX_FILES = 10;
const MAX_FILE_BYTES = 50 * 1024 * 1024;
const ACCEPT_EXTENSIONS =
  '.jpg,.jpeg,.png,.webp,.gif,.svg,.mp4,.mov,.webm,.mkv,.mp3,.wav,.aac,.ogg,.m4a,.pdf,.docx,.xlsx,.pptx,.txt,.csv,.zip';

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ClientInquiryForm({
  idPrefix = 'enquiry',
  defaultServiceRequested,
  selectedServices,
  onToggleService,
  selectedLiveUi,
  onToggleLiveUi,
  prefilledProjectNote,
  authToken,
  currentUser,
  onEnquirySubmitted,
  onOpenWorkspace,
  onOpenPrivacyPolicy,
  onOpenEmailComposer,
  showScopePickers = true,
}: ClientInquiryFormProps) {
  const [clientName, setClientName] = useState(currentUser?.name ?? '');
  const [clientEmail, setClientEmail] = useState(currentUser?.email ?? '');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [organization, setOrganization] = useState(currentUser?.organization ?? '');
  const [serviceRequested, setServiceRequested] = useState(
    defaultServiceRequested || SERVICE_REQUEST_OPTIONS[0]
  );
  const [projectTitle, setProjectTitle] = useState('');
  const [projectDescription, setProjectDescription] = useState('');
  const [expectedBudget, setExpectedBudget] = useState('');
  const [preferredCompletionDate, setPreferredCompletionDate] = useState(() => {
    const d = new Date(Date.now() + 21 * 86400000);
    return d.toISOString().split('T')[0];
  });
  const [additionalRequirements, setAdditionalRequirements] = useState('');
  const [projectLink, setProjectLink] = useState('');
  const [priority, setPriority] = useState<'Standard' | 'Priority' | 'Enterprise'>('Priority');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [fileSelectionNote, setFileSelectionNote] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => createIdempotencyKey());
  const [submitting, setSubmitting] = useState(false);
  const [submitPhase, setSubmitPhase] = useState<'idle' | 'saving' | 'uploading'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<SubmittedEnquiryReceipt | null>(null);

  useEffect(() => {
    if (defaultServiceRequested) {
      setServiceRequested(defaultServiceRequested);
    }
  }, [defaultServiceRequested]);

  useEffect(() => {
    if (currentUser) {
      setClientName((prev) => prev || currentUser.name);
      setClientEmail((prev) => prev || currentUser.email);
      setOrganization((prev) => prev || currentUser.organization);
    }
  }, [currentUser]);

  useEffect(() => {
    if (prefilledProjectNote) {
      setProjectTitle((prev) => prev || `Project Inquiry: ${prefilledProjectNote.slice(0, 60)}`);
      setProjectDescription(
        `Requesting a TEQUNORA solution aligned with "${prefilledProjectNote}".`
      );
      setIdempotencyKey(createIdempotencyKey());
    }
  }, [prefilledProjectNote]);

  const addFilesToQueue = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const warnings: string[] = [];
    const nextList = [...selectedFiles];

    for (const file of Array.from(files)) {
      if (nextList.length >= MAX_FILES) {
        warnings.push(`Maximum ${MAX_FILES} files per submission reached.`);
        break;
      }
      if (file.size > MAX_FILE_BYTES) {
        warnings.push(`"${file.name}" exceeds the 50 MB per-file limit.`);
        continue;
      }
      const alreadyAdded = nextList.some(
        (existing) => existing.name === file.name && existing.size === file.size
      );
      if (!alreadyAdded) {
        nextList.push(file);
      }
    }

    setSelectedFiles(nextList);
    setFileSelectionNote(warnings.length > 0 ? warnings.join(' ') : null);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    addFilesToQueue(e.dataTransfer.files);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);

    const cleanName = clientName.trim();
    const cleanEmail = clientEmail.trim();
    const cleanPhone = phoneNumber.trim();
    const cleanTitle = projectTitle.trim();
    const cleanDesc = projectDescription.trim();

    if (cleanName.length < 2) {
      setErrorMsg('Please enter your full name (minimum 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (cleanPhone.replace(/[^0-9]/g, '').length < 7) {
      setErrorMsg('Please provide a valid phone or WhatsApp number with country code.');
      return;
    }
    if (!serviceRequested) {
      setErrorMsg('Please select the service requested.');
      return;
    }
    if (cleanTitle.length < 3) {
      setErrorMsg('Please enter a project title (minimum 3 characters).');
      return;
    }
    if (cleanDesc.length < 10) {
      setErrorMsg('Please describe your project (minimum 10 characters).');
      return;
    }
    if (!preferredCompletionDate) {
      setErrorMsg('Please choose a preferred completion date.');
      return;
    }
    const cleanLink = projectLink.trim();
    if (cleanLink && !safeHttpUrl(cleanLink)) {
      setErrorMsg('Reference website URL must begin with https:// or http://.');
      return;
    }
    if (!privacyConsent) {
      setErrorMsg('Please review and accept the Privacy & Data Protection notice before submitting.');
      return;
    }

    setSubmitting(true);
    setSubmitPhase('saving');
    try {
      const res = await fetch('/api/enquiries', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'TEQUNORA-Web',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          idempotencyKey,
          clientName: cleanName,
          clientEmail: cleanEmail,
          phoneNumber: cleanPhone,
          organization: organization.trim(),
          serviceRequested,
          projectTitle: cleanTitle,
          projectDescription: cleanDesc,
          expectedBudget: expectedBudget.trim(),
          preferredCompletionDate,
          additionalRequirements: additionalRequirements.trim(),
          projectLink: cleanLink,
          privacyConsent: true,
          objective: `${cleanTitle} — ${cleanDesc}`,
          requirements: additionalRequirements.trim(),
          priority,
          attachedFiles: [],
          serviceCategories: selectedServices,
          liveUiModules: selectedLiveUi,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Unable to submit project inquiry.');
        return;
      }

      const saved = data.enquiry;
      const uploadToken: string | undefined = data.uploadToken;
      let uploadedCount = 0;
      let uploadedNames: string[] = [];
      const uploadWarnings: string[] = [];

      if (selectedFiles.length > 0) {
        setSubmitPhase('uploading');
        const formData = new FormData();
        for (const file of selectedFiles) {
          formData.append('files', file);
        }

        const uploadHeaders: Record<string, string> = {
          'X-Requested-With': 'TEQUNORA-Web',
        };
        if (authToken) {
          uploadHeaders.Authorization = `Bearer ${authToken}`;
        }
        if (uploadToken) {
          uploadHeaders['X-Upload-Token'] = uploadToken;
        }

        const uploadRes = await fetch(`/api/enquiries/${saved.id}/files`, {
          method: 'POST',
          credentials: 'include',
          headers: uploadHeaders,
          body: formData,
        });

        const uploadData = await uploadRes.json().catch(() => ({}));
        if (uploadRes.ok) {
          const accepted = Array.isArray(uploadData.uploaded) ? uploadData.uploaded : [];
          uploadedCount = accepted.length;
          uploadedNames = accepted.map((f: { originalName: string }) => f.originalName);
          if (Array.isArray(uploadData.rejected) && uploadData.rejected.length > 0) {
            uploadWarnings.push(...uploadData.rejected);
          }
        } else {
          uploadWarnings.push(
            uploadData.error ||
              'Request saved, but uploaded files could not be attached. Sign in to your portal to upload files.'
          );
        }
      }

      setReceipt({
        referenceCode: saved.referenceCode,
        clientName: saved.clientName,
        clientEmail: saved.clientEmail,
        phoneNumber: saved.phoneNumber,
        organization: saved.organization,
        serviceRequested: saved.serviceRequested,
        projectTitle: saved.projectTitle,
        projectDescription: saved.projectDescription,
        expectedBudget: saved.expectedBudget,
        preferredCompletionDate: saved.preferredCompletionDate,
        additionalRequirements: saved.additionalRequirements,
        emailDispatchStatus: saved.emailDispatchStatus || 'not_configured',
        emailDispatchNote: saved.emailDispatchNote || '',
        uploadedCount,
        uploadedNames,
        uploadWarnings,
      });

      setProjectTitle('');
      setProjectDescription('');
      setAdditionalRequirements('');
      setExpectedBudget('');
      setSelectedFiles([]);
      setFileSelectionNote(null);
      setIdempotencyKey(createIdempotencyKey());
      onEnquirySubmitted();
    } catch {
      setErrorMsg('Network error submitting your inquiry. Please verify your connection and retry.');
    } finally {
      setSubmitting(false);
      setSubmitPhase('idle');
    }
  };

  const receiptWhatsAppHref = receipt
    ? buildWhatsAppUrl(
        `Hello TEQUNORA MEDIA, I submitted a project inquiry.\nReference: ${receipt.referenceCode}\nName: ${receipt.clientName}\nService: ${receipt.serviceRequested}\nProject: ${receipt.projectTitle}\nTarget Date: ${receipt.preferredCompletionDate}\nBudget: ${receipt.expectedBudget || 'To be quoted'}`
      )
    : buildWhatsAppUrl(
        `Hello TEQUNORA MEDIA, I would like to discuss ${serviceRequested}.`
      );

  const emailSubject = receipt
    ? `[${receipt.referenceCode}] Service Inquiry: ${receipt.serviceRequested} — ${receipt.projectTitle}`
    : `Service Inquiry: ${serviceRequested}${projectTitle.trim() ? ` — ${projectTitle.trim()}` : ''}`;

  const emailMessage = receipt
    ? `Hello TEQUNORA MEDIA Team,\n\nI have submitted the following inquiry on your website:\n\nReference Code: ${receipt.referenceCode}\nFull Name: ${receipt.clientName}\nEmail: ${receipt.clientEmail}\nPhone: ${receipt.phoneNumber}\nOrganization: ${receipt.organization}\nService Requested: ${receipt.serviceRequested}\nProject Title: ${receipt.projectTitle}\nExpected Budget: ${receipt.expectedBudget || 'Open / Request Quote'}\nPreferred Completion Date: ${receipt.preferredCompletionDate}\n\nProject Description:\n${receipt.projectDescription}\n\nAdditional Requirements:\n${receipt.additionalRequirements || 'None'}`
    : `Hello TEQUNORA MEDIA Team,\n\nI would like to request information regarding: ${serviceRequested}.\n${projectDescription.trim() ? `\nProject Summary:\n${projectDescription.trim()}\n` : ''}`;

  const receiptMailtoHref = buildMailtoUrl(emailSubject, emailMessage);

  const handleOpenEmail = () => {
    if (onOpenEmailComposer) {
      onOpenEmailComposer({
        to: TEQUNORA_IDENTITY.officialEmail,
        subject: emailSubject,
        message: emailMessage,
      });
    } else {
      window.location.href = receiptMailtoHref;
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-300 dark:border-red-900/70 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs font-medium text-red-700 dark:text-red-300"
        >
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {receipt && (
        <div
          role="status"
          className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/35 p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm font-semibold text-emerald-900 dark:text-emerald-200">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                Service Request Submitted — Reference:{' '}
                <strong className="font-mono tabular-nums">{receipt.referenceCode}</strong>
              </span>
            </div>

            <button
              type="button"
              onClick={onOpenWorkspace}
              className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
            >
              Open Client Portal
            </button>
          </div>

          <p className="text-xs leading-relaxed text-emerald-800 dark:text-emerald-200/90">
            {receipt.emailDispatchNote}
          </p>

          {receipt.uploadedCount > 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-emerald-200 dark:border-emerald-800/80 bg-white/70 dark:bg-[#0D1322]/70 px-3 py-2 text-xs text-emerald-900 dark:text-emerald-200">
              <FileCheck2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
              <span>
                Securely uploaded &amp; verified {receipt.uploadedCount} file(s):{' '}
                {receipt.uploadedNames.join(', ')}
              </span>
            </div>
          )}

          {receipt.uploadWarnings.length > 0 && (
            <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
              {receipt.uploadWarnings.join(' · ')}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleOpenEmail}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-blue-300 dark:border-blue-700 bg-white dark:bg-[#0D1322] px-3.5 py-2 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:border-blue-500 transition-colors whitespace-nowrap shrink-0"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>Send via Email ({TEQUNORA_IDENTITY.officialEmail})</span>
            </button>

            <a
              href={receiptWhatsAppHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>Continue on WhatsApp ({TEQUNORA_IDENTITY.whatsappNumber})</span>
            </a>
          </div>
        </div>
      )}

      {/* Row 1: Client Identity & Contact */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label
            htmlFor={`${idPrefix}-name`}
            className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
          >
            Client’s Full Name *
          </label>
          <input
            id={`${idPrefix}-name`}
            type="text"
            required
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            placeholder="Full name"
            className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-email`}
            className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
          >
            Email Address *
          </label>
          <input
            id={`${idPrefix}-email`}
            type="email"
            required
            value={clientEmail}
            onChange={(e) => setClientEmail(e.target.value)}
            placeholder="you@organization.com"
            className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-phone`}
            className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
          >
            Phone / WhatsApp Number *
          </label>
          <input
            id={`${idPrefix}-phone`}
            type="tel"
            required
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            placeholder="+2547..."
            className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-org`}
            className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
          >
            Company or Organization (Optional)
          </label>
          <input
            id={`${idPrefix}-org`}
            type="text"
            value={organization}
            onChange={(e) => setOrganization(e.target.value)}
            placeholder="Company or brand name"
            className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Row 2: Service Requested & Project Title */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor={`${idPrefix}-service`}
            className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
          >
            Service Requested *
          </label>
          <select
            id={`${idPrefix}-service`}
            required
            value={serviceRequested}
            onChange={(e) => setServiceRequested(e.target.value)}
            className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
          >
            {SERVICE_REQUEST_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-title`}
            className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
          >
            Project Title *
          </label>
          <input
            id={`${idPrefix}-title`}
            type="text"
            required
            value={projectTitle}
            onChange={(e) => setProjectTitle(e.target.value)}
            placeholder="e.g., Corporate Website & Launch Documentary"
            className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Row 3: Budget, Target Date, Priority & Reference Link */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label
            htmlFor={`${idPrefix}-budget`}
            className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
          >
            Expected Project Budget (Optional)
          </label>
          <input
            id={`${idPrefix}-budget`}
            type="text"
            value={expectedBudget}
            onChange={(e) => setExpectedBudget(e.target.value)}
            placeholder="e.g., Custom Quote / Milestone Tier / USD"
            className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-date`}
            className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
          >
            Preferred Completion Date *
          </label>
          <input
            id={`${idPrefix}-date`}
            type="date"
            required
            value={preferredCompletionDate}
            onChange={(e) => setPreferredCompletionDate(e.target.value)}
            className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none tabular-nums"
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-priority`}
            className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
          >
            Delivery Priority
          </label>
          <select
            id={`${idPrefix}-priority`}
            value={priority}
            onChange={(e) =>
              setPriority(e.target.value as 'Standard' | 'Priority' | 'Enterprise')
            }
            className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
          >
            <option value="Standard">Standard Timeline</option>
            <option value="Priority">Priority Delivery</option>
            <option value="Enterprise">Enterprise Program</option>
          </select>
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-link`}
            className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
          >
            Reference Website / Example URL
          </label>
          <input
            id={`${idPrefix}-link`}
            type="url"
            value={projectLink}
            onChange={(e) => setProjectLink(e.target.value)}
            placeholder="https://... (optional)"
            className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Row 4: Project Description */}
      <div>
        <label
          htmlFor={`${idPrefix}-description`}
          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
        >
          Project Description &amp; Specific Requirements *
        </label>
        <textarea
          id={`${idPrefix}-description`}
          required
          rows={3}
          value={projectDescription}
          onChange={(e) => setProjectDescription(e.target.value)}
          placeholder="Describe your objectives, deliverables, raw footage/edit instructions, software scope, target audience, and desired outcomes..."
          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
        />
      </div>

      {/* Row 5: Additional Instructions */}
      <div>
        <label
          htmlFor={`${idPrefix}-additional`}
          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
        >
          Project Instructions &amp; Additional Specifications (Optional)
        </label>
        <textarea
          id={`${idPrefix}-additional`}
          rows={2}
          value={additionalRequirements}
          onChange={(e) => setAdditionalRequirements(e.target.value)}
          placeholder="Brand colors, hosting needs, shoot locations, editing timestamps, APIs, SEO, or special constraints..."
          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
        />
      </div>

      {/* Dedicated Secure File Upload Section */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-xl border border-dashed p-5 transition-colors space-y-3 ${
          isDragging
            ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30'
            : 'border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-[#060913]/80'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
              <FileUp className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
              <span>Upload Project Materials &amp; Source Files</span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
              Drag and drop or browse to upload images, raw videos, audio tracks, project briefs, or ZIP archives (up to 10 files, max 50 MB per file). Files are stored privately and linked directly to your request.
            </p>
          </div>

          <label
            htmlFor={`${idPrefix}-files`}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg bg-slate-900 dark:bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            <FileUp className="h-3.5 w-3.5" />
            <span>Select Files to Upload</span>
            <input
              id={`${idPrefix}-files`}
              type="file"
              multiple
              accept={ACCEPT_EXTENSIONS}
              onChange={(e) => {
                addFilesToQueue(e.target.files);
                e.target.value = '';
              }}
              className="sr-only"
            />
          </label>
        </div>

        {/* Supported File Formats Reference */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-1 text-[11px]">
          {SUPPORTED_UPLOAD_FORMATS.map((fmt) => (
            <div
              key={fmt.label}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] px-3 py-2"
            >
              <span className="font-semibold text-slate-800 dark:text-slate-200">{fmt.label}: </span>
              <span className="text-slate-500 dark:text-slate-400">{fmt.formats}</span>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>
            Executable scripts/binaries blocked automatically; MIME types and binary signatures verified server-side.
          </span>
        </div>

        {fileSelectionNote && (
          <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
            {fileSelectionNote}
          </p>
        )}

        {selectedFiles.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              Queued for Upload ({selectedFiles.length}/{MAX_FILES}):
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {selectedFiles.map((file, idx) => (
                <div
                  key={`${file.name}-${file.size}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1322] px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900 dark:text-white">
                      {file.name}
                    </p>
                    <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatFileSize(file.size)}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${file.name}`}
                    onClick={() =>
                      setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Optional Multi-Service & Live UI Pickers */}
      {showScopePickers && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div>
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              Included Service Specializations (01–13)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {SERVICE_CATALOGUE.map((cat) => {
                const active = selectedServices.includes(cat.code);
                return (
                  <button
                    key={cat.code}
                    type="button"
                    onClick={() => onToggleService(cat.code)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-500'
                    }`}
                  >
                    {cat.code}. {cat.title.split('&')[0].trim()}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              Live UI &amp; Motion Capabilities
            </p>
            <div className="flex flex-wrap gap-1.5">
              {LIVE_UI_TECHNOLOGIES.slice(0, 8).map((mod) => {
                const active = selectedLiveUi.includes(mod.name);
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => onToggleLiveUi(mod.name)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950'
                        : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-500'
                    }`}
                  >
                    {mod.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Privacy & Data Protection Consent */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#060913]/80 px-4 py-3">
        <label
          htmlFor={`${idPrefix}-privacy`}
          className="flex items-start gap-2.5 cursor-pointer text-xs leading-relaxed text-slate-700 dark:text-slate-300"
        >
          <input
            id={`${idPrefix}-privacy`}
            type="checkbox"
            checked={privacyConsent}
            onChange={(e) => setPrivacyConsent(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500 shrink-0"
          />
          <span>
            I consent to {TEQUNORA_IDENTITY.companyName} storing and processing my submitted
            inquiry details and uploaded files strictly to scope, produce, and deliver this project
            and communicate via {TEQUNORA_IDENTITY.officialEmail} or WhatsApp (
            {TEQUNORA_IDENTITY.whatsappNumber}).{' '}
            {onOpenPrivacyPolicy && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenPrivacyPolicy();
                }}
                className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                Read Privacy &amp; Data Protection Policy
              </button>
            )}
          </span>
        </label>
      </div>

      {/* Submit + Direct Email / WhatsApp Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 dark:border-slate-800 pt-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="h-3.5 w-3.5" />
            <span>
              {submitPhase === 'uploading'
                ? 'Uploading & Verifying Files...'
                : submitPhase === 'saving'
                  ? 'Submitting Service Request...'
                  : 'Submit Request'}
            </span>
          </button>

          <a
            href={receiptWhatsAppHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:border-emerald-500 transition-colors whitespace-nowrap shrink-0"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>WhatsApp {TEQUNORA_IDENTITY.whatsappNumber}</span>
          </a>

          <button
            type="button"
            onClick={handleOpenEmail}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-blue-500 transition-colors whitespace-nowrap shrink-0"
          >
            <Mail className="h-3.5 w-3.5" />
            <span>Email Direct</span>
          </button>
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Duplicate submissions blocked automatically · Official email: {TEQUNORA_IDENTITY.officialEmail}
        </p>
      </div>
    </form>
  );
}
