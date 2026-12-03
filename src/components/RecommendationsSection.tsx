import { CheckCircle2, Lightbulb, MessageSquare, Send } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  RECOMMENDATION_CATEGORIES,
  type RecommendationCategory,
  type RecommendationItem,
} from '../data/tequnoraData';

interface RecommendationsSectionProps {
  currentUser: { name: string; email: string } | null;
  authToken: string | null;
  refreshSignal?: number;
  onRecommendationSubmitted?: () => void;
}

export function RecommendationsSection({
  currentUser,
  authToken,
  refreshSignal = 0,
  onRecommendationSubmitted,
}: RecommendationsSectionProps) {
  const [items, setItems] = useState<RecommendationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [category, setCategory] = useState<RecommendationCategory>('New Features');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [name, setName] = useState(currentUser?.name ?? '');
  const [email, setEmail] = useState(currentUser?.email ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (currentUser) {
      setName((prev) => prev || currentUser.name);
      setEmail((prev) => prev || currentUser.email);
    }
  }, [currentUser]);

  const loadRecommendations = useCallback(async () => {
    try {
      const res = await fetch('/api/recommendations');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.recommendations)) {
          setItems(data.recommendations);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecommendations();
  }, [loadRecommendations, refreshSignal]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (title.trim().length < 3) {
      setErrorMsg('Please enter a short idea or suggestion title (minimum 3 characters).');
      return;
    }
    if (message.trim().length < 10) {
      setErrorMsg('Please describe your recommendation (minimum 10 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'TEQUNORA-Web',
      };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;

      const res = await fetch('/api/recommendations', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          category,
          title: title.trim(),
          message: message.trim(),
          name: name.trim(),
          email: email.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not submit your recommendation.');
      } else {
        setTitle('');
        setMessage('');
        setSuccessMsg('Thank you! Your recommendation has been sent to our leadership team.');
        await loadRecommendations();
        onRecommendationSubmitted?.();
      }
    } catch {
      setErrorMsg('Network error submitting recommendation. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="ideas"
      className="relative z-10 border-t border-slate-200 dark:border-slate-800/80 bg-white/50 dark:bg-[#070B16]/75 py-16 md:py-24"
    >
      <div className="mx-auto max-w-[1280px] px-6 space-y-10">
        <div className="max-w-3xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
            Client Recommendation &amp; Suggestion Centre
          </p>
          <h2
            className="font-display text-3xl md:text-4xl font-bold tracking-tight text-slate-900 dark:text-white uppercase"
            style={{ textWrap: 'balance' }}
          >
            SHARE YOUR IDEAS AND RECOMMENDATIONS
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Help shape the future of TEQUNORA MEDIA. Visitors and clients can recommend new platform features, service enhancements, or brand-new services directly to our product &amp; studio team.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Submission Form */}
          <form
            onSubmit={handleSubmit}
            noValidate
            className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-4"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Lightbulb className="h-4 w-4 text-amber-500 shrink-0" />
              <span>Submit an Idea or Suggestion</span>
            </div>

            {errorMsg && (
              <p
                role="alert"
                className="rounded-lg border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs text-red-700 dark:text-red-300"
              >
                {errorMsg}
              </p>
            )}

            {successMsg && (
              <p
                role="status"
                className="flex items-center gap-2 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{successMsg}</span>
              </p>
            )}

            <div>
              <label
                htmlFor="idea-category"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Recommendation Category *
              </label>
              <select
                id="idea-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as RecommendationCategory)}
                className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
              >
                {RECOMMENDATION_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="idea-title"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Idea Subject / Title *
              </label>
              <input
                id="idea-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Add Live Milestone Video Review Timestamps"
                className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="idea-message"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Your Recommendation or Idea *
              </label>
              <textarea
                id="idea-message"
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe the new feature, service addition, or website improvement you would love to see..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="idea-name"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Your Name (Optional)
                </label>
                <input
                  id="idea-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Community Visitor"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="idea-email"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Contact Email (Optional)
                </label>
                <input
                  id="idea-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Optional for follow-up"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{submitting ? 'Sending Recommendation...' : 'Submit Recommendation'}</span>
            </button>
          </form>

          {/* Submitted Suggestions & Team Responses */}
          <div className="lg:col-span-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Recent Community Suggestions ({items.length})
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Reviewed directly by TEQUNORA Administrators
              </span>
            </div>

            {loading ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Loading suggestions...
              </p>
            ) : items.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No suggestions submitted yet. Share the first idea using the form to help guide upcoming TEQUNORA updates.
              </div>
            ) : (
              <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
                {items.map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-blue-600 dark:text-blue-400">
                        {rec.category}
                      </span>
                      <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                        {rec.status}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      {rec.title}
                    </h4>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {rec.message}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Submitted by {rec.name} · {new Date(rec.createdAt).toLocaleDateString()}
                    </p>
                    {rec.adminResponse && (
                      <div className="rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/30 p-3 text-xs space-y-1">
                        <div className="flex items-center gap-1.5 font-semibold text-blue-700 dark:text-blue-300">
                          <MessageSquare className="h-3.5 w-3.5" />
                          <span>TEQUNORA Team Response</span>
                        </div>
                        <p className="text-slate-700 dark:text-slate-300">{rec.adminResponse}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
