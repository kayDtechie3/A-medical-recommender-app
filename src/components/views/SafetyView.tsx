import { useMemo, useState } from 'react';
import {
  ALERT_CATEGORY_LABELS,
  canApproveClinicalRecommendations,
  type AlertCategory,
  type AlertPriority,
  type Patient,
  type SafetyAlert,
  type User,
} from '../../types/clinical.ts';
import { formatDateTime, getPatientDisplayName } from '../../utils/format.ts';
import {
  Button,
  EmptyState,
  InlineNotice,
  Modal,
  SegmentedTabs,
  StatusText,
  TextAreaInput,
} from '../ui/Primitives.tsx';

const SAFETY_CHECK_MODULES: { key: AlertCategory; title: string; description: string; status: 'Active' | 'Milestone 4' }[] = [
  { key: 'allergy', title: 'Known allergies and cross-sensitivity', description: 'Matches active ingredients, drug classes, and excipients against recorded patient allergies.', status: 'Milestone 4' },
  { key: 'duplicate_api', title: 'Duplicate active ingredients', description: 'Flags overlapping active ingredients across current medications and candidate combination suspensions.', status: 'Milestone 4' },
  { key: 'drug_interaction', title: 'Drug-drug interactions', description: 'Screens pairwise interactions from verified DrugInteractions records by severity.', status: 'Milestone 4' },
  { key: 'contraindication', title: 'Contraindications', description: 'Checks absolute and relative contraindications against patient medical history.', status: 'Milestone 4' },
  { key: 'age_restriction', title: 'Age restrictions', description: 'Compares exact calculated age in months against approved formulation bounds.', status: 'Milestone 4' },
  { key: 'weight_precaution', title: 'Weight-related precautions', description: 'Verifies weight in kilograms against formulation limits and plausibility checks.', status: 'Active' },
  { key: 'renal_hepatic', title: 'Renal and hepatic considerations', description: 'Flags renal/hepatic organ history and abnormal eGFR, creatinine, ALT, AST, or bilirubin results.', status: 'Milestone 4' },
  { key: 'pregnancy_lactation', title: 'Pregnancy and breastfeeding', description: 'Applies pregnancy and lactation precautions where clinically applicable.', status: 'Milestone 4' },
  { key: 'excipient', title: 'Excipient sensitivities', description: 'Checks inactive formulation ingredients (e.g. sucrose, dyes, preservatives) against sensitivities.', status: 'Milestone 4' },
  { key: 'formulation_incompatibility', title: 'Formulation incompatibilities', description: 'Highlights stability, route, and reconstitution constraints for the selected formulation.', status: 'Milestone 4' },
  { key: 'administration_risk', title: 'Administration risks', description: 'Surfaces shaking, oral-syringe measuring, and beyond-use timing precautions.', status: 'Milestone 4' },
];

