import { CheckCircle2, Lock, MessageSquare, ShieldCheck, Star } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { GenuineRatingItem, ProjectStatus, RatingSummary } from '../data/tequnoraData';

interface RatingsSectionProps {
  currentUser: { id: string; name: string; role: 'client' | 'admin' } | null;
  authToken: string | null;
  refreshSignal?: number;
  onOpenWorkspace: () => void;
  onRatingSubmitted?: () => void;
}

interface EligibleProject {
  id: string;
  referenceCode: string;
  projectTitle: string;
  serviceRequested: string;
  status: ProjectStatus;
  ratingId?: string;
  ratingRevisionAuthorized?: boolean;
}

function StarRatingInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (score: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060913] px-3.5 py-2.5">
      <span className="text-xs font-medium text-slate-800 dark:text-slate-200">{label}</span>
      <div className="flex items-center gap-1" role="group" aria-label={label}>
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => onChange(star)}
            aria-label={`${star} out of 5 stars for ${label}`}
            aria-pressed={star <= value}
            className="p-0.5 transition-transform hover:scale-110"
          >
            <Star
              className={`h-4 w-4 ${
                star <= value
                  ? 'fill-amber-400 text-amber-400'
                  : 'text-slate-300 dark:text-slate-700'
              }`}
            />
          </button>
        ))}
        <span className="ml-1.5 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
          {value}/5
        </span>
      </div>
    </div>
  );
}

