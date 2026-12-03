import {
  Activity,
  Check,
  Cpu,
  Layers,
  MousePointerClick,
  Plus,
  Sliders,
  Sparkles,
  Wand2,
  Waves,
  Zap,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { LIVE_UI_TECHNOLOGIES, type LiveUITech } from '../data/tequnoraData';

interface LiveUISectionProps {
  selectedModules: string[];
  onToggleModule: (moduleName: string) => void;
  reducedMotion: boolean;
}

export function LiveUISection({
  selectedModules,
  onToggleModule,
  reducedMotion,
}: LiveUISectionProps) {
  const [activeId, setActiveId] = useState<string>(LIVE_UI_TECHNOLOGIES[0].id);
  const activeTech: LiveUITech =
    LIVE_UI_TECHNOLOGIES.find((t) => t.id === activeId) ?? LIVE_UI_TECHNOLOGIES[0];

  // Interactive states for the live sandbox demos
  const [dynamicPersona, setDynamicPersona] = useState<'creator' | 'enterprise' | 'developer'>('enterprise');
  const [reactiveEmail, setReactiveEmail] = useState('');
  const [realtimeValues, setRealtimeValues] = useState([68, 84, 73, 91]);
  const [generativePrompt, setGenerativePrompt] = useState('Smart Agriculture Analytics');
  const [microToggle, setMicroToggle] = useState(true);
  const [vfxGlowPos, setVfxGlowPos] = useState({ x: 50, y: 50 });
  const [fluidExpanded, setFluidExpanded] = useState(false);

  useEffect(() => {
    if (activeTech.demoMode !== 'realtime') return;
    const interval = window.setInterval(() => {
      setRealtimeValues((prev) =>
        prev.map((v) => {
          const delta = Math.round((Math.random() - 0.5) * 10);
          return Math.max(28, Math.min(98, v + delta));
        })
      );
    }, 1600);
    return () => window.clearInterval(interval);
  }, [activeTech.demoMode]);

  const isSelected = selectedModules.includes(activeTech.name);

  return (
    <section
      id="live-ui"
      className="relative z-10 border-t border-slate-200 dark:border-slate-800/80 py-16 md:py-24"
    >
      <div className="mx-auto max-w-[1280px] px-6">
        {/* Section Heading */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-12">
          <div className="lg:col-span-6 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Interactive Interface Architecture
            </p>
            <h2
              className="font-display text-3xl md:text-4xl font-bold tracking-tight text-slate-900 dark:text-white"
              style={{ textWrap: 'balance' }}
            >
              Live UI & Immersive Experience Development
            </h2>
            <p className="text-base font-medium text-slate-700 dark:text-slate-200">
              Transforming Static Websites into Living, Interactive Digital Experiences.
            </p>
          </div>

          <div className="lg:col-span-6 space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            <p>
              TEQUNORA provides advanced Live UI, motion design, interactive interface development
              and immersive visual experience enhancement services designed to transform ordinary
              websites and applications into visually dynamic, responsive and engaging digital
              environments.
            </p>
            <p>
              These enhancements integrate directly into existing websites, newly developed
              applications, landing pages, portfolios, dashboards and digital platforms without
              compromising existing functionality.
            </p>
          </div>
        </div>

        {/* Interactive 12-Technology Explorer */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left selector grid (12 Live UI Modules) */}
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
            {LIVE_UI_TECHNOLOGIES.map((tech) => {
              const active = tech.id === activeTech.id;
              const added = selectedModules.includes(tech.name);
              return (
                <button
                  key={tech.id}
                  type="button"
                  onClick={() => setActiveId(tech.id)}
                  className={`group flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                    active
                      ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/35'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono tabular-nums">{tech.code}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{tech.subtitle}</span>
                    </div>
                    <p className="mt-0.5 font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {tech.name}
                    </p>
                  </div>
                  {added && (
                    <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400 whitespace-nowrap shrink-0">
                      Selected
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right Live Interactive Preview & Capabilities */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 md:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono tabular-nums">{activeTech.code}</span>
                  <span aria-hidden="true">/</span>
                  <span>{activeTech.subtitle}</span>
                </div>
                <h3 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
                  {activeTech.name}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => onToggleModule(activeTech.name)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-blue-500'
                }`}
              >
                {isSelected ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                <span>{isSelected ? 'Included in Request' : 'Add to Project Brief'}</span>
              </button>
            </div>

            <p className="mt-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {activeTech.description}
            </p>

            {/* Live Interactive Demonstration Sandbox */}
            <div className="mt-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060913] p-5">
              <div className="mb-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  Interactive Demonstration — {activeTech.name}
                </span>
                <span>Try controls below</span>
              </div>

              {activeTech.demoMode === 'dynamic' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {(['enterprise', 'creator', 'developer'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setDynamicPersona(mode)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                          dynamicPersona === mode
                            ? 'bg-blue-600 text-white'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        {mode} View
                      </button>
                    ))}
                  </div>
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {dynamicPersona === 'enterprise'
                        ? 'Enterprise Operations Layout'
                        : dynamicPersona === 'creator'
                          ? 'Creator Media Studio Layout'
                          : 'Developer API & GitHub Integration Layout'}
                    </p>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      {dynamicPersona === 'enterprise'
                        ? 'Adapts navigation, reporting tables, and multi-team permissions automatically.'
                        : dynamicPersona === 'creator'
                          ? 'Prioritizes high-resolution video reels, audio mastering, and brand assets.'
                          : 'Surfaces repository links, automated QA pipelines, and live endpoint logs.'}
                    </p>
                  </div>
                </div>
              )}

              {(activeTech.demoMode === 'animated' ||
                activeTech.demoMode === 'motion' ||
                activeTech.demoMode === 'immersive') && (
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { title: 'Reveal', icon: Layers, offset: 0 },
                    { title: 'Depth', icon: Sparkles, offset: 1 },
                    { title: 'Velocity', icon: Zap, offset: 2 },
                  ].map((card) => {
                    const Icon = card.icon;
                    return (
                      <motion.div
                        key={card.title}
                        whileHover={reducedMotion ? undefined : { y: -4, scale: 1.02 }}
                        transition={{ duration: 0.18 }}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-3.5 text-center"
                      >
                        <Icon className="mx-auto h-5 w-5 text-blue-600 dark:text-blue-400" />
                        <p className="mt-2 text-xs font-semibold text-slate-900 dark:text-white">
                          {card.title}
                        </p>
                      </motion.div>
                    );
                  })}
                </div>
              )}

              {activeTech.demoMode === 'interactive' && (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <MousePointerClick className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                    <span className="text-xs text-slate-600 dark:text-slate-300">
                      Hover, keyboard focus, and expandable component response test
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFluidExpanded((p) => !p)}
                    className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-transform active:scale-95"
                  >
                    {fluidExpanded ? 'Collapse Panel' : 'Expand Interactive Panel'}
                  </button>
                  {fluidExpanded && (
                    <div className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-3 text-xs text-slate-600 dark:text-slate-300">
                      Keyboard-accessible expandable section triggered with smooth transition and
                      zero layout overflow.
                    </div>
                  )}
                </div>
              )}

              {activeTech.demoMode === 'ambient' && (
                <div className="relative overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 bg-gradient-to-r from-blue-600/15 via-slate-900/10 to-amber-500/15 p-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Waves className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        Ambient Particle Network Active in Background
                      </span>
                    </div>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Respects reduced motion
                    </span>
                  </div>
                </div>
              )}

              {activeTech.demoMode === 'reactive' && (
                <div className="space-y-2">
                  <label htmlFor="reactive-demo-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Live Input Feedback Validation
                  </label>
                  <input
                    id="reactive-demo-input"
                    type="email"
                    value={reactiveEmail}
                    onChange={(e) => setReactiveEmail(e.target.value)}
                    placeholder="Type an email address to test live state feedback..."
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                  />
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {reactiveEmail.length === 0
                      ? 'Awaiting input'
                      : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reactiveEmail)
                        ? 'Valid email format verified'
                        : 'Continue typing a complete email address (e.g. name@domain.com)'}
                  </p>
                </div>
              )}

              {activeTech.demoMode === 'fluid' && (
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    <Sliders className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                    <span className="text-xs text-slate-600 dark:text-slate-300">
                      Adaptive layout transition state: {fluidExpanded ? 'Expanded' : 'Compact'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFluidExpanded((prev) => !prev)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-blue-500"
                  >
                    Toggle Layout State
                  </button>
                </div>
              )}

              {activeTech.demoMode === 'vfx' && (
                <div
                  onPointerMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setVfxGlowPos({
                      x: Math.round(((e.clientX - rect.left) / rect.width) * 100),
                      y: Math.round(((e.clientY - rect.top) / rect.height) * 100),
                    });
                  }}
                  style={{
                    background: `radial-gradient(220px circle at ${vfxGlowPos.x}% ${vfxGlowPos.y}%, rgba(37, 99, 235, 0.25), transparent 70%)`,
                  }}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 text-center transition-colors"
                >
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    Interactive Pointer Lighting Response
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    Cursor Illumination Origin: {vfxGlowPos.x}% · {vfxGlowPos.y}%
                  </p>
                </div>
              )}

              {activeTech.demoMode === 'realtime' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {['Requests', 'Engagement', 'Throughput', 'Reliability'].map((label, idx) => (
                    <div
                      key={label}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-3"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span>{label}</span>
                        <Activity className="h-3.5 w-3.5 text-blue-500" />
                      </div>
                      <p className="mt-1 font-mono text-lg font-semibold text-slate-900 dark:text-white tabular-nums">
                        {realtimeValues[idx]}%
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {activeTech.demoMode === 'generative' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {[
                      'Smart Agriculture Analytics',
                      'Clean Energy Microgrid UI',
                      'Global Creator Storefront',
                    ].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setGenerativePrompt(preset)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                          generativePrompt === preset
                            ? 'bg-blue-600 text-white'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-start gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-3.5">
                    <Wand2 className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        Generated Layout Blueprint: {generativePrompt}
                      </p>
                      <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                        Automatically composes KPI telemetry strips, contextual actions, and
                        domain-matched visualization modules.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {activeTech.demoMode === 'micro' && (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <Cpu className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                    <span className="text-xs text-slate-600 dark:text-slate-300">
                      150ms tactile state feedback switch
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={microToggle}
                    onClick={() => setMicroToggle((p) => !p)}
                    className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors duration-150 ${
                      microToggle ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform duration-150 ${
                        microToggle ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              )}
            </div>

            {/* Capabilities Grid */}
            <div className="mt-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                Included Capabilities
              </p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {activeTech.capabilities.map((cap) => (
                  <li
                    key={cap}
                    className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200"
                  >
                    <Check className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    <span>{cap}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
