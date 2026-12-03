import {
  ArrowRight,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  HelpCircle,
  Search,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { FAQ_ITEMS, type FaqCategory } from '../data/tequnoraData';

interface FaqSectionProps {
  onRequestConsultation: (prefillNote: string) => void;
  onJumpToGuidelines: () => void;
  onOpenWorkspace: () => void;
}

const TOPIC_TABS: Array<'All Topics' | FaqCategory> = [
  'All Topics',
  'Timelines',
  'Pricing Models',
  'Engagement Process',
  'Scope & Support',
];

export function FaqSection({
  onRequestConsultation,
  onJumpToGuidelines,
  onOpenWorkspace,
}: FaqSectionProps) {
  const [activeTopic, setActiveTopic] = useState<'All Topics' | FaqCategory>('All Topics');
  const [searchQuery, setSearchQuery] = useState('');
  const [openIds, setOpenIds] = useState<string[]>(() => [FAQ_ITEMS[0]?.id].filter(Boolean));

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      const matchesTopic = activeTopic === 'All Topics' || item.category === activeTopic;
      if (!matchesTopic) return false;
      if (!q) return true;

      return (
        item.question.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.scopeNote.toLowerCase().includes(q) ||
        item.answer.some((p) => p.toLowerCase().includes(q)) ||
        Boolean(item.highlights?.some((h) => h.toLowerCase().includes(q)))
      );
    });
  }, [activeTopic, searchQuery]);

  const allVisibleExpanded =
    filteredItems.length > 0 && filteredItems.every((item) => openIds.includes(item.id));

  const toggleItem = (id: string) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((existing) => existing !== id) : [...prev, id]
    );
  };

  const handleToggleAllVisible = () => {
    if (allVisibleExpanded) {
      const visibleSet = new Set(filteredItems.map((i) => i.id));
      setOpenIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      setOpenIds((prev) => Array.from(new Set([...prev, ...filteredItems.map((i) => i.id)])));
    }
  };

  const handleResetFilters = () => {
    setActiveTopic('All Topics');
    setSearchQuery('');
  };

  const handleActionClick = (action: NonNullable<(typeof FAQ_ITEMS)[number]['action']>) => {
    if (action.target === 'prefill-quote') {
      onRequestConsultation(action.prefillNote || 'Custom Quote & Timeline Inquiry');
    } else if (action.target === 'guidelines') {
      onJumpToGuidelines();
    } else {
      onOpenWorkspace();
    }
  };

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="relative z-10 py-16 md:py-24 border-t border-slate-200/80 dark:border-slate-800/80"
    >
      <div className="mx-auto max-w-[1280px] px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Sticky Summary, Live Search & Escalation Actions */}
          <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-5">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <HelpCircle className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                <span className="font-semibold text-blue-600 dark:text-blue-400">
                  Frequently Asked Questions
                </span>
                <span aria-hidden="true">·</span>
                <span>Client Guide</span>
              </div>

              <h2
                id="faq-heading"
                className="font-display text-3xl md:text-4xl font-bold tracking-tight text-slate-900 dark:text-white"
                style={{ textWrap: 'balance' }}
              >
                Clarity on Timelines, Pricing, and Delivery
              </h2>

              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Review how TEQUNORA scopes custom quotes, milestone-gated payment tiers, and
                retainers alongside expected delivery timelines and our 8-step client engagement
                process.
              </p>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search Frequently Asked Questions"
                placeholder="Search timelines, quotes, milestones, retainers..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] pl-10 pr-9 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear FAQ search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Live Count & Escalation Card */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Questions shown</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                  {String(filteredItems.length).padStart(2, '0')} /{' '}
                  {String(FAQ_ITEMS.length).padStart(2, '0')}
                </span>
              </div>

              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Have a specific requirement or combined software and film brief? Submit your project
                details directly or track active quotes in your client workspace.
              </p>

              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    onRequestConsultation(
                      'Custom Quote, Timeline & Engagement Consultation Inquiry'
                    )
                  }
                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <span>Ask a Project Question</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={onOpenWorkspace}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-blue-500 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  Open Client Portal
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Topic Filter Tabs + Expandable Accordion */}
          <div className="lg:col-span-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Interactive Segmented Topic Filter Buttons */}
              <div
                role="tablist"
                aria-label="Filter FAQ by topic"
                className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-1"
              >
                {TOPIC_TABS.map((topic) => {
                  const active = activeTopic === topic;
                  return (
                    <button
                      key={topic}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTopic(topic)}
                      className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                        active
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      {topic}
                    </button>
                  );
                })}
              </div>

              {/* Expand / Collapse All Control */}
              {filteredItems.length > 0 && (
                <button
                  type="button"
                  onClick={handleToggleAllVisible}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  {allVisibleExpanded ? (
                    <>
                      <ChevronsDownUp className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                      <span>Collapse All</span>
                    </>
                  ) : (
                    <>
                      <ChevronsUpDown className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                      <span>Expand All</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {filteredItems.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-10 text-center space-y-3">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  No FAQ entries matched “{searchQuery || activeTopic}”.
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Try clearing your search terms or switching back to all topics.
                </p>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="inline-flex min-h-[40px] items-center rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
                  >
                    Reset Filters
                  </button>
                </div>
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] divide-y divide-slate-200 dark:divide-slate-800/80">
                {filteredItems.map((item) => {
                  const isOpen = openIds.includes(item.id);
                  const triggerId = `faq-trigger-${item.id}`;
                  const panelId = `faq-panel-${item.id}`;

                  return (
                    <div
                      key={item.id}
                      className={`transition-colors ${
                        isOpen ? 'bg-slate-50/70 dark:bg-slate-900/40' : ''
                      }`}
                    >
                      <h3>
                        <button
                          type="button"
                          id={triggerId}
                          aria-expanded={isOpen}
                          aria-controls={panelId}
                          onClick={() => toggleItem(item.id)}
                          className="flex w-full items-start justify-between gap-4 px-5 py-5 text-left hover:bg-slate-50 dark:hover:bg-slate-900/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500"
                        >
                          <div className="flex items-start gap-4 min-w-0">
                            <span
                              className={`font-mono text-xs font-semibold tabular-nums pt-1 shrink-0 ${
                                isOpen
                                  ? 'text-blue-600 dark:text-blue-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {item.code}
                            </span>

                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                                <span className="font-medium text-blue-600 dark:text-blue-400">
                                  {item.category}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{item.scopeNote}</span>
                              </div>
                              <p className="font-display text-base md:text-lg font-semibold text-slate-900 dark:text-white leading-snug">
                                {item.question}
                              </p>
                            </div>
                          </div>

                          <ChevronDown
                            aria-hidden="true"
                            className={`h-5 w-5 text-slate-400 shrink-0 mt-1 transition-transform duration-200 ${
                              isOpen ? 'rotate-180 text-blue-600 dark:text-blue-400' : ''
                            }`}
                          />
                        </button>
                      </h3>

                      {isOpen && (
                        <div
                          id={panelId}
                          role="region"
                          aria-labelledby={triggerId}
                          className="px-5 pb-6 pl-13 md:pl-14 pr-6 space-y-4"
                        >
                          <div className="space-y-3 max-w-3xl">
                            {item.answer.map((paragraph, idx) => (
                              <p
                                key={idx}
                                className="text-sm md:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300"
                              >
                                {paragraph}
                              </p>
                            ))}
                          </div>

                          {item.highlights && item.highlights.length > 0 && (
                            <ul className="space-y-2 pt-1 max-w-3xl">
                              {item.highlights.map((point, idx) => (
                                <li
                                  key={idx}
                                  className="flex items-start gap-2.5 text-xs md:text-sm leading-relaxed text-slate-700 dark:text-slate-200"
                                >
                                  <span
                                    aria-hidden="true"
                                    className="font-mono text-[11px] font-semibold text-blue-600 dark:text-blue-400 pt-0.5 tabular-nums shrink-0"
                                  >
                                    {String(idx + 1).padStart(2, '0')}.
                                  </span>
                                  <span>{point}</span>
                                </li>
                              ))}
                            </ul>
                          )}

                          {item.action && (
                            <div className="pt-1">
                              <button
                                type="button"
                                onClick={() => handleActionClick(item.action!)}
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-blue-200 dark:border-blue-800/80 bg-blue-50/70 dark:bg-blue-950/30 px-3.5 py-2 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                              >
                                <span>{item.action.label}</span>
                                <ArrowRight className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