export function RatingsSection({
  currentUser,
  authToken,
  refreshSignal = 0,
  onOpenWorkspace,
  onRatingSubmitted,
}: RatingsSectionProps) {
  const [summary, setSummary] = useState<RatingSummary>({
    totalReviews: 0,
    averageOverall: 0,
    averageServiceQuality: 0,
    averageSatisfaction: 0,
    averageCommunication: 0,
    averageDeliveryTime: 0,
  });
  const [ratings, setRatings] = useState<GenuineRatingItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [eligibleProjects, setEligibleProjects] = useState<EligibleProject[]>([]);
  const [composerOpen, setComposerOpen] = useState(false);
  const [selectedEnquiryId, setSelectedEnquiryId] = useState('');
  const [overallRating, setOverallRating] = useState(5);
  const [serviceQualityRating, setServiceQualityRating] = useState(5);
  const [satisfactionRating, setSatisfactionRating] = useState(5);
  const [communicationRating, setCommunicationRating] = useState(5);
  const [deliveryTimeRating, setDeliveryTimeRating] = useState(5);
  const [feedback, setFeedback] = useState('');
  const [improvementSuggestions, setImprovementSuggestions] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const loadRatings = useCallback(async () => {
    try {
      const res = await fetch('/api/ratings');
      if (res.ok) {
        const data = await res.json();
        if (data.summary) setSummary(data.summary);
        if (Array.isArray(data.ratings)) setRatings(data.ratings);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const loadEligibleProjects = useCallback(async () => {
    if (!currentUser) {
      setEligibleProjects([]);
      return;
    }
    try {
      const headers: Record<string, string> = {};
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch('/api/enquiries?limit=50', {
        credentials: 'include',
        headers,
      });
      if (res.ok) {
        const data = await res.json();
        const completed = ((data.enquiries || []) as EligibleProject[]).filter(
          (p) => p.status === 'Completed' || p.status === 'Delivered'
        );
        setEligibleProjects(completed);
        const firstUnrated = completed.find(
          (p) => !p.ratingId || p.ratingRevisionAuthorized
        );
        if (firstUnrated) {
          setSelectedEnquiryId(firstUnrated.id);
        } else if (completed[0]) {
          setSelectedEnquiryId(completed[0].id);
        }
      }
    } catch {
      // Ignore transient errors
    }
  }, [currentUser, authToken]);

  useEffect(() => {
    loadRatings();
    loadEligibleProjects();
  }, [loadRatings, loadEligibleProjects, refreshSignal]);

  const handleSubmitRating = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!selectedEnquiryId) {
      setFormError('Select a completed or delivered project to submit a verified review.');
      return;
    }
    if (feedback.trim().length < 10) {
      setFormError('Please share your written feedback (minimum 10 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'TEQUNORA-Web',
      };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;

      const res = await fetch('/api/ratings', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          enquiryId: selectedEnquiryId,
          overallRating,
          serviceQualityRating,
          satisfactionRating,
          communicationRating,
          deliveryTimeRating,
          feedback: feedback.trim(),
          improvementSuggestions: improvementSuggestions.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'Could not submit rating.');
      } else {
        setFeedback('');
        setImprovementSuggestions('');
        setFormSuccess('Thank you! Your genuine verified review has been recorded.');
        await loadRatings();
        await loadEligibleProjects();
        onRatingSubmitted?.();
      }
    } catch {
      setFormError('Network error submitting your rating.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="reviews"
      className="relative z-10 border-t border-slate-200 dark:border-slate-800/80 py-16 md:py-24"
    >
      <div className="mx-auto max-w-[1280px] px-6 space-y-10">
        {/* Header & Exact Required Question */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-3xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Verified Client Satisfaction &amp; Genuine Reviews
            </p>
            <h2
              className="font-display text-3xl md:text-4xl font-bold tracking-tight text-slate-900 dark:text-white"
              style={{ textWrap: 'balance' }}
            >
              How satisfied are you with the services provided by TEQUNORA MEDIA?
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Every rating below is submitted exclusively by verified clients after a project is marked Completed or Delivered. Averages update dynamically from real submissions with zero fabricated reviews.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setComposerOpen((prev) => !prev)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
          >
            <Star className="h-4 w-4 fill-slate-950" />
            <span>{composerOpen ? 'Hide Rating Form' : 'Rate Us / Submit Review'}</span>
          </button>
        </div>

        {/* Dynamic Genuine Aggregate Summary */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Overall Rating
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {summary.totalReviews > 0 ? `${summary.averageOverall.toFixed(1)}/5` : '—'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Verified Reviews
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-blue-600 dark:text-blue-400 tabular-nums">
              {summary.totalReviews}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Service Quality
            </p>
            <p className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-white tabular-nums">
              {summary.totalReviews > 0 ? `${summary.averageServiceQuality.toFixed(1)}/5` : '—'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Customer Satisfaction
            </p>
            <p className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-white tabular-nums">
              {summary.totalReviews > 0 ? `${summary.averageSatisfaction.toFixed(1)}/5` : '—'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Communication
            </p>
            <p className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-white tabular-nums">
              {summary.totalReviews > 0 ? `${summary.averageCommunication.toFixed(1)}/5` : '—'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Delivery Time
            </p>
            <p className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-white tabular-nums">
              {summary.totalReviews > 0 ? `${summary.averageDeliveryTime.toFixed(1)}/5` : '—'}
            </p>
          </div>
        </div>

        {/* Genuine Rating Composer */}
        {composerOpen && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-5">
            {!currentUser ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                    <Lock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    <span>Sign In Required to Submit a Verified Review</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    To guarantee every review reflects a genuine completed service, sign in to the Client Account associated with your delivered project.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenWorkspace}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
                >
                  Sign In to Client Portal
                </button>
              </div>
            ) : eligibleProjects.length === 0 ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                <p className="text-slate-600 dark:text-slate-300">
                  Signed in as <strong>{currentUser.name}</strong>. You do not have any Completed or Delivered projects ready to rate yet—rating opens automatically as soon as your project is completed or delivered.
                </p>
                <button
                  type="button"
                  onClick={onOpenWorkspace}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 font-semibold text-slate-800 dark:text-slate-100 hover:border-blue-500 whitespace-nowrap"
                >
                  Check Project Status
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitRating} className="space-y-4">
                <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    How satisfied are you with the services provided by TEQUNORA MEDIA?
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    One verified rating is permitted per completed project unless an administrator authorizes a rating revision.
                  </p>
                </div>

                {formError && (
                  <p
                    role="alert"
                    className="rounded-lg border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs text-red-700 dark:text-red-300"
                  >
                    {formError}
                  </p>
                )}

                {formSuccess && (
                  <p
                    role="status"
                    className="flex items-center gap-2 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{formSuccess}</span>
                  </p>
                )}

                <div>
                  <label
                    htmlFor="rating-project-select"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Select Completed / Delivered Project *
                  </label>
                  <select
                    id="rating-project-select"
                    value={selectedEnquiryId}
                    onChange={(e) => setSelectedEnquiryId(e.target.value)}
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    {eligibleProjects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.referenceCode} — {p.projectTitle} ({p.status}
                        {p.ratingId && !p.ratingRevisionAuthorized ? ' · Already Rated' : ''})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <StarRatingInput
                    label="Overall Experience Rating"
                    value={overallRating}
                    onChange={setOverallRating}
                  />
                  <StarRatingInput
                    label="Service Quality Rating"
                    value={serviceQualityRating}
                    onChange={setServiceQualityRating}
                  />
                  <StarRatingInput
                    label="Customer Satisfaction Rating"
                    value={satisfactionRating}
                    onChange={setSatisfactionRating}
                  />
                  <StarRatingInput
                    label="Communication Rating"
                    value={communicationRating}
                    onChange={setCommunicationRating}
                  />
                  <StarRatingInput
                    label="Delivery-Time Rating"
                    value={deliveryTimeRating}
                    onChange={setDeliveryTimeRating}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="rating-feedback"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Written Customer Feedback *
                    </label>
                    <textarea
                      id="rating-feedback"
                      rows={3}
                      required
                      value={feedback}
                      onChange={(e) => setFeedback(e.target.value)}
                      placeholder="Share your genuine experience working with TEQUNORA MEDIA..."
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="rating-improvements"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Recommendations for Improvement (Optional)
                    </label>
                    <textarea
                      id="rating-improvements"
                      rows={3}
                      value={improvementSuggestions}
                      onChange={(e) => setImprovementSuggestions(e.target.value)}
                      placeholder="Any suggestions to help us serve you even better..."
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>{submitting ? 'Submitting Review...' : 'Submit Verified Rating'}</span>
                </button>
              </form>
            )}
          </div>
        )}

        {/* Genuine Review List */}
        {loading ? (
          <p className="text-center text-xs text-slate-500 dark:text-slate-400">
            Loading verified client reviews...
          </p>
        ) : ratings.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 bg-white/70 dark:bg-[#0D1322]/70 p-8 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              0 Verified Reviews Recorded Yet
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
              TEQUNORA MEDIA displays only authentic feedback submitted by clients after project delivery. No synthetic or placeholder reviews are ever shown.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {ratings.map((rev) => (
              <article
                key={rev.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`h-3.5 w-3.5 ${
                              s <= rev.overallRating
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-slate-300 dark:text-slate-700'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white tabular-nums">
                        {rev.overallRating}.0/5
                      </span>
                    </div>
                    <h3 className="mt-1.5 font-display text-base font-bold text-slate-900 dark:text-white">
                      {rev.projectTitle}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {rev.clientName} ({rev.organization}) · {rev.serviceRequested} ·{' '}
                      {rev.referenceCode}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {new Date(rev.createdAt).toLocaleDateString()}
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  “{rev.feedback}”
                </p>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  <span>Quality: {rev.serviceQualityRating}/5</span>
                  <span>Satisfaction: {rev.satisfactionRating}/5</span>
                  <span>Communication: {rev.communicationRating}/5</span>
                  <span>Delivery: {rev.deliveryTimeRating}/5</span>
                </div>

                {rev.improvementSuggestions && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-2">
                    <strong className="text-slate-800 dark:text-slate-200">Suggestion: </strong>
                    {rev.improvementSuggestions}
                  </p>
                )}

                {rev.adminResponse && (
                  <div className="rounded-lg border border-blue-200 dark:border-blue-900/70 bg-blue-50/50 dark:bg-blue-950/30 p-3 text-xs space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold text-blue-700 dark:text-blue-300">
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>Response from TEQUNORA MEDIA</span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300">{rev.adminResponse}</p>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
