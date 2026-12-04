import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  FolderOpen,
  Mail,
  MessageCircle,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  buildWhatsAppUrl,
  PORTFOLIO_ITEMS,
  safeHttpUrl,
  SERVICE_CATALOGUE,
  SERVICE_HUBS,
  TEQUNORA_IDENTITY,
  type PortfolioItem,
  type ServiceHub,
} from '../data/tequnoraData';
import { ClientInquiryForm } from './ClientInquiryForm';
import type { EmailComposerPrefill } from './EmailComposerModal';

interface ServiceDetailViewProps {
  hub: ServiceHub;
  extraPortfolioItems?: PortfolioItem[];
  onSelectHub: (hub: ServiceHub) => void;
  onBackToServices: () => void;
  onOpenPortfolio: () => void;
  selectedServices: string[];
  onToggleService: (code: string) => void;
  selectedLiveUi: string[];
  onToggleLiveUi: (name: string) => void;
  authToken: string | null;
  currentUser: { name: string; email: string; organization: string } | null;
  onEnquirySubmitted: () => void;
  onOpenWorkspace: () => void;
  onOpenPrivacyPolicy?: () => void;
  onOpenEmailComposer: (prefill?: EmailComposerPrefill) => void;
}

export function ServiceDetailView({
  hub,
  extraPortfolioItems = [],
  onSelectHub,
  onBackToServices,
  onOpenPortfolio,
  selectedServices,
  onToggleService,
  selectedLiveUi,
  onToggleLiveUi,
  authToken,
  currentUser,
  onEnquirySubmitted,
  onOpenWorkspace,
  onOpenPrivacyPolicy,
  onOpenEmailComposer,
}: ServiceDetailViewProps) {
  const [previewItem, setPreviewItem] = useState<PortfolioItem | null>(null);
  const [requestHighlight, setRequestHighlight] = useState(false);

  useEffect(() => {
    if (!previewItem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewItem(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewItem]);

  const allPortfolio = [...extraPortfolioItems, ...PORTFOLIO_ITEMS];
  const matchingPortfolio = allPortfolio.filter(
    (item) =>
      hub.featuredPortfolioIds.includes(item.id) ||
      item.categories.some((cat) => hub.portfolioCategories.includes(cat))
  );

  const mappedSpecializations = SERVICE_CATALOGUE.filter((s) =>
    hub.mappedServiceCodes.includes(s.code)
  );

  const whatsAppHref = buildWhatsAppUrl(
    `Hello TEQUNORA MEDIA, I am exploring Service ${hub.code} (${hub.title}) and would like to request a project consultation.`
  );

  const handleRequestThisService = () => {
    hub.mappedServiceCodes.forEach((code) => {
      if (!selectedServices.includes(code)) {
        onToggleService(code);
      }
    });
    setRequestHighlight(true);
    const target = document.getElementById('service-inquiry-form');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' });
    }
    const input = document.getElementById('service-detail-form-name') as HTMLInputElement | null;
    if (input) {
      window.setTimeout(() => input.focus(), 350);
    }
    window.setTimeout(() => setRequestHighlight(false), 1800);
  };

  return (
    <section className="relative z-10 py-10 md:py-16">
      <div className="mx-auto max-w-[1280px] px-6 space-y-12">
        {/* Breadcrumb & Quick Switcher across A–H Services */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={onBackToServices}
              className="inline-flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to All Services</span>
            </button>

            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>TEQUNORA MEDIA</span>
              <span aria-hidden="true">/</span>
              <span>Services</span>
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {hub.code}. {hub.title}
              </span>
            </div>
          </div>

          <div
            role="navigation"
            aria-label="Switch service division"
            className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-1.5"
          >
            {SERVICE_HUBS.map((item) => {
              const active = item.code === hub.code;
              return (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => {
                    onSelectHub(item);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                  }`}
                >
                  {item.code}. {item.title}
                </button>
              );
            })}
          </div>
        </div>

        {/* 1. Dedicated Description + 5 & 6 Functional Action & Contact Controls */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 md:p-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-8 space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                  Service Division {hub.code}
                </span>
                <span aria-hidden="true">·</span>
                <span>{hub.tagline}</span>
              </div>

              <h1
                className="font-display text-3xl md:text-4xl font-bold tracking-tight text-slate-900 dark:text-white"
                style={{ textWrap: 'balance' }}
              >
                {hub.title}
              </h1>

              <p className="text-base leading-relaxed text-slate-600 dark:text-slate-300 max-w-3xl">
                {hub.description}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleRequestThisService}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Request This Service</span>
                  <ArrowRight className="h-4 w-4" />
                </button>

                <a
                  href={whatsAppHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>WhatsApp ({TEQUNORA_IDENTITY.whatsappNumber})</span>
                </a>

                <button
                  type="button"
                  onClick={() =>
                    onOpenEmailComposer({
                      subject: `Service Inquiry: ${hub.code}. ${hub.title}`,
                      message: `Hello TEQUNORA MEDIA Team,\n\nI would like to request information and a quote for:\nService: ${hub.code}. ${hub.title}\n\nProject Overview:\n[Describe your goals and timeline here]`,
                    })
                  }
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-blue-500 transition-colors whitespace-nowrap shrink-0"
                >
                  <Mail className="h-4 w-4" />
                  <span>Email ({TEQUNORA_IDENTITY.officialEmail})</span>
                </button>
              </div>
            </div>

            {/* Linked Core Services (01–13) Summary Panel */}
            <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060913] p-5 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Mapped Platform Capabilities
              </p>
              <div className="space-y-2.5">
                {mappedSpecializations.map((spec) => (
                  <div
                    key={spec.code}
                    className="border-b last:border-b-0 border-slate-200 dark:border-slate-800 pb-2.5 last:pb-0"
                  >
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      <span className="font-mono text-blue-600 dark:text-blue-400 mr-1.5">
                        {spec.code}.
                      </span>
                      {spec.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {spec.summary}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 3. Services Offered & 4. Client Benefits */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 md:p-8 space-y-5">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Scope & Deliverables
              </p>
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                Services Offered Under {hub.title}
              </h2>
            </div>

            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {hub.servicesOffered.map((serviceItem) => (
                <li
                  key={serviceItem}
                  className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#060913]/80 p-3.5 text-xs font-medium text-slate-800 dark:text-slate-100"
                >
                  <CheckCircle2 className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                  <span>{serviceItem}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 md:p-8 space-y-5">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Business Value
              </p>
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                Benefits to Clients
              </h2>
            </div>

            <div className="space-y-3">
              {hub.clientBenefits.map((benefit, idx) => (
                <div
                  key={benefit}
                  className="flex items-start gap-3 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#060913]/80 p-4"
                >
                  <span className="font-mono text-xs font-semibold text-amber-600 dark:text-amber-400 tabular-nums shrink-0 pt-0.5">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <p className="text-xs md:text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                    {benefit}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 2. Relevant Portfolio Projects & Media */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 md:p-8 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Relevant Portfolio Evidence
              </p>
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                Verified Work in {hub.title}
              </h2>
            </div>

            <button
              type="button"
              onClick={onOpenPortfolio}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              <span>Browse Full 9-Category Portfolio</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {matchingPortfolio.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-[#060913]/80 p-8 text-center space-y-3">
              <FolderOpen className="mx-auto h-8 w-8 text-slate-400" />
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Portfolio Projects Will Be Added Soon
              </h3>
              <p className="mx-auto max-w-xl text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                TEQUNORA MEDIA does not display fabricated sample work. Verified {hub.title.toLowerCase()} deliverables will be published here as client releases are cleared. Contact us via WhatsApp or email to request a tailored studio session or private capability samples.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleRequestThisService}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Book a {hub.title} Consultation</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {matchingPortfolio.slice(0, 6).map((item) => (
                <article
                  key={item.id}
                  className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060913]"
                >
                  {item.mediaType === 'youtube' && item.youtubeId ? (
                    <div className="aspect-video w-full bg-black">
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
                      onClick={() => setPreviewItem(item)}
                      className="group relative aspect-video w-full overflow-hidden bg-slate-950 text-left"
                    >
                      <video
                        src={`${item.src}#t=0.8`}
                        muted
                        playsInline
                        preload="metadata"
                        className="h-full w-full object-cover"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-slate-950 shadow-lg group-hover:scale-105 transition-transform">
                          <Play className="h-4 w-4 fill-current ml-0.5" />
                        </span>
                      </div>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPreviewItem(item)}
                      className="group relative aspect-video w-full overflow-hidden bg-slate-950 text-left"
                    >
                      <img
                        src={item.src}
                        alt={item.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                      <span className="absolute bottom-2.5 left-3 text-[11px] font-medium text-white">
                        {item.duration}
                      </span>
                    </button>
                  )}

                  <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
                    <div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {item.primaryCategory} · {item.year}
                      </p>
                      <h3 className="mt-1 font-display text-sm font-bold text-slate-900 dark:text-white">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                        {item.summary}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => setPreviewItem(item)}
                        className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        Inspect Project
                      </button>

                      {safeHttpUrl(item.externalUrl) && (
                        <a
                          href={safeHttpUrl(item.externalUrl)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-blue-600"
                        >
                          <span>Open Link</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        {/* 7. Embedded Functional Client Inquiry Form */}
        <div
          id="service-inquiry-form"
          className={`rounded-2xl border bg-white dark:bg-[#0D1322] p-6 md:p-8 transition-colors ${
            requestHighlight
              ? 'border-blue-600 ring-2 ring-blue-500/30'
              : 'border-slate-200 dark:border-slate-800'
          }`}
        >
          <div className="mb-6 space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Start Your {hub.title} Project
            </p>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Request This Service — Client Inquiry Form
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Submit your complete project specifications directly to TEQUNORA MEDIA ({TEQUNORA_IDENTITY.officialEmail}) or message us immediately on WhatsApp ({TEQUNORA_IDENTITY.whatsappNumber}).
            </p>
          </div>

          <ClientInquiryForm
            idPrefix="service-detail-form"
            defaultServiceRequested={`${hub.code}. ${hub.title}`}
            selectedServices={selectedServices}
            onToggleService={onToggleService}
            selectedLiveUi={selectedLiveUi}
            onToggleLiveUi={onToggleLiveUi}
            prefilledProjectNote=""
            authToken={authToken}
            currentUser={currentUser}
            onEnquirySubmitted={onEnquirySubmitted}
            onOpenWorkspace={onOpenWorkspace}
            onOpenPrivacyPolicy={onOpenPrivacyPolicy}
            onOpenEmailComposer={onOpenEmailComposer}
          />
        </div>
      </div>

      {/* Media Viewer Lightbox Modal */}
      {previewItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewItem.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 md:p-8 backdrop-blur-sm"
        >
          <div className="relative w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-800 bg-[#0A0F1D]">
            <div className="flex items-center justify-between gap-4 border-b border-slate-800 px-5 py-3.5">
              <div className="min-w-0">
                <p className="text-xs text-slate-400 truncate">
                  {previewItem.series} · {previewItem.primaryCategory}
                </p>
                <h3 className="font-display text-base font-bold text-white truncate">
                  {previewItem.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                aria-label="Close media viewer"
                className="rounded-lg border border-slate-700 p-2 text-slate-200 hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="aspect-video w-full bg-black">
              {previewItem.mediaType === 'youtube' && previewItem.youtubeId ? (
                <iframe
                  src={`https://www.youtube.com/embed/${previewItem.youtubeId}?autoplay=1&rel=0`}
                  title={previewItem.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              ) : previewItem.mediaType === 'video' ? (
                <video
                  src={previewItem.src}
                  controls
                  autoPlay
                  playsInline
                  className="h-full w-full object-contain"
                />
              ) : (
                <img
                  src={previewItem.src}
                  alt={previewItem.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 px-5 py-4">
              <p className="text-xs text-slate-300 max-w-2xl">{previewItem.details}</p>
              {safeHttpUrl(previewItem.externalUrl) && (
                <a
                  href={safeHttpUrl(previewItem.externalUrl)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <span>Visit Live Link</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
