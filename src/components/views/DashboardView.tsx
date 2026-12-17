import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  APPROVAL_STATUS_LABELS,
  REVIEW_DECISION_LABELS,
  ROLE_LABELS,
  canApproveFormulary,
  canManagePatients,
  canStageFormularyDrafts,
  isAdminRole,
  type AuditLog,
  type FormularyVersionEntry,
  type NavSection,
  type Patient,
  type PharmaceuticalProduct,
  type ProfessionalCredential,
  type RecommendationAssessment,
  type SafetyAlert,
  type User,
} from '../../types/clinical.ts';
import { formatDateTime } from '../../utils/format.ts';
import { Button, EmptyState, InlineNotice, SegmentedTabs, StatusText } from '../ui/Primitives.tsx';

interface DashboardViewProps {
  currentUser: User;
  users: User[];
  credentials: ProfessionalCredential[];
  patients: Patient[];
  products: PharmaceuticalProduct[];
  assessments: RecommendationAssessment[];
  alerts: SafetyAlert[];
  auditLogs: AuditLog[];
  versionHistory: FormularyVersionEntry[];
  onNavigate: (section: NavSection) => void;
  onOpenFormularyDrafts: () => void;
  onInspectAssessment: (assessmentId: string) => void;
}

export function DashboardView({
  currentUser,
  users,
  credentials,
  patients,
  products,
  assessments,
  alerts,
  auditLogs,
  versionHistory,
  onNavigate,
  onOpenFormularyDrafts,
  onInspectAssessment,
}: DashboardViewProps) {
  const showAdmin = isAdminRole(currentUser.role);
  const [tab, setTab] = useState<'overview' | 'admin'>(showAdmin ? 'admin' : 'overview');

  const activePatients = patients.filter((p) => !p.isArchived);
  const activeProducts = products.filter((p) => p.approvalStatus === 'active');
  const pendingDrafts = products.filter(
    (p) => p.approvalStatus === 'draft' || p.approvalStatus === 'pending_review',
  );
  const pendingReviews = assessments.filter((a) => a.reviewStatus === 'pending_review');
  const reviewedAssessments = assessments.filter((a) => a.reviewStatus !== 'pending_review');
  const openAlerts = alerts.filter((a) => !a.acknowledged);
  const criticalOpenAlerts = openAlerts.filter(
    (a) => a.priority === 'critical' || a.priority === 'high',
  );
  const verifiedUsers = users.filter((u) => u.isActive && u.verificationStatus === 'verified');
  const pendingCredentials = credentials.filter((c) => c.status === 'pending');

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            {tab === 'admin' && showAdmin ? 'Administration overview' : 'Clinical dashboard'}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {ROLE_LABELS[currentUser.role]} · {currentUser.institutionName}
          </p>
        </div>

        {showAdmin ? (
          <SegmentedTabs
            ariaLabel="Dashboard view"
            value={tab}
            onChange={setTab}
            items={[
              { value: 'admin', label: 'Administration' },
              { value: 'overview', label: 'Clinical overview' },
            ]}
          />
        ) : null}
      </div>

      {activeProducts.length === 0 ? (
        <InlineNotice variant="info" title="No active pharmaceutical suspensions published yet">
          To uphold strict clinical data integrity, no fictional medications or registration numbers are preloaded in this workspace preview. The core verified-reference suspension catalog will be staged as drafts for administrator approval in Milestone 3, or you can stage a real draft record now under Pharmaceutical Database.
        </InlineNotice>
      ) : null}

      {tab === 'admin' && showAdmin ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 divide-y divide-hairline rounded-md border border-hairline bg-surface sm:grid-cols-3 lg:grid-cols-6 sm:divide-y-0 sm:divide-x">
            {[
              { label: 'Registered users', value: users.length },
              { label: 'Verified professionals', value: verifiedUsers.length },
              { label: 'Active products', value: activeProducts.length },
              { label: 'Pending drafts', value: pendingDrafts.length },
              { label: 'Reviewed assessments', value: reviewedAssessments.length },
              { label: 'Open safety alerts', value: openAlerts.length },
            ].map((metric) => (
              <div key={metric.label} className="px-4 py-4">
                <p className="text-xs text-ink-muted">{metric.label}</p>
                <p className="mt-1.5 font-mono text-2xl font-medium text-ink tabular-nums">
                  {metric.value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-md border border-hairline bg-surface">
              <div className="flex items-center justify-between gap-3 border-b border-hairline px-5 py-3.5">
                <h2 className="text-base font-semibold text-ink">Formulary approval queue</h2>
                <button
                  type="button"
                  onClick={onOpenFormularyDrafts}
                  className="inline-flex items-center gap-1 text-xs font-medium text-clinical-700 hover:text-clinical-800 whitespace-nowrap"
                >
                  <span>Open queue</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              {pendingDrafts.length === 0 ? (
                <div className="px-5 py-8 text-sm text-ink-muted">
                  No draft or pending-review suspension records waiting for approval.
                </div>
              ) : (
                <ul className="divide-y divide-hairline">
                  {pendingDrafts.slice(0, 5).map((product) => (
                    <li key={product.id} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink">{product.genericName}</p>
                        <p className="truncate text-xs text-ink-muted">
                          {product.therapeuticClass} · v{product.version} ·{' '}
                          {product.registrationNumber || 'Reg. pending verification'}
                        </p>
                      </div>
                      <StatusText tone="caution" label={APPROVAL_STATUS_LABELS[product.approvalStatus]} />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-md border border-hairline bg-surface">
              <div className="flex items-center justify-between gap-3 border-b border-hairline px-5 py-3.5">
                <h2 className="text-base font-semibold text-ink">Credential verifications</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('settings')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-clinical-700 hover:text-clinical-800 whitespace-nowrap"
                >
                  <span>Manage users</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              {pendingCredentials.length === 0 ? (
                <div className="px-5 py-8 text-sm text-ink-muted">
                  No pending professional credential submissions at this time.
                </div>
              ) : (
                <ul className="divide-y divide-hairline">
                  {pendingCredentials.slice(0, 5).map((cred) => {
                    const owner = users.find((u) => u.id === cred.userId);
                    return (
                      <li key={cred.id} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-ink">{owner?.displayName || 'Unknown user'}</p>
                          <p className="truncate text-xs text-ink-muted">
                            {cred.issuingBody} · License {cred.licenseNumber}
                          </p>
                        </div>
                        <StatusText tone="caution" label="Pending review" />
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          <section className="rounded-md border border-hairline bg-surface">
            <div className="flex items-center justify-between gap-3 border-b border-hairline px-5 py-3.5">
              <div>
                <h2 className="text-base font-semibold text-ink">Recent audit trail</h2>
                <p className="text-xs text-ink-muted">
                  {auditLogs.length} recorded events · {versionHistory.length} database version updates · {assessments.length} total assessments
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="inline-flex items-center gap-1 text-xs font-medium text-clinical-700 hover:text-clinical-800 whitespace-nowrap"
              >
                <span>View all logs</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            {auditLogs.length === 0 ? (
              <div className="px-5 py-8 text-sm text-ink-muted">
                Actions performed across patients, formulary drafts, alerts, and reviews will appear here.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-hairline bg-canvas text-xs font-medium text-ink-muted">
                    <tr>
                      <th className="px-5 py-2.5">Timestamp</th>
                      <th className="px-5 py-2.5">Actor</th>
                      <th className="px-5 py-2.5">Action</th>
                      <th className="px-5 py-2.5">Summary</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {auditLogs.slice(0, 6).map((log) => (
                      <tr key={log.id} className="hover:bg-canvas/70">
                        <td className="px-5 py-2.5 font-mono text-xs text-ink-muted whitespace-nowrap tabular-nums">
                          {formatDateTime(log.createdAt)}
                        </td>
                        <td className="px-5 py-2.5 whitespace-nowrap">
                          <span className="font-medium text-ink">{log.actorName}</span>
                          <span className="text-xs text-ink-subtle"> · {ROLE_LABELS[log.actorRole]}</span>
                        </td>
                        <td className="px-5 py-2.5 text-xs font-medium text-ink-secondary whitespace-nowrap">
                          {log.action}
                        </td>
                        <td className="px-5 py-2.5 text-ink-secondary">{log.summary}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 divide-y divide-hairline rounded-md border border-hairline bg-surface lg:grid-cols-4 lg:divide-y-0 lg:divide-x">
            {[
              { label: 'Active patients', value: activePatients.length },
              { label: 'Verified suspensions', value: activeProducts.length },
              { label: 'Pending reviews', value: pendingReviews.length },
              { label: 'High-priority open alerts', value: criticalOpenAlerts.length },
            ].map((metric) => (
              <div key={metric.label} className="px-5 py-4">
                <p className="text-xs text-ink-muted">{metric.label}</p>
                <p className="mt-1.5 font-mono text-2xl font-medium text-ink tabular-nums">
                  {metric.value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-ink">Recent assessments</h2>
                {assessments.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => onNavigate('history')}
                    className="text-xs font-medium text-clinical-700 hover:text-clinical-800"
                  >
                    View history
                  </button>
                ) : null}
              </div>
              {assessments.length === 0 ? (
                <EmptyState
                  title="No suspension assessments yet"
                  description="Register a patient profile and start a structured 14-step evaluation against verified suspension records."
                  action={
                    canManagePatients(currentUser) ? (
                      <Button variant="primary" size="sm" onClick={() => onNavigate('recommender')}>
                        Start assessment
                      </Button>
                    ) : (
                      <Button variant="secondary" size="sm" onClick={() => onNavigate('patients')}>
                        View patients
                      </Button>
                    )
                  }
                />
              ) : (
                <div className="overflow-hidden rounded-md border border-hairline bg-surface">
                  <ul className="divide-y divide-hairline">
                    {assessments.slice(0, 5).map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => onInspectAssessment(item.id)}
                          className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-canvas"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-ink">
                              {item.patientSnapshot.displayLabel} ·{' '}
                              <span className="font-mono text-xs text-ink-muted">
                                {item.patientSnapshot.patientCode}
                              </span>
                            </p>
                            <p className="mt-0.5 truncate text-xs text-ink-muted">
                              {item.clinicalIndication} · {formatDateTime(item.createdAt)}
                            </p>
                          </div>
                          <StatusText
                            tone={
                              item.reviewStatus === 'approved'
                                ? 'nominal'
                                : item.reviewStatus === 'rejected'
                                  ? 'critical'
                                  : item.reviewStatus === 'approved_with_caution' ||
                                      item.reviewStatus === 'pending_review'
                                    ? 'caution'
                                    : 'neutral'
                            }
                            label={REVIEW_DECISION_LABELS[item.reviewStatus]}
                          />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-ink">Open safety alerts</h2>
                {openAlerts.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => onNavigate('safety')}
                    className="text-xs font-medium text-clinical-700 hover:text-clinical-800"
                  >
                    Open safety center
                  </button>
                ) : null}
              </div>
              {openAlerts.length === 0 ? (
                <EmptyState
                  title="No unacknowledged safety alerts"
                  description="Allergy, interaction, contraindication, age/weight, and emergency alerts generated during assessments appear here for review."
                  action={
                    <Button variant="secondary" size="sm" onClick={() => onNavigate('safety')}>
                      Open safety module
                    </Button>
                  }
                />
              ) : (
                <div className="overflow-hidden rounded-md border border-hairline bg-surface">
                  <ul className="divide-y divide-hairline">
                    {openAlerts.slice(0, 5).map((alert) => (
                      <li key={alert.id} className="px-4 py-3">
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-sm font-medium text-ink">{alert.title}</p>
                          <StatusText
                            tone={
                              alert.priority === 'critical' || alert.priority === 'high'
                                ? 'critical'
                                : alert.priority === 'moderate'
                                  ? 'caution'
                                  : 'info'
                            }
                            label={alert.priority[0].toUpperCase() + alert.priority.slice(1)}
                          />
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs text-ink-muted">{alert.explanation}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          </div>

          <section className="rounded-md border border-hairline bg-surface p-5">
            <h2 className="text-base font-semibold text-ink">Workspace quick actions</h2>
            <div className="mt-4 flex flex-wrap gap-3">
              {canManagePatients(currentUser) ? (
                <>
                  <Button variant="primary" size="sm" onClick={() => onNavigate('patients')}>
                    Register patient
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => onNavigate('recommender')}>
                    New suspension assessment
                  </Button>
                </>
              ) : null}
              {canStageFormularyDrafts(currentUser) ? (
                <Button variant="secondary" size="sm" onClick={onOpenFormularyDrafts}>
                  {canApproveFormulary(currentUser) ? 'Review formulary drafts' : 'Stage draft product'}
                </Button>
              ) : null}
              <Button variant="secondary" size="sm" onClick={() => onNavigate('formulary')}>
                Search pharmaceutical database
              </Button>
              <Button variant="secondary" size="sm" onClick={() => onNavigate('assistant')}>
                Open AI assistant
              </Button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
