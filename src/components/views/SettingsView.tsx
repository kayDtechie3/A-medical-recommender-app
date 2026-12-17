import React, { useMemo, useState } from 'react';
import {
  APPROVAL_STATUS_LABELS,
  ROLE_LABELS,
  canManageUsers,
  type AuditLog,
  type FormularyVersionEntry,
  type ProfessionalCredential,
  type User,
  type UserRole,
  type VerificationStatus,
} from '../../types/clinical.ts';
import { formatDate, formatDateTime } from '../../utils/format.ts';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  InlineNotice,
  Modal,
  SegmentedTabs,
  StatusText,
  TextAreaInput,
  TextInput,
} from '../ui/Primitives.tsx';

interface SettingsViewProps {
  currentUser: User;
  users: User[];
  credentials: ProfessionalCredential[];
  auditLogs: AuditLog[];
  versionHistory: FormularyVersionEntry[];
  onSwitchPreviewRole: (role: UserRole, verified: boolean) => void;
  onUpdateProfile: (displayName: string, institutionName: string) => void;
  onSubmitCredential: (input: {
    licenseNumber: string;
    issuingBody: string;
    specialty: string;
    expiryDate: string;
  }) => void;
  onChangeUserRole: (userId: string, role: UserRole) => void;
  onToggleUserActive: (userId: string) => void;
  onReviewCredential: (credId: string, status: Exclude<VerificationStatus, 'pending'>, note: string) => void;
}

