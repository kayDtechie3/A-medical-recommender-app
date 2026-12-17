import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import {
  ALERT_CATEGORY_LABELS,
  REVIEW_DECISION_LABELS,
  ROLE_LABELS,
  SUITABILITY_LABELS,
  SUSPENSION_TYPE_LABELS,
  type PharmaceuticalProduct,
  type RecommendationAssessment,
  type SafetyAlert,
} from '../../types/clinical.ts';
import { downloadCsv, formatDateTime } from '../../utils/format.ts';
import { Button, EmptyState, SegmentedTabs, SelectInput } from '../ui/Primitives.tsx';

export function ReportsView({
  assessments,
  products,
  alerts,
  onLogExport,
}: {
  assessments: RecommendationAssessment[];
  products: PharmaceuticalProduct[];
  alerts: SafetyAlert[];
  onLogExport: (reportLabel: string) => void;
}) {
  const [reportType, setReportType] = useState<'assessment' | 'safety' | 'formulary'>('assessment');
  const [selectedAssessmentId, setSelectedAssessmentId] = useState(assessments[0]?.id || '');

  const assessment = useMemo(
    () => assessments.find((a) => a.id === selectedAssessmentId) || assessments[0] || null,
    [assessments, selectedAssessmentId],
  );
  const activeProducts = useMemo(() => products.filter((p) => p.approvalStatus === 'active'), [products]);

  const handlePrint = () => {
    onLogExport(`Printed ${reportType} report`);
    window.print();
  };

  const handleExportCsv = () => {
    if (reportType === 'safety') {
      downloadCsv(
        'safety-alerts-report.csv',
        ['Alert ID', 'Priority', 'Category', 'Title', 'Explanation', 'Acknowledged', 'Acknowledged By', 'Created At'],
        alerts.map((a) => [
          a.id,
          a.priority,
          ALERT_CATEGORY_LABELS[a.category],
          a.title,
          a.explanation,
          a.acknowledged ? 'Yes' : 'No',
          a.acknowledgedByName || '',
          a.createdAt,
        ]),
      );
      onLogExport('Exported safety alerts CSV');
      return;
    }
    if (reportType === 'formulary') {
      downloadCsv(
        'active-suspension-formulary.csv',
        ['Generic Name', 'Brand Name', 'Active Ingredients', 'Therapeutic Class', 'Type', 'Concentration', 'Registration Number', 'Availability', 'Version'],
        activeProducts.map((p) => [
          p.genericName,
          p.brandName,
          p.activeIngredients.join('; '),
          p.therapeuticClass,
          p.formulations[0] ? SUSPENSION_TYPE_LABELS[p.formulations[0].suspensionType] : '',
          p.formulations[0]?.concentrationDisplay || '',
          p.registrationNumber || 'Pending verification',
          p.availabilityStatus,
          p.version,
        ]),
      );
      onLogExport('Exported active formulary CSV');
      return;
    }
    if (assessment) {
      downloadCsv(
        `assessment-${assessment.patientSnapshot.patientCode}.csv`,
        ['Assessment ID', 'Patient ID', 'Indication', 'Diagnosis Status', 'Outcome', 'Review Status', 'Reviewer', 'Justification'],
        [
          [
            assessment.id,
            assessment.patientSnapshot.patientCode,
            assessment.clinicalIndication,
            assessment.diagnosisStatus,
            SUITABILITY_LABELS[assessment.overallOutcome],
            REVIEW_DECISION_LABELS[assessment.reviewStatus],
            assessment.review?.reviewerName || '',
            assessment.review?.justification || '',
          ],
        ],
      );
      onLogExport(`Exported assessment report CSV (${assessment.id})`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between no-print">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Reports</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Printable documentation and sanitized CSV exports for institutional audit review
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={
              (reportType === 'assessment' && !assessment) ||
              (reportType === 'safety' && alerts.length === 0) ||
              (reportType === 'formulary' && activeProducts.length === 0)
            }
            onClick={handleExportCsv}
          >
            <Download className="h-4 w-4" />
            <span>Export CSV</span>
          </Button>
          <Button variant="primary" size="sm" onClick={handlePrint}>
            <Printer className="h-4 w-4" />
            <span>Print report</span>
          </Button>
        </div>
      </div>

      <div className="no-print">
        <SegmentedTabs
          ariaLabel="Report type"
          value={reportType}
          onChange={setReportType}
          items={[
            { value: 'assessment', label: 'Assessment report', count: assessments.length },
            { value: 'safety', label: 'Safety alerts', count: alerts.length },
            { value: 'formulary', label: 'Active formulary', count: activeProducts.length },
          ]}
        />
      </div>

      {reportType === 'assessment' ? (
        assessments.length === 0 ? (
          <EmptyState
            title="No assessments available for reporting"
            description="Run a suspension assessment to generate a structured, printable clinical decision-support report."
          />
        ) : (
          <div className="space-y-4">
            <div className="max-w-md no-print">
              <SelectInput
                label="Select assessment"
                value={assessment?.id || ''}
                onChange={(e) => setSelectedAssessmentId(e.target.value)}
              >
                {assessments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.patientSnapshot.patientCode} — {a.clinicalIndication} ({formatDateTime(a.createdAt)})
                  </option>
                ))}
              </SelectInput>
            </div>

            {assessment ? (
              <article className="space-y-5 rounded-md border border-hairline bg-surface p-6 text-sm print-surface">
                <header className="border-b border-hairline pb-4">
                  <p className="text-xs font-medium text-clinical-700">AI Suspension Recommender</p>
                  <h2 className="mt-1 text-xl font-bold text-ink">Clinical Suspension Assessment Report</h2>
                  <p className="mt-1 text-xs text-ink-muted">
                    Generated {formatDateTime(new Date().toISOString())} · Assessment ID{' '}
                    <span className="font-mono">{assessment.id}</span>
                  </p>
                </header>

                <p className="rounded border border-hairline bg-canvas px-3 py-2 text-xs text-ink-muted">
                  Intended-use notice: Decision-support documentation only. Does not constitute an autonomous prescription or certified medical-device output.
                </p>

                <dl className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <dt className="text-xs text-ink-muted">Patient</dt>
                    <dd className="font-medium text-ink">
                      {assessment.patientSnapshot.displayLabel} ({assessment.patientSnapshot.patientCode})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">Age / Weight</dt>
                    <dd className="font-medium text-ink">
                      {assessment.patientSnapshot.ageLabel} · {assessment.patientSnapshot.weightKg.toFixed(1)} kg
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">Indication / Diagnosis</dt>
                    <dd className="font-medium text-ink">
                      {assessment.clinicalIndication} ({assessment.diagnosisStatus.replace('_', ' ')})
                    </dd>
                  </div>
                </dl>

                <div className="border-t border-hairline pt-4">
                  <h3 className="font-semibold text-ink">Candidate evaluation summary</h3>
                  {assessment.results.length === 0 ? (
                    <p className="mt-1 text-xs text-ink-muted">No candidate formulations evaluated.</p>
                  ) : (
                    <ul className="mt-2 space-y-2 text-xs">
                      {assessment.results.map((r) => {
                        const p = products.find((prod) => prod.id === r.productId);
                        return (
                          <li key={r.id} className="border-b border-hairline pb-2">
                            <p className="font-medium text-ink">
                              {p?.genericName || r.productId} (v{r.productVersion}) — {SUITABILITY_LABELS[r.suitability]}
                            </p>
                            <p className="text-ink-secondary">{r.inclusionRationale}</p>
                            <p className="text-ink-muted">{r.limitations}</p>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                <div className="border-t border-hairline pt-4">
                  <h3 className="font-semibold text-ink">Professional review and sign-off</h3>
                  {assessment.review ? (
                    <div className="mt-1.5 space-y-1 text-xs text-ink-secondary">
                      <p className="font-medium text-ink">
                        Decision: {REVIEW_DECISION_LABELS[assessment.review.decision]}
                      </p>
                      <p>
                        Reviewer: {assessment.review.reviewerName} ({ROLE_LABELS[assessment.review.reviewerRole]}) ·{' '}
                        {formatDateTime(assessment.review.reviewedAt)}
                      </p>
                      <p>Justification: {assessment.review.justification}</p>
                    </div>
                  ) : (
                    <p className="mt-1 text-xs text-ink-muted">Awaiting authorized professional review.</p>
                  )}
                </div>
              </article>
            ) : null}
          </div>
        )
      ) : null}

      {reportType === 'safety' ? (
        alerts.length === 0 ? (
          <EmptyState
            title="No safety alerts recorded"
            description="Generated safety alerts and acknowledgement logs will populate this report."
          />
        ) : (
          <div className="overflow-x-auto rounded-md border border-hairline bg-surface print-surface">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-hairline bg-canvas text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Alert</th>
                  <th className="px-4 py-3">Acknowledged</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {alerts.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3 font-medium uppercase text-ink">{a.priority}</td>
                    <td className="px-4 py-3 text-ink-secondary">{ALERT_CATEGORY_LABELS[a.category]}</td>
                    <td className="px-4 py-3 text-ink">
                      <p className="font-medium">{a.title}</p>
                      <p className="text-ink-muted">{a.explanation}</p>
                    </td>
                    <td className="px-4 py-3 text-ink-secondary">
                      {a.acknowledged ? `${a.acknowledgedByName} (${formatDateTime(a.acknowledgedAt)})` : 'Open'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : null}

      {reportType === 'formulary' ? (
        activeProducts.length === 0 ? (
          <EmptyState
            title="No active verified formulations to export"
            description="Approve draft suspension records in Pharmaceutical Database to include them in inventory reports."
          />
        ) : (
          <div className="overflow-x-auto rounded-md border border-hairline bg-surface print-surface">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-hairline bg-canvas text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Generic</th>
                  <th className="px-4 py-3">Active ingredients</th>
                  <th className="px-4 py-3">Concentration</th>
                  <th className="px-4 py-3">Registration no.</th>
                  <th className="px-4 py-3">Version</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {activeProducts.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-medium text-ink">{p.genericName}</td>
                    <td className="px-4 py-3 text-ink-secondary">{p.activeIngredients.join(', ')}</td>
                    <td className="px-4 py-3 font-mono text-ink">{p.formulations[0]?.concentrationDisplay || '—'}</td>
                    <td className="px-4 py-3 font-mono text-ink-muted">{p.registrationNumber || 'Pending verification'}</td>
                    <td className="px-4 py-3 font-mono text-ink-muted">v{p.version}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : null}
    </div>
  );
}
