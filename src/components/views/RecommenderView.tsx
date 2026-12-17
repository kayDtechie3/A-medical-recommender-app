import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Columns3 } from 'lucide-react';
import {
  EMERGENCY_RED_FLAGS,
  REVIEW_DECISION_LABELS,
  ROLE_LABELS,
  SUITABILITY_LABELS,
  SUSPENSION_TYPE_LABELS,
  canApproveClinicalRecommendations,
  canFinalApprovePrescribing,
  canRunAssessments,
  type ClinicalReference,
  type DiagnosisStatus,
  type Patient,
  type PatientAllergy,
  type PatientLabResult,
  type PatientMedicalHistory,
  type PatientMedication,
  type PharmaceuticalProduct,
  type RecommendationAssessment,
  type ReviewDecision,
  type SafetyAlert,
  type SuitabilityCategory,
  type User,
} from '../../types/clinical.ts';
import { formatAge, formatAgeRange, formatDateTime, formatWeightRange, getPatientDisplayName } from '../../utils/format.ts';
import {
  Button,
  EmptyState,
  InlineNotice,
  Modal,
  SegmentedTabs,
  SelectInput,
  StatusText,
  TextAreaInput,
  TextInput,
} from '../ui/Primitives.tsx';

interface RecommenderViewProps {
  currentUser: User;
  preselectedPatientId: string | null;
  patients: Patient[];
  allergies: PatientAllergy[];
  medications: PatientMedication[];
  history: PatientMedicalHistory[];
  labs: PatientLabResult[];
  products: PharmaceuticalProduct[];
  references: ClinicalReference[];
  assessments: RecommendationAssessment[];
  alerts: SafetyAlert[];
  activeAssessmentId: string | null;
  onSelectAssessment: (id: string | null) => void;
  onRunAssessment: (input: {
    patientId: string;
    clinicalIndication: string;
    diagnosisStatus: DiagnosisStatus;
    diagnosisText: string;
    emergencyRedFlags: string[];
    additionalClinicalNotes: string;
  }) => void;
  onAcknowledgeAlert: (alertId: string, note: string) => void;
  onSubmitReview: (input: {
    assessmentId: string;
    selectedResultId: string | null;
    decision: Exclude<ReviewDecision, 'pending_review'>;
    justification: string;
  }) => void;
  onGoToPatients: () => void;
  onGoToFormulary: () => void;
}

