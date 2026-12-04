import { ArrowRight, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  CLIENT_GUIDELINE_STEPS,
  FAQ_ITEMS,
  LIVE_UI_TECHNOLOGIES,
  PORTFOLIO_ITEMS,
  SERVICE_CATALOGUE,
  SERVICE_HUBS,
  type ServiceHub,
} from '../data/tequnoraData';

import type { EmailComposerPrefill } from './EmailComposerModal';

interface SearchCommandModalProps {
  open: boolean;
  onClose: () => void;
  onJumpToSection: (sectionId: string) => void;
  onOpenServiceHub: (hub: ServiceHub) => void;
  onOpenTracker?: () => void;
  onOpenEmailComposer?: (prefill?: EmailComposerPrefill) => void;
  serviceHubs?: ServiceHub[];
  extraPortfolioItems?: typeof PORTFOLIO_ITEMS;
}

export function SearchCommandModal({
  open,
  onClose,
  onJumpToSection,
  onOpenServiceHub,
  onOpenTracker,
  onOpenEmailComposer,
  serviceHubs = SERVICE_HUBS,
  extraPortfolioItems = [],
}: SearchCommandModalProps) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const q = query.trim().toLowerCase();

  const items: Array<{
    type: string;
    title: string;
    subtitle: string;
    section: string;
    hub?: ServiceHub;
    action?: 'tracker' | 'email';
  }> = [
    {
      type: 'Media Tool',
      title: 'Video Compressor Studio (Strict 20 MiB Output Enforcement)',
      subtitle: 'Compress videos under 5 / 10 / 15 / 20 MiB (20,971,520 bytes) with FFprobe verification',
      section: 'video-compressor',
    },
    {
      type: 'Official Hub',
      title: 'Official TEQUNORA Website (tequnora-website.medicozze2.workers.dev)',
      subtitle: 'Find TEQUNORA MEDIA online across our official website and social platforms',
      section: 'connect',
    },
    {
      type: 'Direct Contact',
      title: 'Send Email to TEQUNORA MEDIA',
      subtitle: 'Open the real email composer with optional <= 20 MiB attachment',
      section: 'contact',
      action: 'email' as const,
    },
    {
      type: 'Client Hub',
      title: 'My Completed Projects / Receive Your Results',
      subtitle: 'Preview and download completed videos, graphics, documents, audio, and websites',
      section: 'results',
    },
    {
      type: 'Project Status',
      title: 'Track Project Status',
      subtitle: 'Look up real-time status across all 8 stages using your reference code',
      section: 'results',
      action: 'tracker' as const,
    },
    {
      type: 'Reviews',
      title: 'Client Satisfaction & Genuine Reviews',
      subtitle: 'How satisfied are you with the services provided by TEQUNORA MEDIA?',
      section: 'reviews',
    },
    {
      type: 'Suggestions',
      title: 'Share Your Ideas and Recommendations',
      subtitle: 'Recommend new features, existing service improvements, or new services',
      section: 'ideas',
    },
    ...serviceHubs.map((hub) => ({
      type: `Division ${hub.code}`,
      title: hub.title,
      subtitle: hub.servicesOffered.slice(0, 4).join(' · '),
      section: 'services',
      hub,
    })),
    ...LIVE_UI_TECHNOLOGIES.map((t) => ({
      type: 'Live UI',
      title: `${t.code}. ${t.name}`,
      subtitle: t.description,
      section: 'live-ui',
    })),
    ...SERVICE_CATALOGUE.map((s) => ({
      type: `Service ${s.code}`,
      title: s.title,
      subtitle: s.items.slice(0, 3).join(' · '),
      section: 'services',
    })),
    ...[...extraPortfolioItems, ...PORTFOLIO_ITEMS].map((v) => ({
      type: `Portfolio · ${v.primaryCategory}`,
      title: v.title,
      subtitle: `${v.series} · ${v.duration}`,
      section: 'projects',
    })),
    ...CLIENT_GUIDELINE_STEPS.map((g) => ({
      type: `Step ${g.step}`,
      title: g.title,
      subtitle: g.description,
      section: 'guidelines',
    })),
    ...FAQ_ITEMS.map((f) => ({
      type: `FAQ · ${f.category}`,
      title: f.question,
      subtitle: f.answer[0] || f.scopeNote,
      section: 'faq',
    })),
  ].filter(
    (entry) =>
      !q ||
      entry.title.toLowerCase().includes(q) ||
      entry.subtitle.toLowerCase().includes(q) ||
      entry.type.toLowerCase().includes(q)
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search TEQUNORA Platform"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 p-4 pt-16 backdrop-blur-sm"
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] shadow-2xl">
        <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 px-4 py-3">
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Services A–H, 01–13, Portfolio, Workflow, or FAQ..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
          {items.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No matching platform capabilities or projects found for “{query}”.
            </div>
          ) : (
            items.slice(0, 14).map((item, index) => (
              <button
                key={`${item.type}-${index}`}
                type="button"
                onClick={() => {
                  onClose();
                  if (item.action === 'tracker' && onOpenTracker) {
                    onOpenTracker();
                  } else if (item.action === 'email' && onOpenEmailComposer) {
                    onOpenEmailComposer();
                  } else if (item.hub) {
                    onOpenServiceHub(item.hub);
                  } else {
                    onJumpToSection(item.section);
                  }
                }}
                className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-900/70 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] font-medium text-blue-600 dark:text-blue-400">
                    <span>{item.type}</span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {item.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {item.subtitle}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
