import { ShieldCheck, X } from 'lucide-react';
import { useEffect } from 'react';
import { TEQUNORA_IDENTITY } from '../data/tequnoraData';
import type { EmailComposerPrefill } from './EmailComposerModal';

interface PrivacyPolicyModalProps {
  open: boolean;
  onClose: () => void;
  onOpenEmailComposer?: (prefill?: EmailComposerPrefill) => void;
}

export function PrivacyPolicyModal({
  open,
  onClose,
  onOpenEmailComposer,
}: PrivacyPolicyModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0" />
            <h2
              id="privacy-modal-title"
              className="font-display text-lg font-bold text-slate-900 dark:text-white"
            >
              Privacy Policy &amp; Data Protection Notice
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy policy"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5 space-y-5 text-xs md:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          <p>
            <strong>{TEQUNORA_IDENTITY.companyName}</strong> respects your privacy and processes
            personal information in line with applicable data protection principles, including the
            Kenya Data Protection Act. This notice explains how information submitted through this
            platform is collected, stored, and protected.
          </p>

          <div className="space-y-1.5">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              1. Information Collected via Client Inquiries &amp; Accounts
            </h3>
            <p>
              When you submit a service request, upload project files, or register a client workspace
              account, we collect and store only the details needed to deliver your project: your
              full name, email address, phone/WhatsApp number, organization name, project
              requirements, target timeline, optional reference URLs, and submitted supporting or
              deliverable files.
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              2. Purpose &amp; Lawful Use of Your Information
            </h3>
            <p>
              Your contact and project details are used exclusively to assess project feasibility,
              prepare quotations or proposals, communicate via email ({TEQUNORA_IDENTITY.officialEmail})
              or WhatsApp ({TEQUNORA_IDENTITY.whatsappNumber}), and display progress inside your
              authenticated Client Workspace. TEQUNORA MEDIA does not sell, rent, or trade client
              contact information to third parties, and does not run hidden advertising trackers.
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              3. Access Controls, Sessions &amp; Security
            </h3>
            <p>
              Client inquiries and account credentials are protected on the server. Passwords are
              salted and cryptographically hashed, session tokens travel in protected cookies or
              in-memory authorization headers, and administrative views require verified
              administrator credentials so client records remain private.
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              4. Retention, Correction &amp; Deletion Requests
            </h3>
            <p>
              You may request access to, correction of, or removal of your submitted inquiry data at
              any time by contacting{' '}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenEmailComposer?.({
                    subject: 'Privacy & Data Request — TEQUNORA MEDIA',
                    message:
                      'Hello TEQUNORA MEDIA Team,\n\nI would like to request access to, correction of, or deletion of my inquiry records.',
                  });
                }}
                className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                {TEQUNORA_IDENTITY.officialEmail}
              </button>
              .
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
          >
            Close Notice
          </button>
        </div>
      </div>
    </div>
  );
}