export function SettingsView({
  currentUser,
  users,
  credentials,
  auditLogs,
  versionHistory,
  onSwitchPreviewRole,
  onUpdateProfile,
  onSubmitCredential,
  onChangeUserRole,
  onToggleUserActive,
  onReviewCredential,
}: SettingsViewProps) {
  const isAdmin = canManageUsers(currentUser);
  const [tab, setTab] = useState<'profile' | 'preview' | 'users' | 'audit' | 'history'>('profile');

  const [displayName, setDisplayName] = useState(currentUser.displayName);
  const [institutionName, setInstitutionName] = useState(currentUser.institutionName);
  const [credForm, setCredForm] = useState({
    licenseNumber: '',
    issuingBody: '',
    specialty: '',
    expiryDate: '',
  });

  const [auditFilter, setAuditFilter] = useState<'all' | AuditLog['targetType']>('all');
  const [deactivateTarget, setDeactivateTarget] = useState<User | null>(null);
  const [credReview, setCredReview] = useState<{
    cred: ProfessionalCredential;
    status: Exclude<VerificationStatus, 'pending'>;
  } | null>(null);
  const [credReviewNote, setCredReviewNote] = useState('');

  const myCredentials = useMemo(
    () => credentials.filter((c) => c.userId === currentUser.id),
    [credentials, currentUser.id],
  );

  const filteredLogs = useMemo(
    () => auditLogs.filter((l) => auditFilter === 'all' || l.targetType === auditFilter),
    [auditLogs, auditFilter],
  );

  const tabItems: { value: typeof tab; label: string; count?: number }[] = [
    { value: 'profile', label: 'Profile and credentials' },
    { value: 'preview', label: 'Preview access' },
    ...(isAdmin
      ? [
          { value: 'users' as const, label: 'Users and roles', count: users.length },
          { value: 'audit' as const, label: 'Audit logs', count: auditLogs.length },
          { value: 'history' as const, label: 'Database history', count: versionHistory.length },
        ]
      : []),
  ];

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    onUpdateProfile(displayName.trim(), institutionName.trim() || 'Primary Clinical Institution');
  };

  const handleCredSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!credForm.licenseNumber.trim() || !credForm.issuingBody.trim()) return;
    onSubmitCredential({
      licenseNumber: credForm.licenseNumber.trim(),
      issuingBody: credForm.issuingBody.trim(),
      specialty: credForm.specialty.trim(),
      expiryDate: credForm.expiryDate,
    });
    setCredForm({ licenseNumber: '', issuingBody: '', specialty: '', expiryDate: '' });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Settings</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Account profile, professional credential verification, role-based access control, and audit logs
        </p>
      </div>

      <SegmentedTabs ariaLabel="Settings sections" value={tab} onChange={setTab} items={tabItems} />

      {tab === 'profile' ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <form onSubmit={handleSaveProfile} className="space-y-4 rounded-md border border-hairline bg-surface p-6">
            <h2 className="text-base font-semibold text-ink">User profile</h2>
            <TextInput label="Email address" value={currentUser.email} disabled />
            <TextInput
              label="Assigned role"
              value={ROLE_LABELS[currentUser.role]}
              disabled
              hint="Roles are managed by a System or Institution Administrator."
            />
            <TextInput
              label="Display name"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
            <TextInput
              label="Healthcare institution"
              value={institutionName}
              onChange={(e) => setInstitutionName(e.target.value)}
            />
            <div className="flex justify-end">
              <Button variant="primary" size="sm" type="submit">
                Save profile
              </Button>
            </div>
          </form>

          <div className="space-y-4 rounded-md border border-hairline bg-surface p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-ink">Professional verification</h2>
              <StatusText
                tone={
                  currentUser.verificationStatus === 'verified'
                    ? 'nominal'
                    : currentUser.verificationStatus === 'rejected'
                      ? 'critical'
                      : 'caution'
                }
                label={
                  currentUser.verificationStatus === 'verified'
                    ? 'Verified'
                    : currentUser.verificationStatus === 'rejected'
                      ? 'Rejected'
                      : 'Pending'
                }
              />
            </div>

            <form onSubmit={handleCredSubmit} className="space-y-3">
              <TextInput
                label="Professional license number"
                required
                value={credForm.licenseNumber}
                onChange={(e) => setCredForm((f) => ({ ...f, licenseNumber: e.target.value }))}
                placeholder="e.g. MDCN / PCN registration number"
              />
              <TextInput
                label="Issuing regulatory body"
                required
                value={credForm.issuingBody}
                onChange={(e) => setCredForm((f) => ({ ...f, issuingBody: e.target.value }))}
                placeholder="e.g. Pharmacy Council of Nigeria (PCN), MDCN"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <TextInput
                  label="Specialty"
                  value={credForm.specialty}
                  onChange={(e) => setCredForm((f) => ({ ...f, specialty: e.target.value }))}
                  placeholder="e.g. Pediatrics, Clinical Pharmacy"
                />
                <TextInput
                  label="License expiry date"
                  type="date"
                  value={credForm.expiryDate}
                  onChange={(e) => setCredForm((f) => ({ ...f, expiryDate: e.target.value }))}
                />
              </div>
              <Button variant="secondary" size="sm" type="submit">
                Submit credential for verification
              </Button>
            </form>

            {myCredentials.length > 0 ? (
              <ul className="divide-y divide-hairline border-t border-hairline pt-3 text-xs">
                {myCredentials.map((c) => (
                  <li key={c.id} className="py-2">
                    <p className="font-medium text-ink">
                      {c.issuingBody} · <span className="font-mono">{c.licenseNumber}</span>
                    </p>
                    <p className="text-ink-muted">
                      Submitted {formatDate(c.submittedAt)} · Status: {c.status}
                      {c.reviewNotes ? ` · Note: ${c.reviewNotes}` : ''}
                    </p>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      ) : null}

      {tab === 'preview' ? (
        <div className="max-w-xl space-y-4 rounded-md border border-hairline bg-surface p-6">
          <h2 className="text-base font-semibold text-ink">Milestone 2 role preview</h2>
          <InlineNotice variant="info">
            This control exists strictly to inspect all 5 role-based views and verification gates during Milestone 2 frontend review. It will be replaced by server-verified Firebase Authentication and PostgreSQL RBAC in Milestone 3.
          </InlineNotice>
          <div className="space-y-2">
            {(Object.keys(ROLE_LABELS) as UserRole[]).map((role) => (
              <div
                key={role}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-hairline bg-canvas px-4 py-2.5 text-sm"
              >
                <span className="font-medium text-ink">{ROLE_LABELS[role]}</span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant={currentUser.role === role && currentUser.verificationStatus === 'verified' ? 'primary' : 'secondary'}
                    onClick={() => onSwitchPreviewRole(role, true)}
                  >
                    Verified
                  </Button>
                  <Button
                    size="sm"
                    variant={currentUser.role === role && currentUser.verificationStatus === 'pending' ? 'primary' : 'ghost'}
                    onClick={() => onSwitchPreviewRole(role, false)}
                  >
                    Pending
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {tab === 'users' && isAdmin ? (
        <div className="space-y-6">
          <div className="overflow-x-auto rounded-md border border-hairline bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-hairline bg-canvas text-xs font-medium text-ink-muted">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Verification</th>
                  <th className="px-4 py-3">Account</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">{u.displayName}</p>
                      <p className="text-xs text-ink-muted">{u.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={u.role}
                        aria-label={`Role for ${u.displayName}`}
                        onChange={(e) => onChangeUserRole(u.id, e.target.value as UserRole)}
                        className="rounded border border-hairline-strong bg-surface px-2 py-1 text-xs text-ink"
                      >
                        {(Object.keys(ROLE_LABELS) as UserRole[]).map((role) => (
                          <option key={role} value={role}>
                            {ROLE_LABELS[role]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusText
                        tone={
                          u.verificationStatus === 'verified'
                            ? 'nominal'
                            : u.verificationStatus === 'rejected'
                              ? 'critical'
                              : 'caution'
                        }
                        label={u.verificationStatus[0].toUpperCase() + u.verificationStatus.slice(1)}
                      />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-ink-secondary">
                      {u.isActive ? 'Active' : 'Deactivated'}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {u.id !== currentUser.id ? (
                        <Button size="sm" variant="ghost" onClick={() => setDeactivateTarget(u)}>
                          {u.isActive ? 'Deactivate' : 'Reactivate'}
                        </Button>
                      ) : (
                        <span className="text-xs text-ink-subtle">Current session</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <section className="space-y-3">
            <h2 className="text-base font-semibold text-ink">Credential verification queue</h2>
            {credentials.length === 0 ? (
              <EmptyState
                title="No credential submissions"
                description="Submitted professional licenses from clinicians and pharmacists appear here for review."
              />
            ) : (
              <div className="divide-y divide-hairline overflow-hidden rounded-md border border-hairline bg-surface">
                {credentials.map((c) => {
                  const owner = users.find((u) => u.id === c.userId);
                  return (
                    <div key={c.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 text-sm">
                      <div>
                        <p className="font-medium text-ink">
                          {owner?.displayName || c.userId} · {c.issuingBody}
                        </p>
                        <p className="text-xs text-ink-muted">
                          License <span className="font-mono">{c.licenseNumber}</span>
                          {c.specialty ? ` · ${c.specialty}` : ''} · Expiry {formatDate(c.expiryDate)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {c.status === 'pending' ? (
                          <>
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={() => {
                                setCredReview({ cred: c, status: 'verified' });
                                setCredReviewNote('');
                              }}
                            >
                              Verify
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                setCredReview({ cred: c, status: 'rejected' });
                                setCredReviewNote('');
                              }}
                            >
                              Reject
                            </Button>
                          </>
                        ) : (
                          <StatusText
                            tone={c.status === 'verified' ? 'nominal' : 'critical'}
                            label={c.status[0].toUpperCase() + c.status.slice(1)}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {tab === 'audit' && isAdmin ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <select
              value={auditFilter}
              onChange={(e) => setAuditFilter(e.target.value as 'all' | AuditLog['targetType'])}
              aria-label="Filter audit logs"
              className="min-h-[36px] rounded-md border border-hairline-strong bg-surface px-3 text-xs text-ink"
            >
              <option value="all">All event types</option>
              <option value="user">Users</option>
              <option value="credential">Credentials</option>
              <option value="patient">Patients</option>
              <option value="product">Products</option>
              <option value="reference">References</option>
              <option value="assessment">Assessments</option>
              <option value="alert">Safety alerts</option>
              <option value="review">Professional reviews</option>
              <option value="assistant">AI assistant</option>
              <option value="report">Reports</option>
            </select>
          </div>

          {filteredLogs.length === 0 ? (
            <EmptyState
              title="No audit events recorded"
              description="Sensitive reads, edits, approvals, alert acknowledgements, and exports are logged automatically."
            />
          ) : (
            <div className="overflow-x-auto rounded-md border border-hairline bg-surface">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-hairline bg-canvas text-ink-muted">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {filteredLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-4 py-2.5 font-mono text-ink-muted whitespace-nowrap tabular-nums">
                        {formatDateTime(l.createdAt)}
                      </td>
                      <td className="px-4 py-2.5 text-ink whitespace-nowrap">
                        {l.actorName} <span className="text-ink-subtle">({ROLE_LABELS[l.actorRole]})</span>
                      </td>
                      <td className="px-4 py-2.5 font-medium text-ink-secondary whitespace-nowrap">{l.action}</td>
                      <td className="px-4 py-2.5 text-ink-secondary">{l.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {tab === 'history' && isAdmin ? (
        versionHistory.length === 0 ? (
          <EmptyState
            title="No database updates yet"
            description="Every formulary draft edit, publication, and reference update is recorded with its version number."
          />
        ) : (
          <div className="overflow-x-auto rounded-md border border-hairline bg-surface">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-hairline bg-canvas text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Record</th>
                  <th className="px-4 py-3">Version</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Change summary</th>
                  <th className="px-4 py-3">Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {versionHistory.map((v) => (
                  <tr key={v.id}>
                    <td className="px-4 py-2.5 font-mono text-ink-muted whitespace-nowrap tabular-nums">
                      {formatDateTime(v.createdAt)}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-ink">{v.entityLabel}</td>
                    <td className="px-4 py-2.5 font-mono text-ink">v{v.version}</td>
                    <td className="px-4 py-2.5 text-ink-secondary">{APPROVAL_STATUS_LABELS[v.approvalStatus]}</td>
                    <td className="px-4 py-2.5 text-ink-secondary">{v.changeSummary}</td>
                    <td className="px-4 py-2.5 text-ink-muted">{v.actorName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : null}

      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        onClose={() => setDeactivateTarget(null)}
        onConfirm={() => {
          if (deactivateTarget) onToggleUserActive(deactivateTarget.id);
        }}
        title={deactivateTarget?.isActive ? 'Deactivate user account?' : 'Reactivate user account?'}
        description={
          deactivateTarget
            ? `${deactivateTarget.displayName} will ${deactivateTarget.isActive ? 'lose access immediately. Historical reviews and audit logs remain intact.' : 'regain access under their assigned role.'}`
            : ''
        }
        confirmLabel={deactivateTarget?.isActive ? 'Deactivate' : 'Reactivate'}
        variant={deactivateTarget?.isActive ? 'danger' : 'primary'}
      />

      <Modal
        open={Boolean(credReview)}
        onClose={() => setCredReview(null)}
        title={credReview?.status === 'verified' ? 'Verify credential' : 'Reject credential'}
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCredReview(null)}>
              Cancel
            </Button>
            <Button
              variant={credReview?.status === 'verified' ? 'primary' : 'danger'}
              disabled={!credReviewNote.trim()}
              onClick={() => {
                if (!credReview) return;
                onReviewCredential(credReview.cred.id, credReview.status, credReviewNote.trim());
                setCredReview(null);
              }}
            >
              Confirm
            </Button>
          </>
        }
      >
        <TextAreaInput
          label="Verification note"
          required
          rows={3}
          value={credReviewNote}
          onChange={(e) => setCredReviewNote(e.target.value)}
          placeholder="Document registry check or reason for rejection"
        />
      </Modal>
    </div>
  );
}
