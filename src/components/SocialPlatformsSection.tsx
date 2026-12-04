import {
  ArrowUpRight,
  Bookmark,
  Camera,
  Clapperboard,
  Facebook,
  Globe,
  Linkedin,
  MessageSquare,
  Youtube,
} from 'lucide-react';
import type { ComponentType } from 'react';
import { SOCIAL_PLATFORMS } from '../data/tequnoraData';

const PLATFORM_ICONS: Record<string, ComponentType<{ className?: string }>> = {
  website: Globe,
  linkedin: Linkedin,
  youtube: Youtube,
  instagram: Camera,
  tiktok: Clapperboard,
  x: MessageSquare,
  facebook: Facebook,
  pinterest: Bookmark,
};

export function SocialPlatformsSection() {
  return (
    <section
      id="connect"
      className="relative z-10 border-t border-slate-200 dark:border-slate-800/80 py-16 md:py-20"
    >
      <div className="mx-auto max-w-[1280px] px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Our Digital Platforms
            </p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Connect With TEQUNORA
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Discover TEQUNORA Media across global social networks and media discovery channels.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {SOCIAL_PLATFORMS.map((platform) => {
            const Icon = PLATFORM_ICONS[platform.id] ?? ArrowUpRight;
            return (
              <a
                key={platform.id}
                href={platform.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={platform.label}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-500 dark:hover:border-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      <Icon className="h-5 w-5" />
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>

                  <h3 className="mt-4 font-display text-base font-bold text-slate-900 dark:text-white">
                    {platform.name}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {platform.description}
                  </p>
                </div>

                <p className="mt-4 text-xs font-semibold text-blue-600 dark:text-blue-400">
                  {platform.label}
                </p>
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
}
