import { Globe, Mail, MessageCircle } from 'lucide-react';
import {
  buildWhatsAppUrl,
  SERVICE_HUBS,
  TEQUNORA_IDENTITY,
  type ServiceHub,
} from '../data/tequnoraData';
import type { EmailComposerPrefill } from './EmailComposerModal';

interface FooterProps {
  onNavigateSection: (id: string) => void;
  onOpenWorkspace: () => void;
  onOpenTracker?: () => void;
  onOpenServiceHub: (hub: ServiceHub) => void;
  onOpenPrivacyPolicy?: () => void;
  onOpenEmailComposer: (prefill?: EmailComposerPrefill) => void;
}

export function Footer({
  onNavigateSection,
  onOpenWorkspace,
  onOpenTracker,
  onOpenServiceHub,
  onOpenPrivacyPolicy,
  onOpenEmailComposer,
}: FooterProps) {
  return (
    <footer className="relative z-10 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#050811] py-12">
      <div className="mx-auto max-w-[1280px] px-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-slate-200 dark:border-slate-800/80">
          <div className="md:col-span-4 space-y-3">
            <div className="flex items-center gap-3">
              <img
                src={TEQUNORA_IDENTITY.mediaLogoSrc}
                alt="TEQUNORA MEDIA"
                referrerPolicy="no-referrer"
                className="h-9 w-9 rounded-full object-cover"
              />
              <div>
                <p className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {TEQUNORA_IDENTITY.companyName}
                </p>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {TEQUNORA_IDENTITY.tagline}
                </p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 max-w-md">
              {TEQUNORA_IDENTITY.vision}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
              <button
                type="button"
                onClick={() =>
                  onOpenEmailComposer({
                    subject: 'TEQUNORA MEDIA — General Inquiry',
                    message: 'Hello TEQUNORA MEDIA Team,\n\nI am reaching out from the website footer.',
                  })
                }
                className="inline-flex items-center gap-1.5 font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>{TEQUNORA_IDENTITY.officialEmail}</span>
              </button>
              <a
                href={buildWhatsAppUrl(
                  'Hello TEQUNORA MEDIA, I am contacting you from your website footer.'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>{TEQUNORA_IDENTITY.whatsappNumber}</span>
              </a>
              <a
                href={TEQUNORA_IDENTITY.officialWebsite}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                <Globe className="h-3.5 w-3.5" />
                <span>Official Website</span>
              </a>
            </div>
          </div>

          <div className="md:col-span-3 space-y-2">
            <p className="text-xs font-semibold text-slate-900 dark:text-white">
              Platform Navigation
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-400">
              <button type="button" onClick={() => onNavigateSection('top')} className="text-left hover:text-blue-600 dark:hover:text-blue-400">
                Home
              </button>
              <button type="button" onClick={() => onNavigateSection('overview')} className="text-left hover:text-blue-600 dark:hover:text-blue-400">
                About TEQUNORA
              </button>
              <button type="button" onClick={() => onNavigateSection('live-ui')} className="text-left hover:text-blue-600 dark:hover:text-blue-400">
                Live UI Lab
              </button>
              <button type="button" onClick={() => onNavigateSection('services')} className="text-left hover:text-blue-600 dark:hover:text-blue-400">
                All Services (A–H)
              </button>
              <button type="button" onClick={() => onNavigateSection('projects')} className="text-left hover:text-blue-600 dark:hover:text-blue-400">
                Portfolio Showcase
              </button>
              <button type="button" onClick={() => onNavigateSection('video-compressor')} className="text-left hover:text-blue-600 dark:hover:text-blue-400">
                20 MiB Compressor
              </button>
              <button type="button" onClick={() => onNavigateSection('guidelines')} className="text-left hover:text-blue-600 dark:hover:text-blue-400">
                8-Step Workflow
              </button>
              <button type="button" onClick={() => onNavigateSection('results')} className="text-left hover:text-blue-600 dark:hover:text-blue-400">
                Receive Results
              </button>
              <button type="button" onClick={() => onNavigateSection('reviews')} className="text-left hover:text-blue-600 dark:hover:text-blue-400">
                Client Reviews
              </button>
              <button type="button" onClick={() => onNavigateSection('ideas')} className="text-left hover:text-blue-600 dark:hover:text-blue-400">
                Share Ideas
              </button>
              {onOpenTracker && (
                <button type="button" onClick={onOpenTracker} className="text-left hover:text-blue-600 dark:hover:text-blue-400">
                  Track Project
                </button>
              )}
              <button type="button" onClick={() => onNavigateSection('faq')} className="text-left hover:text-blue-600 dark:hover:text-blue-400">
                FAQ Guide
              </button>
              <button type="button" onClick={() => onNavigateSection('contact')} className="text-left hover:text-blue-600 dark:hover:text-blue-400">
                Contact &amp; Inquiry
              </button>
              <button type="button" onClick={onOpenWorkspace} className="text-left col-span-2 hover:text-blue-600 dark:hover:text-blue-400">
                Client &amp; Admin Workspace Portal
              </button>
            </div>
          </div>

          <div className="md:col-span-5 space-y-2">
            <p className="text-xs font-semibold text-slate-900 dark:text-white">
              Service Divisions (A–H)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-600 dark:text-slate-400">
              {SERVICE_HUBS.map((hub) => (
                <button
                  key={hub.code}
                  type="button"
                  onClick={() => onOpenServiceHub(hub)}
                  className="text-left truncate hover:text-blue-600 dark:hover:text-blue-400"
                >
                  {hub.code}. {hub.title}
                </button>
              ))}
            </div>
            <p className="pt-2 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
              {TEQUNORA_IDENTITY.creativeMantra}
            </p>
          </div>
        </div>

        <div className="pt-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <p>© {new Date().getFullYear()} {TEQUNORA_IDENTITY.companyName}. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-4">
            {onOpenPrivacyPolicy && (
              <button
                type="button"
                onClick={onOpenPrivacyPolicy}
                className="font-medium text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:underline"
              >
                Privacy &amp; Data Protection Policy
              </button>
            )}
            <p>Accessible globally across smartphones, tablets, and desktop browsers.</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