export function SafetyView({
  currentUser,
  alerts,
  patients,
  onAcknowledgeAlert,
  onInspectAssessment,
}: {
  currentUser: User;
  alerts: SafetyAlert[];
  patients: Patient[];
  onAcknowledgeAlert: (alertId: string, note: string) => void;
  onInspectAssessment: (assessmentId: string) => void;
}) {
  const canAck = canApproveClinicalRecommendations(currentUser);
  const [statusFilter, setStatusFilter] = useState<'open' | 'acknowledged' | 'all'>('open');
  const [priorityFilter, setPriorityFilter] = useState<'all' | AlertPriority>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | AlertCategory>('all');
  const [ackTarget, setAckTarget] = useState<SafetyAlert | null>(null);
  const [ackNote, setAckNote] = useState('');

  const filtered = useMemo(() => {
    return alerts.filter((a) => {
      if (statusFilter === 'open' && a.acknowledged) return false;
      if (statusFilter === 'acknowledged' && !a.acknowledged) return false;
      if (priorityFilter !== 'all' && a.priority !== priorityFilter) return false;
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      return true;
    });
  }, [alerts, statusFilter, priorityFilter, categoryFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Medication Safety</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Deterministic clinical safety screening · Critical alerts are never silently overridden
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs
          ariaLabel="Alert acknowledgement status"
          value={statusFilter}
          onChange={setStatusFilter}
          items={[
            { value: 'open', label: 'Open', count: alerts.filter((a) => !a.acknowledged).length },
            { value: 'acknowledged', label: 'Acknowledged', count: alerts.filter((a) => a.acknowledged).length },
            { value: 'all', label: 'All', count: alerts.length },
          ]}
        />
        <div className="flex flex-wrap gap-2">
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'all' | AlertPriority)}
            aria-label="Filter by severity"
            className="min-h-[36px] rounded-md border border-hairline-strong bg-surface px-3 text-xs text-ink"
          >
            <option value="all">All priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="moderate">Moderate</option>
            <option value="info">Informational</option>
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | AlertCategory)}
            aria-label="Filter by category"
            className="min-h-[36px] rounded-md border border-hairline-strong bg-surface px-3 text-xs text-ink"
          >
            <option value="all">All categories</option>
            {(Object.keys(ALERT_CATEGORY_LABELS) as AlertCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {ALERT_CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No safety alerts match your filters"
          description="Safety alerts generated during suspension assessments appear here with explanations, severity rankings, supporting references, and acknowledgement controls."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((alert) => {
            const patient = patients.find((p) => p.id === alert.patientId);
            return (
              <InlineNotice
                key={alert.id}
                variant={
                  alert.priority === 'critical' || alert.priority === 'high'
                    ? 'critical'
                    : alert.priority === 'moderate'
                      ? 'caution'
                      : 'info'
                }
                title={alert.title}
              >
                <p className="text-xs opacity-80">
                  {alert.priority.toUpperCase()} · {ALERT_CATEGORY_LABELS[alert.category]}
                  {patient ? ` · ${getPatientDisplayName(patient)} (${patient.patientCode})` : ''} ·{' '}
                  {formatDateTime(alert.createdAt)}
                </p>
                <p className="mt-1">{alert.explanation}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => onInspectAssessment(alert.assessmentId)}
                    className="font-medium underline underline-offset-2"
                  >
                    Open assessment
                  </button>
                  {alert.acknowledged ? (
                    <span>
                      Acknowledged by {alert.acknowledgedByName}: “{alert.acknowledgementNote}”
                    </span>
                  ) : canAck ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setAckTarget(alert);
                        setAckNote('');
                      }}
                    >
                      Acknowledge
                    </Button>
                  ) : null}
                </div>
              </InlineNotice>
            );
          })}
        </div>
      )}

      <section className="rounded-md border border-hairline bg-surface">
        <div className="border-b border-hairline px-5 py-3.5">
          <h2 className="text-base font-semibold text-ink">Safety screening rule coverage (11 modules)</h2>
          <p className="text-xs text-ink-muted">
            All safety modules execute as deterministic rules — never delegated to a language model.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-hairline bg-canvas text-xs font-medium text-ink-muted">
              <tr>
                <th className="px-5 py-2.5">Safety check</th>
                <th className="px-5 py-2.5">Rule behavior</th>
                <th className="px-5 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {SAFETY_CHECK_MODULES.map((mod) => (
                <tr key={mod.key}>
                  <td className="px-5 py-3 font-medium text-ink whitespace-nowrap">{mod.title}</td>
                  <td className="px-5 py-3 text-xs text-ink-secondary">{mod.description}</td>
                  <td className="px-5 py-3 whitespace-nowrap">
                    <StatusText
                      tone={mod.status === 'Active' ? 'nominal' : 'neutral'}
                      label={mod.status === 'Active' ? 'Active' : 'Scheduled · Milestone 4'}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        open={Boolean(ackTarget)}
        onClose={() => setAckTarget(null)}
        title="Acknowledge safety alert"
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
              Confirm acknowledgement
            </Button>
          </>
        }
      >
        {ackTarget ? (
          <div className="space-y-3">
            <p className="text-sm font-medium text-ink">{ackTarget.title}</p>
            <TextAreaInput
              label="Rationale"
              required
              rows={3}
              value={ackNote}
              onChange={(e) => setAckNote(e.target.value)}
            />
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