export function RecommenderView({
  currentUser,
  preselectedPatientId,
  patients,
  allergies,
  medications,
  history,
  labs,
  products,
  references,
  assessments,
  alerts,
  activeAssessmentId,
  onSelectAssessment,
  onRunAssessment,
  onAcknowledgeAlert,
  onSubmitReview,
  onGoToPatients,
  onGoToFormulary,
}: RecommenderViewProps) {
  const canRun = canRunAssessments(currentUser);
  const canReview = canApproveClinicalRecommendations(currentUser);
  const canFinalApprove = canFinalApprovePrescribing(currentUser);
  const activePatients = useMemo(() => patients.filter((p) => !p.isArchived), [patients]);

  const [patientId, setPatientId] = useState(preselectedPatientId || '');
  const [indication, setIndication] = useState('');
  const [diagnosisStatus, setDiagnosisStatus] = useState<DiagnosisStatus>('confirmed');
  const [diagnosisText, setDiagnosisText] = useState('');
  const [redFlags, setRedFlags] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const [suitabilityFilter, setSuitabilityFilter] = useState<'all' | SuitabilityCategory>('all');
  const [traceOpen, setTraceOpen] = useState(true);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const [ackTarget, setAckTarget] = useState<SafetyAlert | null>(null);
  const [ackNote, setAckNote] = useState('');

  const [reviewDecision, setReviewDecision] = useState<Exclude<ReviewDecision, 'pending_review'>>('approved_with_caution');
  const [selectedResultId, setSelectedResultId] = useState<string>('');
  const [justification, setJustification] = useState('');

  useEffect(() => {
    if (preselectedPatientId) {
      setPatientId(preselectedPatientId);
      onSelectAssessment(null);
    }
  }, [preselectedPatientId, onSelectAssessment]);

  const selectedPatient = useMemo(
    () => activePatients.find((p) => p.id === patientId) || null,
    [activePatients, patientId],
  );
  const pAllergies = useMemo(() => allergies.filter((a) => a.patientId === patientId), [allergies, patientId]);
  const pMeds = useMemo(() => medications.filter((m) => m.patientId === patientId && m.status === 'active'), [medications, patientId]);
  const pHistory = useMemo(() => history.filter((h) => h.patientId === patientId && h.status !== 'resolved'), [history, patientId]);
  const pLabs = useMemo(() => labs.filter((l) => l.patientId === patientId && l.isAbnormal), [labs, patientId]);

  const activeAssessment = useMemo(
    () => assessments.find((a) => a.id === activeAssessmentId) || null,
    [assessments, activeAssessmentId],
  );
  const assessmentAlerts = useMemo(
    () => (activeAssessment ? alerts.filter((a) => a.assessmentId === activeAssessment.id) : []),
    [alerts, activeAssessment],
  );
  const unackCritical = assessmentAlerts.filter(
    (a) => !a.acknowledged && (a.priority === 'critical' || a.priority === 'high'),
  );

  const filteredResults = useMemo(() => {
    if (!activeAssessment) return [];
    if (suitabilityFilter === 'all') return activeAssessment.results;
    return activeAssessment.results.filter((r) => r.suitability === suitabilityFilter);
  }, [activeAssessment, suitabilityFilter]);

  const toggleRedFlag = (flag: string) => {
    setRedFlags((prev) => (prev.includes(flag) ? prev.filter((f) => f !== flag) : [...prev, flag]));
  };

  const toggleCompare = (resultId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(resultId)) return prev.filter((id) => id !== resultId);
      if (prev.length >= 4) return prev;
      return [...prev, resultId];
    });
  };

  const handleRun = (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientId) {
      setFormError('Select a registered patient to begin.');
      return;
    }
    if (!indication.trim()) {
      setFormError('Enter the clinical indication under evaluation.');
      return;
    }
    setFormError('');
    setCompareIds([]);
    setSuitabilityFilter('all');
    setJustification('');
    setSelectedResultId('');
    onRunAssessment({
      patientId,
      clinicalIndication: indication.trim(),
      diagnosisStatus,
      diagnosisText: diagnosisText.trim(),
      emergencyRedFlags: redFlags,
      additionalClinicalNotes: notes.trim(),
    });
  };

  const compareProducts = useMemo(() => {
    if (!activeAssessment) return [];
    return compareIds
      .map((rid) => {
        const res = activeAssessment.results.find((r) => r.id === rid);
        if (!res) return null;
        const prod = products.find((p) => p.id === res.productId);
        if (!prod) return null;
        return { res, prod };
      })
      .filter((item): item is { res: RecommendationAssessment['results'][number]; prod: PharmaceuticalProduct } => Boolean(item));
  }, [activeAssessment, compareIds, products]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Suspension Recommender</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Structured 14-step decision support · Never auto-selects prescriptions or invents dosages
          </p>
        </div>
        {activeAssessment ? (
          <Button variant="secondary" onClick={() => onSelectAssessment(null)}>
            New assessment
          </Button>
        ) : null}
      </div>

      <InlineNotice variant="info" title="Decision-support boundary">
        Recommendations evaluate only verified, active suspension records. Steps 1–4 run live in this interface preview; full deterministic safety scoring (Steps 5–11) connects in Milestone 4. No candidate is automatically marked suitable or cleared without complete safety screening and professional review.
      </InlineNotice>

      {!activeAssessment ? (
        !canRun ? (
          <EmptyState
            title="Clinical role required to run assessments"
            description="Only authorized Medical Doctors, Clinical Pharmacists, and Registered Pharmacists may initiate suspension assessments. Switch your preview role in Settings to test this workflow."
          />
        ) : activePatients.length === 0 ? (
          <EmptyState
            title="Register a patient first"
            description="A verified patient record with age, weight in kilograms, allergies, and current medications is required before evaluating suspension formulations."
            action={
              <Button variant="primary" onClick={onGoToPatients}>
                Go to Patients
              </Button>
            }
          />
        ) : (
          <form onSubmit={handleRun} className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-5 rounded-md border border-hairline bg-surface p-6 lg:col-span-8">
              <h2 className="text-base font-semibold text-ink">1. Patient and clinical indication</h2>
              {formError ? <InlineNotice variant="critical">{formError}</InlineNotice> : null}

              <SelectInput
                label="Select patient"
                required
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
              >
                <option value="">Choose a patient record...</option>
                {activePatients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {getPatientDisplayName(p)} ({p.patientCode}) — {formatAge(p.dateOfBirth)}, {p.weightKg.toFixed(1)} kg
                  </option>
                ))}
              </SelectInput>

              <div className="grid gap-4 sm:grid-cols-2">
                <TextInput
                  label="Clinical indication"
                  required
                  value={indication}
                  onChange={(e) => setIndication(e.target.value)}
                  placeholder="e.g. Acute otitis media, fever"
                />
                <SelectInput
                  label="Diagnosis establishment"
                  value={diagnosisStatus}
                  onChange={(e) => setDiagnosisStatus(e.target.value as DiagnosisStatus)}
                >
                  <option value="confirmed">Confirmed diagnosis</option>
                  <option value="working">Working clinical diagnosis</option>
                  <option value="symptoms_only">Symptoms only (unconfirmed)</option>
                </SelectInput>
              </div>

              {diagnosisStatus === 'symptoms_only' ? (
                <InlineNotice variant="caution">
                  The engine will not recommend medications solely from symptoms. Running an assessment with “Symptoms only” will record an insufficient-evidence gate and prompt clinical confirmation.
                </InlineNotice>
              ) : null}

              <TextInput
                label="Confirmed or working diagnosis (if available)"
                value={diagnosisText}
                onChange={(e) => setDiagnosisText(e.target.value)}
                placeholder="Enter structured diagnosis"
              />

              <TextAreaInput
                label="Additional clinical context (optional)"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Swallowing limitations, caregiver administration notes, prior therapy response"
              />

              <div className="space-y-2.5 border-t border-hairline pt-4">
                <h2 className="text-base font-semibold text-ink">2. Emergency red-flag screening</h2>
                <p className="text-xs text-ink-muted">
                  Check any active warning sign. Selecting one immediately triggers an emergency escalation directive.
                </p>
                <div className="space-y-2">
                  {EMERGENCY_RED_FLAGS.map((flag) => (
                    <label
                      key={flag}
                      className={`flex items-start gap-2.5 rounded-md border p-3 text-sm transition-colors ${
                        redFlags.includes(flag)
                          ? 'border-critical-200 bg-critical-50 text-red-950'
                          : 'border-hairline bg-canvas text-ink-secondary hover:bg-rail'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={redFlags.includes(flag)}
                        onChange={() => toggleRedFlag(flag)}
                        className="mt-0.5 h-4 w-4 rounded border-hairline-strong text-critical-700"
                      />
                      <span>{flag}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-hairline pt-4">
                <Button variant="primary" type="submit">
                  Run 14-step assessment
                </Button>
              </div>
            </div>

            <aside className="space-y-4 lg:col-span-4">
              <div className="rounded-md border border-hairline bg-surface p-5">
                <h2 className="text-sm font-semibold text-ink">Patient safety snapshot</h2>
                {!selectedPatient ? (
                  <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                    Select a patient to inspect recorded demographics, allergies, active medications, conditions, and abnormal labs before running the evaluation.
                  </p>
                ) : (
                  <dl className="mt-3 space-y-3 text-xs">
                    <div>
                      <dt className="text-ink-muted">Demographics</dt>
                      <dd className="mt-0.5 font-medium text-ink">
                        {formatAge(selectedPatient.dateOfBirth)} · {selectedPatient.weightKg.toFixed(1)} kg ·{' '}
                        {selectedPatient.sex.replace('_', ' ')}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-muted">Allergies ({pAllergies.length})</dt>
                      <dd className="mt-0.5 text-ink-secondary">
                        {pAllergies.length
                          ? pAllergies.map((a) => `${a.substance} (${a.severity})`).join(', ')
                          : 'None recorded — confirm directly with patient/caregiver'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-muted">Active medications ({pMeds.length})</dt>
                      <dd className="mt-0.5 text-ink-secondary">
                        {pMeds.length
                          ? pMeds.map((m) => m.activeIngredient || m.medicationName).join(', ')
                          : 'None recorded'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-muted">Active / chronic history ({pHistory.length})</dt>
                      <dd className="mt-0.5 text-ink-secondary">
                        {pHistory.length ? pHistory.map((h) => h.conditionName).join(', ') : 'None recorded'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-muted">Abnormal labs ({pLabs.length})</dt>
                      <dd className="mt-0.5 text-ink-secondary">
                        {pLabs.length
                          ? pLabs.map((l) => `${l.testName}: ${l.value} ${l.unit}`).join(', ')
                          : 'None flagged'}
                      </dd>
                    </div>
                  </dl>
                )}
              </div>

              {products.filter((p) => p.approvalStatus === 'active').length === 0 ? (
                <InlineNotice variant="caution" title="Active catalog is empty">
                  Only approved products are evaluated.{' '}
                  <button type="button" onClick={onGoToFormulary} className="font-medium underline">
                    Open Pharmaceutical Database
                  </button>{' '}
                  to stage and verify records.
                </InlineNotice>
              ) : null}
            </aside>
          </form>
        )
      ) : (
        <div className="space-y-6">
          {/* Assessment Header Summary */}
          <section className="rounded-md border border-hairline bg-surface p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-xs text-ink-muted">
                  {activeAssessment.patientSnapshot.patientCode} · {activeAssessment.patientSnapshot.ageLabel} ·{' '}
                  {activeAssessment.patientSnapshot.weightKg.toFixed(1)} kg ·{' '}
                  {formatDateTime(activeAssessment.createdAt)}
                </p>
                <h2 className="mt-1 text-lg font-semibold text-ink">
                  {activeAssessment.patientSnapshot.displayLabel} — {activeAssessment.clinicalIndication}
                </h2>
                <p className="mt-0.5 text-sm text-ink-secondary">
                  Diagnosis status: {activeAssessment.diagnosisStatus.replace('_', ' ')}
                  {activeAssessment.diagnosisText ? ` · ${activeAssessment.diagnosisText}` : ''}
                </p>
              </div>
              <div className="flex flex-col items-start gap-1 sm:items-end">
                <StatusText
                  tone={
                    activeAssessment.overallOutcome === 'suitable'
                      ? 'nominal'
                      : activeAssessment.overallOutcome === 'unsuitable'
                        ? 'critical'
                        : 'caution'
                  }
                  label={SUITABILITY_LABELS[activeAssessment.overallOutcome]}
                />
                <span className="text-xs text-ink-muted">
                  Review: {REVIEW_DECISION_LABELS[activeAssessment.reviewStatus]}
                </span>
              </div>
            </div>
          </section>

          {/* Safety Alerts */}
          {assessmentAlerts.length > 0 ? (
            <section className="space-y-3">
              <h3 className="text-base font-semibold text-ink">
                Safety alerts ({assessmentAlerts.length})
              </h3>
              {assessmentAlerts.map((alert) => (
                <InlineNotice
                  key={alert.id}
                  variant={
                    alert.priority === 'critical' || alert.priority === 'high'
                      ? 'critical'
                      : alert.priority === 'moderate'
                        ? 'caution'
                        : 'info'
                  }
                  title={`${alert.priority.toUpperCase()}: ${alert.title}`}
                >
                  <p>{alert.explanation}</p>
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    {alert.acknowledged ? (
                      <span className="font-medium">
                        Acknowledged by {alert.acknowledgedByName} ({formatDateTime(alert.acknowledgedAt)}): “
                        {alert.acknowledgementNote}”
                      </span>
                    ) : (
                      <span className="font-medium">Requires explicit acknowledgement before final approval.</span>
                    )}
                    {!alert.acknowledged && canReview ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setAckTarget(alert);
                          setAckNote('');
                        }}
                      >
                        Acknowledge alert
                      </Button>
                    ) : null}
                  </div>
                </InlineNotice>
              ))}
            </section>
          ) : null}

          {/* Missing information */}
          {activeAssessment.missingInformation.length > 0 ? (
            <InlineNotice variant="caution" title="Missing information identified">
              <ul className="list-disc space-y-1 pl-4 text-xs">
                {activeAssessment.missingInformation.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </InlineNotice>
          ) : null}

          {/* Candidate Results & Comparison */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SegmentedTabs
                ariaLabel="Filter candidate suitability"
                value={suitabilityFilter}
                onChange={setSuitabilityFilter}
                items={[
                  { value: 'all', label: 'All candidates', count: activeAssessment.results.length },
                  {
                    value: 'suitable',
                    label: 'Suitable',
                    count: activeAssessment.results.filter((r) => r.suitability === 'suitable').length,
                  },
                  {
                    value: 'requires_review',
                    label: 'Requires review',
                    count: activeAssessment.results.filter((r) => r.suitability === 'requires_review').length,
                  },
                  {
                    value: 'unsuitable',
                    label: 'Unsuitable',
                    count: activeAssessment.results.filter((r) => r.suitability === 'unsuitable').length,
                  },
                ]}
              />

              <Button
                variant="secondary"
                size="sm"
                disabled={compareIds.length < 2}
                onClick={() => setCompareOpen(true)}
              >
                <Columns3 className="h-4 w-4" />
                <span>Compare selected ({compareIds.length})</span>
              </Button>
            </div>

            {filteredResults.length === 0 ? (
              <EmptyState
                title="No candidates in this suitability group"
                description={
                  activeAssessment.results.length === 0
                    ? 'No active, verified suspension products matched the clinical gates for this assessment.'
                    : 'Switch suitability tabs to inspect other evaluated formulations.'
                }
              />
            ) : (
              <div className="divide-y divide-hairline overflow-hidden rounded-md border border-hairline bg-surface">
                {filteredResults.map((res) => {
                  const prod = products.find((p) => p.id === res.productId);
                  if (!prod) return null;
                  const f = prod.formulations[0];
                  const checked = compareIds.includes(res.id);
                  return (
                    <article key={res.id} className="p-5">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={!checked && compareIds.length >= 4}
                            onChange={() => toggleCompare(res.id)}
                            aria-label={`Select ${prod.genericName} for comparison`}
                            className="mt-1 h-4 w-4 rounded border-hairline-strong text-clinical-700"
                          />
                          <div>
                            <h3 className="text-base font-semibold text-ink">
                              {prod.genericName}
                              {prod.brandName ? (
                                <span className="font-normal text-ink-muted"> ({prod.brandName})</span>
                              ) : null}
                            </h3>
                            <p className="mt-0.5 text-xs text-ink-muted">
                              {prod.activeIngredients.join(', ')} · {prod.therapeuticClass}
                              {f ? ` · ${SUSPENSION_TYPE_LABELS[f.suspensionType]} · ${f.concentrationDisplay}` : ''}
                            </p>
                          </div>
                        </div>
                        <StatusText
                          tone={
                            res.suitability === 'suitable'
                              ? 'nominal'
                              : res.suitability === 'unsuitable'
                                ? 'critical'
                                : 'caution'
                          }
                          label={SUITABILITY_LABELS[res.suitability]}
                        />
                      </div>

                      <div className="mt-3 grid gap-3 pl-7 text-xs sm:grid-cols-2">
                        <div>
                          <p className="font-medium text-ink">Assessment rationale</p>
                          <p className="mt-0.5 leading-relaxed text-ink-secondary">{res.inclusionRationale}</p>
                        </div>
                        <div>
                          <p className="font-medium text-ink">Evidence confidence and limitations</p>
                          <p className="mt-0.5 leading-relaxed text-ink-secondary">
                            Confidence: {res.evidenceConfidence.replace('_', ' ')} · {res.limitations}
                          </p>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* 14-Step Trace */}
          <section className="rounded-md border border-hairline bg-surface">
            <button
              type="button"
              onClick={() => setTraceOpen((prev) => !prev)}
              aria-expanded={traceOpen}
              className="flex w-full items-center justify-between px-5 py-3.5 text-left"
            >
              <div>
                <h3 className="text-base font-semibold text-ink">14-step evaluation trace</h3>
                <p className="text-xs text-ink-muted">Transparent audit record of every engine gate</p>
              </div>
              {traceOpen ? <ChevronUp className="h-4 w-4 text-ink-muted" /> : <ChevronDown className="h-4 w-4 text-ink-muted" />}
            </button>
            {traceOpen ? (
              <ol className="divide-y divide-hairline border-t border-hairline">
                {activeAssessment.stepTrace.map((step) => (
                  <li key={step.stepNumber} className="flex flex-col gap-1 px-5 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <span className="font-mono text-xs text-ink-subtle tabular-nums">
                        {String(step.stepNumber).padStart(2, '0')}.{' '}
                      </span>
                      <span className="font-medium text-ink">{step.title}</span>
                      <p className="mt-0.5 text-xs text-ink-muted sm:pl-6">{step.detail}</p>
                    </div>
                    <StatusText
                      tone={
                        step.status === 'completed'
                          ? 'nominal'
                          : step.status === 'blocked'
                            ? 'critical'
                            : step.status === 'flagged'
                              ? 'caution'
                              : 'neutral'
                      }
                      label={
                        step.status === 'completed'
                          ? 'Completed'
                          : step.status === 'blocked'
                            ? 'Blocked'
                            : step.status === 'flagged'
                              ? 'Flagged'
                              : 'Pending engine'
                      }
                    />
                  </li>
                ))}
              </ol>
            ) : null}
          </section>

          {/* Professional Review Panel */}
          <section className="rounded-md border border-hairline bg-surface p-6">
            <h3 className="text-base font-semibold text-ink">Step 13–14: Professional review and decision</h3>
            {activeAssessment.review ? (
              <div className="mt-3 space-y-2 text-sm">
                <p className="font-medium text-ink">
                  Decision: {REVIEW_DECISION_LABELS[activeAssessment.review.decision]}
                </p>
                <p className="text-xs text-ink-muted">
                  Reviewed by {activeAssessment.review.reviewerName} ({ROLE_LABELS[activeAssessment.review.reviewerRole]}) on{' '}
                  {formatDateTime(activeAssessment.review.reviewedAt)}
                </p>
                <p className="rounded-md border border-hairline bg-canvas p-3 text-ink-secondary">
                  {activeAssessment.review.justification}
                </p>
              </div>
            ) : !canReview ? (
              <p className="mt-2 text-sm text-ink-muted">
                Only credential-verified Medical Doctors, Clinical Pharmacists, or Registered Pharmacists can record a clinical review decision.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {!canFinalApprove ? (
                  <InlineNotice variant="info">
                    As a Registered Pharmacist, you may record a dispensing suitability review, defer, or flag/reject. Final prescribing approval requires a verified Medical Doctor or Clinical Pharmacist.
                  </InlineNotice>
                ) : null}
                {unackCritical.length > 0 ? (
                  <InlineNotice variant="critical">
                    Acknowledge all {unackCritical.length} high-priority/critical safety{' '}
                    {unackCritical.length === 1 ? 'alert' : 'alerts'} above before recording an approval decision.
                  </InlineNotice>
                ) : null}

                <div className="grid gap-4 sm:grid-cols-2">
                  <SelectInput
                    label="Review decision"
                    value={reviewDecision}
                    onChange={(e) => setReviewDecision(e.target.value as Exclude<ReviewDecision, 'pending_review'>)}
                  >
                    {canFinalApprove ? <option value="approved">Approved</option> : null}
                    <option value="approved_with_caution">
                      {canFinalApprove ? 'Approved with caution' : 'Dispensing suitability co-reviewed (with caution)'}
                    </option>
                    <option value="deferred">Deferred (needs additional info)</option>
                    <option value="rejected">Rejected / do not use</option>
                  </SelectInput>

                  {activeAssessment.results.length > 0 ? (
                    <SelectInput
                      label="Selected candidate (optional)"
                      value={selectedResultId}
                      onChange={(e) => setSelectedResultId(e.target.value)}
                    >
                      <option value="">None selected</option>
                      {activeAssessment.results.map((r) => {
                        const prod = products.find((p) => p.id === r.productId);
                        return (
                          <option key={r.id} value={r.id}>
                            {prod?.genericName || r.productId} ({SUITABILITY_LABELS[r.suitability]})
                          </option>
                        );
                      })}
                    </SelectInput>
                  ) : null}
                </div>

                <TextAreaInput
                  label="Clinical justification"
                  required
                  rows={3}
                  value={justification}
                  onChange={(e) => setJustification(e.target.value)}
                  placeholder="Document clinical reasoning, external label verification, and follow-up plan"
                />

                <div className="flex justify-end">
                  <Button
                    variant="primary"
                    disabled={
                      !justification.trim() ||
                      ((reviewDecision === 'approved' || reviewDecision === 'approved_with_caution') &&
                        unackCritical.length > 0)
                    }
                    onClick={() =>
                      onSubmitReview({
                        assessmentId: activeAssessment.id,
                        selectedResultId: selectedResultId || null,
                        decision: reviewDecision,
                        justification: justification.trim(),
                      })
                    }
                  >
                    Record professional decision
                  </Button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Side-by-Side Comparison Modal */}
      <Modal
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        title="Side-by-side suspension comparison"
        subtitle={`Comparing ${compareProducts.length} formulations from verified catalog`}
        maxWidth="max-w-5xl"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-hairline bg-canvas text-ink">
              <tr>
                <th className="w-40 px-3 py-2.5 font-semibold">Attribute</th>
                {compareProducts.map(({ prod }) => (
                  <th key={prod.id} className="px-3 py-2.5 font-semibold">
                    {prod.genericName}
                    {prod.brandName ? <span className="block font-normal text-ink-muted">{prod.brandName}</span> : null}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline text-ink-secondary">
              {[
                ['Suitability', ({ res }: (typeof compareProducts)[number]) => SUITABILITY_LABELS[res.suitability]],
                ['Active ingredients', ({ prod }: (typeof compareProducts)[number]) => prod.activeIngredients.join(', ')],
                ['Therapeutic class', ({ prod }: (typeof compareProducts)[number]) => prod.therapeuticClass],
                [
                  'Suspension type',
                  ({ prod }: (typeof compareProducts)[number]) =>
                    prod.formulations[0] ? SUSPENSION_TYPE_LABELS[prod.formulations[0].suspensionType] : '—',
                ],
                [
                  'Concentration',
                  ({ prod }: (typeof compareProducts)[number]) => prod.formulations[0]?.concentrationDisplay || '—',
                ],
                [
                  'Route',
                  ({ prod }: (typeof compareProducts)[number]) => prod.formulations[0]?.routeOfAdministration || '—',
                ],
                [
                  'Age range',
                  ({ prod }: (typeof compareProducts)[number]) =>
                    prod.formulations[0]
                      ? formatAgeRange(prod.formulations[0].minAgeMonths, prod.formulations[0].maxAgeMonths)
                      : '—',
                ],
                [
                  'Weight range',
                  ({ prod }: (typeof compareProducts)[number]) =>
                    prod.formulations[0]
                      ? formatWeightRange(prod.formulations[0].minWeightKg, prod.formulations[0].maxWeightKg)
                      : '—',
                ],
                [
                  'Excipients',
                  ({ prod }: (typeof compareProducts)[number]) =>
                    prod.formulations[0]?.excipients.length ? prod.formulations[0].excipients.join(', ') : 'Not listed',
                ],
                [
                  'Contraindications',
                  ({ prod }: (typeof compareProducts)[number]) =>
                    prod.contraindications.length
                      ? prod.contraindications.map((c) => c.conditionOrState).join('; ')
                      : 'None recorded',
                ],
                [
                  'Interactions',
                  ({ prod }: (typeof compareProducts)[number]) =>
                    prod.interactions.length
                      ? prod.interactions.map((i) => i.interactingSubstance).join('; ')
                      : 'None recorded',
                ],
                [
                  'Storage',
                  ({ prod }: (typeof compareProducts)[number]) => prod.formulations[0]?.storageConditions || '—',
                ],
                [
                  'Beyond-use',
                  ({ prod }: (typeof compareProducts)[number]) =>
                    prod.formulations[0]?.beyondUseAfterReconstitution || '—',
                ],
                [
                  'Registration no.',
                  ({ prod }: (typeof compareProducts)[number]) => prod.registrationNumber || 'Pending verification',
                ],
                [
                  'References',
                  ({ prod }: (typeof compareProducts)[number]) =>
                    prod.referenceIds.length
                      ? prod.referenceIds
                          .map((id) => references.find((r) => r.id === id)?.publisher || 'Reference')
                          .join(', ')
                      : 'None linked',
                ],
              ].map(([label, getter]) => (
                <tr key={label as string}>
                  <th className="bg-canvas/60 px-3 py-2.5 font-medium text-ink align-top">{label as string}</th>
                  {compareProducts.map((item) => (
                    <td key={item.prod.id} className="px-3 py-2.5 align-top leading-relaxed">
                      {(getter as (i: (typeof compareProducts)[number]) => string)(item)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Modal>

      {/* Acknowledge Alert Modal */}
      <Modal
        open={Boolean(ackTarget)}
        onClose={() => setAckTarget(null)}
        title="Acknowledge safety alert"
        subtitle="Critical and high-priority alerts are never silently overridden. Record your clinical rationale."
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAckTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={!ackNote.trim()}
              onClick={() => {
                if (!ackTarget) return;
                onAcknowledgeAlert(ackTarget.id, ackNote.trim());
                setAckTarget(null);
              }}
            >
              Record acknowledgement
            </Button>
          </>
        }
      >
        {ackTarget ? (
          <div className="space-y-3">
            <p className="text-sm font-medium text-ink">{ackTarget.title}</p>
            <p className="text-xs leading-relaxed text-ink-muted">{ackTarget.explanation}</p>
            <TextAreaInput
              label="Clinical acknowledgement rationale"
              required
              rows={3}
              value={ackNote}
              onChange={(e) => setAckNote(e.target.value)}
              placeholder="Explain action taken (e.g. escalated to emergency care, selecting alternative, obtaining missing lab)"
            />
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
