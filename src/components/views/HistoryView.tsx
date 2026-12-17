import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import {
  REVIEW_DECISION_LABELS,
  SUITABILITY_LABELS,
  type DiagnosisStatus,
  type PharmaceuticalProduct,
  type RecommendationAssessment,
  type ReviewDecision,
  type SafetyAlert,
} from '../../types/clinical.ts';
import { formatDateTime } from '../../utils/format.ts';
import { Button, EmptyState, SlideOver, StatusText } from '../ui/Primitives.tsx';

export function HistoryView({
  assessments,
  products,
  alerts,
  onOpenInRecommender,
}: {
  assessments: RecommendationAssessment[];
  products: PharmaceuticalProduct[];
  alerts: SafetyAlert[];
  onOpenInRecommender: (assessmentId: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [reviewFilter, setReviewFilter] = useState<'all' | ReviewDecision>('all');
  const [diagnosisFilter, setDiagnosisFilter] = useState<'all' | DiagnosisStatus>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assessments.filter((a) => {
      if (reviewFilter !== 'all' && a.reviewStatus !== reviewFilter) return false;
      if (diagnosisFilter !== 'all' && a.diagnosisStatus !== diagnosisFilter) return false;
      if (!q) return true;
      return (
        a.patientSnapshot.displayLabel.toLowerCase().includes(q) ||
        a.patientSnapshot.patientCode.toLowerCase().includes(q) ||
        a.clinicalIndication.toLowerCase().includes(q) ||
        a.diagnosisText.toLowerCase().includes(q)
      );
    });
  }, [assessments, query, reviewFilter, diagnosisFilter]);

  const selected = useMemo(
    () => assessments.find((a) => a.id === selectedId) || null,
    [assessments, selectedId],
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Recommendation History</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Immutable archive of assessments, patient snapshots, versioned products, and recorded decisions
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by patient name, ID, indication, or diagnosis"
            aria-label="Search recommendation history"
            className="w-full min-h-[38px] rounded-md border border-hairline-strong bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinical-700"
          />
        </div>
        <select
          value={reviewFilter}
          onChange={(e) => setReviewFilter(e.target.value as 'all' | ReviewDecision)}
          aria-label="Filter by review status"
          className="min-h-[38px] rounded-md border border-hairline-strong bg-surface px-3 text-sm text-ink"
        >
          <option value="all">All review statuses</option>
          {(Object.keys(REVIEW_DECISION_LABELS) as ReviewDecision[]).map((status) => (
            <option key={status} value={status}>
              {REVIEW_DECISION_LABELS[status]}
            </option>
          ))}
        </select>
        <select
          value={diagnosisFilter}
          onChange={(e) => setDiagnosisFilter(e.target.value as 'all' | DiagnosisStatus)}
          aria-label="Filter by diagnosis status"
          className="min-h-[38px] rounded-md border border-hairline-strong bg-surface px-3 text-sm text-ink"
        >
          <option value="all">All diagnosis states</option>
          <option value="confirmed">Confirmed diagnosis</option>
          <option value="working">Working diagnosis</option>
          <option value="symptoms_only">Symptoms only</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={assessments.length === 0 ? 'No recorded assessments yet' : 'No matching assessments'}
          description={
            assessments.length === 0
              ? 'Completed suspension evaluations will be archived here with the exact patient snapshot and product versions evaluated.'
              : 'Adjust your search or status filters to locate prior assessments.'
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-md border border-hairline bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-hairline bg-canvas text-xs font-medium text-ink-muted">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Patient</th>
                <th className="px-4 py-3">Indication</th>
                <th className="px-4 py-3">Outcome</th>
                <th className="px-4 py-3">Review status</th>
                <th className="px-4 py-3 text-right">Alerts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {filtered.map((a) => {
                const count = alerts.filter((al) => al.assessmentId === a.id).length;
                return (
                  <tr
                    key={a.id}
                    onClick={() => setSelectedId(a.id)}
                    className="cursor-pointer transition-colors hover:bg-canvas"
                  >
                    <td className="px-4 py-3 font-mono text-xs text-ink-muted whitespace-nowrap tabular-nums">
                      {formatDateTime(a.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">{a.patientSnapshot.displayLabel}</p>
                      <p className="font-mono text-xs text-ink-subtle">{a.patientSnapshot.patientCode}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-ink">{a.clinicalIndication}</p>
                      <p className="text-xs text-ink-muted">{a.diagnosisStatus.replace('_', ' ')}</p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-ink-secondary">
                      {SUITABILITY_LABELS[a.overallOutcome]}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusText
                        tone={
                          a.reviewStatus === 'approved'
                            ? 'nominal'
                            : a.reviewStatus === 'rejected'
                              ? 'critical'
                              : a.reviewStatus === 'deferred'
                                ? 'neutral'
                                : 'caution'
                        }
                        label={REVIEW_DECISION_LABELS[a.reviewStatus]}
                      />
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-ink-secondary">
                      {count}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <SlideOver
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected ? `Assessment · ${selected.patientSnapshot.displayLabel}` : ''}
        subtitle={selected ? `${selected.patientSnapshot.patientCode} · ${formatDateTime(selected.createdAt)}` : undefined}
        width="max-w-2xl"
        footer={
          selected ? (
            <Button
              variant="primary"
              onClick={() => {
                const id = selected.id;
                setSelectedId(null);
                onOpenInRecommender(id);
              }}
            >
              Open in Recommender
            </Button>
          ) : undefined
        }
      >
        {selected ? (
          <div className="space-y-5 text-sm">
            <div>
              <h3 className="text-xs font-semibold text-ink-muted">Locked patient snapshot</h3>
              <p className="mt-1 text-ink">
                {selected.patientSnapshot.ageLabel} · {selected.patientSnapshot.weightKg.toFixed(1)} kg ·{' '}
                {selected.patientSnapshot.sex.replace('_', ' ')}
              </p>
              <p className="mt-1 text-xs text-ink-secondary">
                Allergies: {selected.patientSnapshot.allergiesSummary.join(', ') || 'None recorded'}
              </p>
              <p className="text-xs text-ink-secondary">
                Active meds: {selected.patientSnapshot.activeMedicationsSummary.join(', ') || 'None recorded'}
              </p>
            </div>

            <div className="border-t border-hairline pt-4">
              <h3 className="text-xs font-semibold text-ink-muted">Clinical indication</h3>
              <p className="mt-1 font-medium text-ink">{selected.clinicalIndication}</p>
              <p className="text-xs text-ink-secondary">
                Diagnosis status: {selected.diagnosisStatus.replace('_', ' ')}
                {selected.diagnosisText ? ` · ${selected.diagnosisText}` : ''}
              </p>
            </div>

            <div className="border-t border-hairline pt-4">
              <h3 className="text-xs font-semibold text-ink-muted">Evaluated candidates ({selected.results.length})</h3>
              {selected.results.length === 0 ? (
                <p className="mt-1 text-xs text-ink-muted">No candidates evaluated.</p>
              ) : (
                <ul className="mt-2 divide-y divide-hairline">
                  {selected.results.map((r) => {
                    const prod = products.find((p) => p.id === r.productId);
                    return (
                      <li key={r.id} className="py-2 text-xs">
                        <p className="font-medium text-ink">
                          {prod?.genericName || r.productId} (v{r.productVersion}) — {SUITABILITY_LABELS[r.suitability]}
                        </p>
                        <p className="text-ink-muted">{r.inclusionRationale}</p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="border-t border-hairline pt-4">
              <h3 className="text-xs font-semibold text-ink-muted">Professional review</h3>
              {selected.review ? (
                <div className="mt-1 space-y-1 text-xs text-ink-secondary">
                  <p className="font-medium text-ink">
                    {REVIEW_DECISION_LABELS[selected.review.decision]} by {selected.review.reviewerName}
                  </p>
                  <p>{selected.review.justification}</p>
                </div>
              ) : (
                <p className="mt-1 text-xs text-ink-muted">Pending review.</p>
              )}
            </div>
          </div>
        ) : null}
      </SlideOver>
    </div>
  );
}
