import { ArrowRight, ExternalLink, Film, PlayCircle } from 'lucide-react';
import { useState } from 'react';
import {
  FEATURED_YOUTUBE_SHOWCASES,
  TEQUNORA_IDENTITY,
} from '../data/tequnoraData';

interface FeaturedProjectShowcaseProps {
  onRequestSimilar: (projectTitle: string) => void;
  onExploreGallery: () => void;
  onExploreServices?: () => void;
}

export function FeaturedProjectShowcase({
  onRequestSimilar,
  onExploreGallery,
  onExploreServices,
}: FeaturedProjectShowcaseProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeShowcase = FEATURED_YOUTUBE_SHOWCASES[activeIndex] ?? FEATURED_YOUTUBE_SHOWCASES[0];

  return (
    <section
      id="featured-showcase"
      aria-labelledby="featured-showcase-heading"
      className="relative z-10 py-14 md:py-20"
    >
      <div className="mx-auto max-w-[1280px] px-6">
        {/* Switcher Between Who We Are Explainer (pSS6cA3WDQ0) & Channel Showcase (3C2N5W9Scjw) */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Film className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <span className="font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Official Video Introductions &amp; Evidence
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Select featured YouTube showcase"
            className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-900 p-1"
          >
            {FEATURED_YOUTUBE_SHOWCASES.map((item, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveIndex(idx)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    selected
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <PlayCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{item.tabLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Editorial Context: Who We Are, Who We Serve & What Services We Provide */}
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              {activeShowcase.badge}
            </p>

            <h2
              id="featured-showcase-heading"
              className="font-display text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-white"
              style={{ textWrap: 'balance' }}
            >
              {activeShowcase.title}
            </h2>

            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {activeShowcase.description}
            </p>

            {/* Clear 3-Pillar Summary Cards */}
            <div className="grid grid-cols-1 gap-2.5 pt-1">
              {activeShowcase.pillars.map((pillar) => (
                <div
                  key={pillar.label}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white/85 dark:bg-[#0D1322]/90 px-4 py-3"
                >
                  <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                    {pillar.label}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {pillar.detail}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-3 pt-1">
              <img
                src={TEQUNORA_IDENTITY.mediaLogoSrc}
                alt="Tequnora Channel Media Production"
                referrerPolicy="no-referrer"
                className="h-10 w-10 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
              <div className="text-xs">
                <p className="font-semibold text-slate-900 dark:text-white">
                  Tequnora Channel Media Production
                </p>
                <p className="text-slate-500 dark:text-slate-400">
                  {TEQUNORA_IDENTITY.creativeMantra}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() =>
                  onRequestSimilar(
                    `${activeShowcase.title} (${activeShowcase.youtubeId})`
                  )
                }
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
              >
                <span>Request a Service</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>

              {onExploreServices && (
                <button
                  type="button"
                  onClick={onExploreServices}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] px-3.5 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-blue-500 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Service Showcases</span>
                </button>
              )}

              <button
                type="button"
                onClick={onExploreGallery}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] px-3.5 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-blue-500 transition-colors whitespace-nowrap shrink-0"
              >
                <span>Full Archive</span>
              </button>
            </div>
          </div>

          {/* Responsive Rounded YouTube Embed Container */}
          <div className="lg:col-span-7">
            <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-950 shadow-sm">
              <div className="relative aspect-video w-full bg-black">
                {activeShowcase.localVideoSrc ? (
                  <video
                    key={activeShowcase.localVideoSrc}
                    src={activeShowcase.localVideoSrc}
                    controls
                    playsInline
                    preload="metadata"
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <iframe
                    key={activeShowcase.youtubeId}
                    src={activeShowcase.embedUrl}
                    title={`TEQUNORA MEDIA — ${activeShowcase.title}`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                    className="h-full w-full border-0"
                  />
                )}
              </div>

              {/* Cinematic Caption Strip */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-800 bg-[#0A0F1D] px-5 py-4">
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-white">
                    {activeShowcase.subtitle}
                  </p>
                  <p className="text-xs text-slate-400">
                    {activeShowcase.localVideoSrc
                      ? 'Playing optimized local HD stream (fast-start) or open on YouTube.'
                      : 'Watch directly here or open on YouTube in full screen.'}
                  </p>
                </div>

                <a
                  href={activeShowcase.shareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:border-blue-500 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
                >
                  <span>Watch on YouTube</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
