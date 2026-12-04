import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Film,
  FolderOpen,
  Mail,
  Maximize2,
  MessageCircle,
  Play,
  Search,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  buildWhatsAppUrl,
  PORTFOLIO_CATEGORIES,
  PORTFOLIO_ITEMS,
  safeHttpUrl,
  TEQUNORA_IDENTITY,
  type PortfolioCategory,
  type PortfolioItem,
} from '../data/tequnoraData';
import type { EmailComposerPrefill } from './EmailComposerModal';

interface ProjectGalleryProps {
  onRequestSimilar: (projectTitle: string) => void;
  extraPortfolioItems?: PortfolioItem[];
  onOpenEmailComposer: (prefill?: EmailComposerPrefill) => void;
}

const INITIAL_PAGE_SIZE = 9;

export function ProjectGallery({
  onRequestSimilar,
  extraPortfolioItems = [],
  onOpenEmailComposer,
}: ProjectGalleryProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All Projects' | PortfolioCategory>(
    'All Projects'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(INITIAL_PAGE_SIZE);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const combinedItems = [...extraPortfolioItems, ...PORTFOLIO_ITEMS];

  const filteredItems = combinedItems.filter((item) => {
    const matchesCat =
      selectedCategory === 'All Projects' || item.categories.includes(selectedCategory);
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.series.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q) ||
      item.details.toLowerCase().includes(q) ||
      item.categories.some((c) => c.toLowerCase().includes(q)) ||
      item.highlights.some((h) => h.toLowerCase().includes(q));
    return matchesCat && matchesSearch;
  });

  const paginatedItems = filteredItems.slice(0, visibleLimit);

  const activeItem: PortfolioItem | null =
    lightboxIndex !== null && filteredItems[lightboxIndex]
      ? filteredItems[lightboxIndex]
      : null;

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight' && filteredItems.length > 0) {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % filteredItems.length
        );
      }
      if (e.key === 'ArrowLeft' && filteredItems.length > 0) {
        setLightboxIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + filteredItems.length) % filteredItems.length
        );
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxIndex, filteredItems.length]);

  const countForCategory = (cat: 'All Projects' | PortfolioCategory) => {
    if (cat === 'All Projects') return combinedItems.length;
    return combinedItems.filter((item) => item.categories.includes(cat)).length;
  };

  return (
    <section
      id="projects"
      className="relative z-10 border-t border-slate-200 dark:border-slate-800/80 py-16 md:py-24"
    >
      <div className="mx-auto max-w-[1280px] px-6">
        {/* Tequnora Channel Media Production Banner & Existing Platform References */}
        <div className="mb-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <img
              src={TEQUNORA_IDENTITY.mediaLogoSrc}
              alt="Tequnora Channel Media Production Logo"
              referrerPolicy="no-referrer"
              className="h-20 w-20 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Portfolio & Project Showcase · Verified Evidence
              </p>
              <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                9-Category Portfolio & Production Archive
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
                Organized across all 9 TEQUNORA disciplines using verified media productions, brand visuals, and live deployed platforms. Categories awaiting cleared client shoots display honest upcoming notices.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {TEQUNORA_IDENTITY.existingReferenceLinks.map((refLink) => (
              <a
                key={refLink.url}
                href={refLink.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-blue-500 transition-colors whitespace-nowrap"
              >
                <span>{refLink.label}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ))}
          </div>
        </div>

        {/* 9-Category Filter Tabs & Search */}
        <div className="mb-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="Filter portfolio by discipline"
            className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-900/90 p-1.5"
          >
            {PORTFOLIO_CATEGORIES.map((category) => {
              const count = countForCategory(category);
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setSelectedCategory(category);
                    setVisibleLimit(INITIAL_PAGE_SIZE);
                    setLightboxIndex(null);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span>{category}</span>
                  <span className="ml-1.5 font-mono text-[10px] opacity-75 tabular-nums">
                    ({count})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative shrink-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleLimit(INITIAL_PAGE_SIZE);
              }}
              placeholder="Search projects & reels..."
              aria-label="Search TEQUNORA portfolio"
              className="w-full lg:w-64 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Empty / Honest Upcoming Placeholder State */}
        {filteredItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] p-10 text-center space-y-4">
            <FolderOpen className="mx-auto h-9 w-9 text-slate-400" />
            {selectedCategory !== 'All Projects' && !searchQuery ? (
              <>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {selectedCategory} Portfolio Additions Coming Soon
                </h3>
                <p className="mx-auto max-w-xl text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Projects in the <strong>{selectedCategory}</strong> category will be added as verified client shoots and curated releases are cleared for public display. Reach out directly if you need private sample references or wish to commission a new {selectedCategory.toLowerCase()} project.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onRequestSimilar(`${selectedCategory} Commission Inquiry`)}
                    className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    Request {selectedCategory} Project
                  </button>
                  <a
                    href={buildWhatsAppUrl(
                      `Hello TEQUNORA MEDIA, could you share availability and sample work for ${selectedCategory}?`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>Ask on WhatsApp</span>
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenEmailComposer({
                        subject: `${selectedCategory} Samples & Project Inquiry`,
                        message: `Hello TEQUNORA MEDIA Team,\n\nI would like to inquire about ${selectedCategory} services and sample references.`,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-blue-500"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>Email Us</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <Film className="mx-auto h-8 w-8 text-slate-400" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  No portfolio projects matched your current search filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('All Projects');
                    setSearchQuery('');
                  }}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Reset portfolio filters
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {paginatedItems.map((item, idx) => {
                const isLead =
                  idx === 0 && selectedCategory === 'All Projects' && !searchQuery;
              return (
                <article
                  key={item.id}
                  className={`group flex flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] transition-transform duration-200 hover:-translate-y-0.5 ${
                    isLead ? 'md:col-span-2 lg:col-span-2' : ''
                  }`}
                >
                  {item.mediaType === 'youtube' && item.youtubeId ? (
                    <div
                      className={`relative w-full overflow-hidden bg-slate-950 ${
                        isLead ? 'aspect-[16/9]' : 'aspect-video'
                      }`}
                    >
                      <iframe
                        src={`https://www.youtube.com/embed/${item.youtubeId}?rel=0`}
                        title={item.title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                        className="h-full w-full border-0"
                      />
                    </div>
                  ) : item.mediaType === 'video' ? (
                    <button
                      type="button"
                      onClick={() => setLightboxIndex(idx)}
                      aria-label={`Play ${item.title}`}
                      className={`relative w-full overflow-hidden bg-slate-950 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                        isLead ? 'aspect-[16/9]' : 'aspect-video'
                      }`}
                    >
                      <video
                        src={`${item.src}#t=0.8`}
                        muted
                        playsInline
                        preload="metadata"
                        onMouseEnter={(e) => {
                          e.currentTarget.play().catch(() => {});
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.pause();
                        }}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-slate-950 shadow-lg transition-transform duration-200 group-hover:scale-110">
                          <Play className="h-5 w-5 fill-current ml-0.5" />
                        </span>
                      </div>

                      <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs text-slate-200">
                        <span className="font-medium">{item.series}</span>
                        <span className="font-mono tabular-nums">{item.duration}</span>
                      </div>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setLightboxIndex(idx)}
                      aria-label={`Inspect ${item.title}`}
                      className={`relative w-full overflow-hidden bg-slate-950 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                        isLead ? 'aspect-[16/9]' : 'aspect-video'
                      }`}
                    >
                      <img
                        src={item.src}
                        alt={item.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                      <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs text-slate-200">
                        <span className="font-medium">{item.series}</span>
                        <span className="font-mono tabular-nums">{item.duration}</span>
                      </div>
                    </button>
                  )}

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>{item.categories.join(' · ')}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{item.year}</span>
                      </div>

                      <h3 className="mt-2 font-display text-lg font-bold text-slate-900 dark:text-white">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {item.summary}
                      </p>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800/80 pt-3">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setLightboxIndex(idx)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          <Maximize2 className="h-3.5 w-3.5" />
                          <span>
                            {item.mediaType === 'youtube'
                              ? 'Expand Theater View'
                              : item.mediaType === 'video'
                                ? 'Watch Full Production'
                                : 'View Project Details'}
                          </span>
                        </button>

                        {safeHttpUrl(item.externalUrl) && (
                          <a
                            href={safeHttpUrl(item.externalUrl)!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400"
                          >
                            <span>
                              {item.mediaType === 'youtube' ? 'YouTube' : 'Open Live Site'}
                            </span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onRequestSimilar(item.title)}
                        className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                      >
                        Request Similar
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
            </div>

            {filteredItems.length > INITIAL_PAGE_SIZE && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] px-5 py-3.5 text-xs">
                <p className="text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                  Showing {paginatedItems.length} of {filteredItems.length} verified works
                </p>
                <div className="flex items-center gap-2.5">
                  {paginatedItems.length < filteredItems.length ? (
                    <button
                      type="button"
                      onClick={() => setVisibleLimit((prev) => prev + INITIAL_PAGE_SIZE)}
                      className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 transition-colors"
                    >
                      Load More Projects
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setVisibleLimit(INITIAL_PAGE_SIZE)}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition-colors"
                    >
                      Show Compact Grid ({INITIAL_PAGE_SIZE})
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Fullscreen Media & Project Lightbox */}
      {activeItem && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeItem.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 md:p-8 backdrop-blur-sm"
        >
          <div className="relative w-full max-w-5xl rounded-2xl border border-slate-800 bg-[#0A0F1D] overflow-hidden">
            <div className="flex items-center justify-between gap-4 border-b border-slate-800 px-5 py-3.5">
              <div className="min-w-0">
                <p className="text-xs text-slate-400 truncate">
                  {activeItem.series} · {activeItem.categories.join(' · ')}
                </p>
                <h3 className="font-display text-base font-bold text-white truncate">
                  {activeItem.title}
                </h3>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {safeHttpUrl(activeItem.externalUrl) && (
                  <a
                    href={safeHttpUrl(activeItem.externalUrl)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                  >
                    <span>
                      {activeItem.mediaType === 'youtube' ? 'Open on YouTube' : 'Visit Live URL'}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex(
                      (lightboxIndex - 1 + filteredItems.length) % filteredItems.length
                    )
                  }
                  aria-label="Previous project"
                  className="rounded-lg border border-slate-700 p-2 text-slate-200 hover:bg-slate-800"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex((lightboxIndex + 1) % filteredItems.length)
                  }
                  aria-label="Next project"
                  className="rounded-lg border border-slate-700 p-2 text-slate-200 hover:bg-slate-800"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxIndex(null)}
                  aria-label="Close project viewer"
                  className="rounded-lg border border-slate-700 p-2 text-slate-200 hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="aspect-video w-full bg-black">
              {activeItem.mediaType === 'youtube' && activeItem.youtubeId ? (
                <iframe
                  key={activeItem.id}
                  src={`https://www.youtube.com/embed/${activeItem.youtubeId}?autoplay=1&rel=0`}
                  title={activeItem.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              ) : activeItem.mediaType === 'video' ? (
                <video
                  key={activeItem.id}
                  src={activeItem.src}
                  controls
                  autoPlay
                  playsInline
                  className="h-full w-full object-contain"
                />
              ) : (
                <img
                  key={activeItem.id}
                  src={activeItem.src}
                  alt={activeItem.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 border-t border-slate-800">
              <div className="space-y-1 max-w-2xl">
                <p className="text-xs text-slate-200 font-medium">{activeItem.details}</p>
                <p className="text-[11px] text-slate-400">
                  Highlights: {activeItem.highlights.join(' · ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const title = activeItem.title;
                  setLightboxIndex(null);
                  onRequestSimilar(title);
                }}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
              >
                Request Similar Project
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
