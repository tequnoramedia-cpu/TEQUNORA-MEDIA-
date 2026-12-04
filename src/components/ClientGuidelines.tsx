import {
  ArrowRight,
  CheckCircle2,
  Globe,
  Mail,
  MessageCircle,
  PhoneCall,
} from 'lucide-react';
import { useState } from 'react';
import {
  buildWhatsAppUrl,
  CLIENT_GUIDELINE_STEPS,
  TEQUNORA_IDENTITY,
} from '../data/tequnoraData';
import { ClientInquiryForm } from './ClientInquiryForm';
import type { EmailComposerPrefill } from './EmailComposerModal';

interface ClientGuidelinesProps {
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
  onOpenEmailComposer: (prefill?: EmailComposerPrefill) => void;
}

export function ClientGuidelines({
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
}: ClientGuidelinesProps) {
  const [activeStepNumber, setActiveStepNumber] = useState<number>(1);
  const activeStep =
    CLIENT_GUIDELINE_STEPS.find((s) => s.step === activeStepNumber) ??
    CLIENT_GUIDELINE_STEPS[0];

  const consultationWhatsAppHref = buildWhatsAppUrl(
    `Hello TEQUNORA MEDIA, I am reviewing Step ${activeStep.step} (${activeStep.title}) of your 8-Step Workflow and would like to start a project inquiry.`
  );

  return (
    <section
      id="guidelines"
      className="relative z-10 border-t border-slate-200 dark:border-slate-800/80 py-16 md:py-24"
    >
      <div className="mx-auto max-w-[1280px] px-6 space-y-12">
        {/* Section Heading */}
        <div className="max-w-3xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
            Client Engagement & Delivery Process
          </p>
          <h2
            className="font-display text-3xl md:text-4xl font-bold tracking-tight text-slate-900 dark:text-white uppercase"
            style={{ textWrap: 'balance' }}
          >
            OUR 8-STEP PROJECT INTAKE & DELIVERY WORKFLOW
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Every TEQUNORA MEDIA project follows a transparent 8-step lifecycle—from initial client inquiry and discovery consultation through production, quality review, and final delivery with ongoing support. Select any step below to inspect its exact deliverables and actions.
          </p>
        </div>

        {/* Interactive 8-Step Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {CLIENT_GUIDELINE_STEPS.map((item) => {
            const isSelected = activeStepNumber === item.step;
            return (
              <button
                key={item.step}
                type="button"
                onClick={() => setActiveStepNumber(item.step)}
                aria-pressed={isSelected}
                className={`flex flex-col justify-between rounded-xl border p-5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50/40 dark:border-blue-500 dark:bg-blue-950/25'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] hover:border-blue-400 dark:hover:border-blue-700'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                      STEP {String(item.step).padStart(2, '0')}
                    </span>
                    <span>{item.step <= 4 ? 'Scope & Proposal' : 'Build & Support'}</span>
                  </div>
                  <h3 className="mt-2 font-display text-base font-bold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {item.description}
                  </p>
                  {item.points && item.points.length > 0 && (
                    <ul className="mt-3 space-y-1">
                      {item.points.map((pt) => (
                        <li
                          key={pt}
                          className="flex items-start gap-1.5 text-[11px] text-slate-600 dark:text-slate-400"
                        >
                          <span className="mt-1.5 h-1 w-1 rounded-full bg-blue-500 shrink-0" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <p className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Deliverable: {item.deliverable}
                </p>
              </button>
            );
          })}
        </div>

        {/* Active Step Focus Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6">
          <div className="space-y-1.5 max-w-2xl">
            <p className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
              STEP {activeStep.step} OF 8 · ACTIVE WORKFLOW STAGE
            </p>
            <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              {activeStep.title}
            </h3>
            <p className="text-xs md:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {activeStep.description}
            </p>
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300 pt-1">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Stage Deliverable: {activeStep.deliverable}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
                const nameInput = document.getElementById('main-contact-form-name') as HTMLInputElement | null;
                if (nameInput) window.setTimeout(() => nameInput.focus(), 300);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
            >
              <span>Begin Step 1 Inquiry</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <a
              href={consultationWhatsAppHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors whitespace-nowrap"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>WhatsApp Consultation</span>
            </a>
            <button
              type="button"
              onClick={() =>
                onOpenEmailComposer({
                  subject: `Project Consultation — Step ${activeStep.step}: ${activeStep.title}`,
                  message: `Hello TEQUNORA MEDIA Team,\n\nI would like to start an inquiry at Step ${activeStep.step} (${activeStep.title}).\n\nProject Overview:\n[Please describe your project requirements here]`,
                })
              }
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-blue-500 transition-colors whitespace-nowrap"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>Email Step Inquiry</span>
            </button>
          </div>
        </div>

        {/* Contact & Complete 10-Field Inquiry Form */}
        <div
          id="contact"
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 md:p-8 space-y-8"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start border-b border-slate-200 dark:border-slate-800 pb-6">
            <div className="lg:col-span-6 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Contact & Project Intake · TEQUNORA MEDIA
              </p>
              <h3 className="font-display text-2xl md:text-3xl font-bold text-slate-900 dark:text-white">
                Submit Your Project Inquiry or Contact Us Directly
              </h3>
              <p className="text-xs md:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Every inquiry saves cleanly to our backend system with duplicate-submission protection, generates a tracked reference ID, dispatches notification via SMTP when enabled, and gives instant Email and WhatsApp follow-up links.
              </p>
            </div>

            {/* Direct Contact Channels Grid */}
            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <a
                href={TEQUNORA_IDENTITY.officialWebsite}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col justify-between text-left rounded-xl border border-blue-300/70 dark:border-blue-800/80 bg-blue-50/50 dark:bg-blue-950/20 p-4 hover:border-blue-500 transition-colors"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
                  <Globe className="h-4 w-4 shrink-0" />
                  <span>Official Website</span>
                </div>
                <p className="mt-2 font-mono text-[11px] font-semibold text-slate-900 dark:text-white break-all">
                  tequnora-website.medicozze2.workers.dev
                </p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Find TEQUNORA online anytime
                </p>
              </a>

              <button
                type="button"
                onClick={() =>
                  onOpenEmailComposer({
                    subject: 'TEQUNORA MEDIA — New Client Project Inquiry',
                    message:
                      'Hello TEQUNORA MEDIA Team,\n\nI would like to discuss a project involving your creative media or software services.',
                  })
                }
                className="flex flex-col justify-between text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060913] p-4 hover:border-blue-500 transition-colors"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
                  <Mail className="h-4 w-4 shrink-0" />
                  <span>Official Email</span>
                </div>
                <p className="mt-2 font-mono text-[11px] font-semibold text-slate-900 dark:text-white break-all">
                  {TEQUNORA_IDENTITY.officialEmail}
                </p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Open in-app email composer
                </p>
              </button>

              <a
                href={buildWhatsAppUrl(
                  'Hello TEQUNORA MEDIA, I would like to discuss a project inquiry.'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col justify-between rounded-xl border border-emerald-300/70 dark:border-emerald-800/80 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 hover:border-emerald-500 transition-colors"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <PhoneCall className="h-4 w-4 shrink-0" />
                  <span>Official WhatsApp</span>
                </div>
                <p className="mt-2 font-mono text-[11px] font-semibold text-slate-900 dark:text-white tabular-nums">
                  {TEQUNORA_IDENTITY.whatsappNumber}
                </p>
                <p className="mt-1 text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
                  Message TEQUNORA on WhatsApp
                </p>
              </a>
            </div>
          </div>

          <ClientInquiryForm
            idPrefix="main-contact-form"
            selectedServices={selectedServices}
            onToggleService={onToggleService}
            selectedLiveUi={selectedLiveUi}
            onToggleLiveUi={onToggleLiveUi}
            prefilledProjectNote={prefilledProjectNote}
            authToken={authToken}
            currentUser={currentUser}
            onEnquirySubmitted={onEnquirySubmitted}
            onOpenWorkspace={onOpenWorkspace}
            onOpenPrivacyPolicy={onOpenPrivacyPolicy}
            onOpenEmailComposer={onOpenEmailComposer}
          />
        </div>
      </div>
    </section>
  );
}
