import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import {
  canManagePatients,
  type Patient,
  type PatientAllergy,
  type PatientLabResult,
  type PatientMedicalHistory,
  type PatientMedication,
  type PatientSex,
  type PregnancyLactationStatus,
  type User,
} from '../../types/clinical.ts';
import { formatAge, formatDate, getPatientDisplayName } from '../../utils/format.ts';
import { validatePatientInput, type PatientDraftInput } from '../../utils/validation.ts';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  InlineNotice,
  SegmentedTabs,
  SelectInput,
  SlideOver,
  StatusText,
  TextAreaInput,
  TextInput,
} from '../ui/Primitives.tsx';

interface PatientsViewProps {
  currentUser: User;
  patients: Patient[];
  history: PatientMedicalHistory[];
  allergies: PatientAllergy[];
  medications: PatientMedication[];
  labs: PatientLabResult[];
  onSavePatient: (input: Omit<Patient, 'id' | 'createdByUserId' | 'createdAt' | 'updatedAt' | 'isArchived'>, existingId?: string) => void;
  onArchivePatient: (patientId: string) => void;
  onAddHistory: (item: Omit<PatientMedicalHistory, 'id' | 'createdAt'>) => void;
  onDeleteHistory: (id: string) => void;
  onAddAllergy: (item: Omit<PatientAllergy, 'id' | 'createdAt'>) => void;
  onDeleteAllergy: (id: string) => void;
  onAddMedication: (item: Omit<PatientMedication, 'id' | 'createdAt'>) => void;
  onToggleMedicationStatus: (id: string) => void;
  onAddLab: (item: Omit<PatientLabResult, 'id'>) => void;
  onDeleteLab: (id: string) => void;
  onStartAssessment: (patientId: string) => void;
}

const EMPTY_FORM: PatientDraftInput & { clinicalNotes: string } = {
  patientCode: '',
  fullName: '',
  pseudonym: '',
  dateOfBirth: '',
  sex: 'not_specified',
  weightKg: '',
  pregnancyLactationStatus: 'not_applicable',
  consentRecorded: false,
  clinicalNotes: '',
};

const SEX_LABELS: Record<PatientSex, string> = {
  female: 'Female',
  male: 'Male',
  intersex: 'Intersex',
  not_specified: 'Not specified',
};

const PREGNANCY_LABELS: Record<PregnancyLactationStatus, string> = {
  not_applicable: 'Not applicable',
  not_pregnant_or_breastfeeding: 'Not pregnant or breastfeeding',
  pregnant: 'Pregnant',
  breastfeeding: 'Breastfeeding',
  pregnant_and_breastfeeding: 'Pregnant and breastfeeding',
  unknown: 'Unknown',
};

export function PatientsView({
  currentUser,
  patients,
  history,
  allergies,
  medications,
  labs,
  onSavePatient,
  onArchivePatient,
  onAddHistory,
  onDeleteHistory,
  onAddAllergy,
  onDeleteAllergy,
  onAddMedication,
  onToggleMedicationStatus,
  onAddLab,
  onDeleteLab,
  onStartAssessment,
}: PatientsViewProps) {
  const canEdit = canManagePatients(currentUser);
  const [query, setQuery] = useState('');
  const [sexFilter, setSexFilter] = useState<'all' | PatientSex>('all');
  const [sortBy, setSortBy] = useState<'updated' | 'name' | 'weight'>('updated');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitted, setSubmitted] = useState(false);
  const [warningsConfirmed, setWarningsConfirmed] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<'overview' | 'history' | 'allergies' | 'medications' | 'labs'>('overview');
  const [archiveTarget, setArchiveTarget] = useState<Patient | null>(null);

  // Sub-record inline forms
  const [newHistory, setNewHistory] = useState({
    conditionName: '',
    status: 'active' as PatientMedicalHistory['status'],
    organSystemFlag: 'none' as PatientMedicalHistory['organSystemFlag'],
    onsetDate: '',
    notes: '',
  });
  const [newAllergy, setNewAllergy] = useState({
    substance: '',
    substanceType: 'active_ingredient' as PatientAllergy['substanceType'],
    reaction: '',
    severity: 'moderate' as PatientAllergy['severity'],
    notes: '',
  });
  const [newMed, setNewMed] = useState({
    medicationName: '',
    activeIngredient: '',
    startDate: '',
    notes: '',
  });
  const [newLab, setNewLab] = useState({
    testName: '',
    value: '',
    unit: '',
    referenceRange: '',
    isAbnormal: false,
    measuredAt: new Date().toISOString().slice(0, 10),
    notes: '',
  });

  const activePatients = useMemo(() => patients.filter((p) => !p.isArchived), [patients]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = activePatients.filter((p) => {
      if (sexFilter !== 'all' && p.sex !== sexFilter) return false;
      if (!q) return true;
      return (
        p.patientCode.toLowerCase().includes(q) ||
        p.fullName.toLowerCase().includes(q) ||
        p.pseudonym.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'name') return getPatientDisplayName(a).localeCompare(getPatientDisplayName(b));
      if (sortBy === 'weight') return b.weightKg - a.weightKg;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [activePatients, query, sexFilter, sortBy]);

  const issues = useMemo(() => validatePatientInput(form), [form]);
  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');
  const fieldError = (name: string) => (submitted ? errors.find((e) => e.field === name)?.message : undefined);

  const selectedPatient = useMemo(
    () => activePatients.find((p) => p.id === selectedId) || null,
    [activePatients, selectedId],
  );
  const selectedHistory = useMemo(() => history.filter((h) => h.patientId === selectedId), [history, selectedId]);
  const selectedAllergies = useMemo(() => allergies.filter((a) => a.patientId === selectedId), [allergies, selectedId]);
  const selectedMeds = useMemo(() => medications.filter((m) => m.patientId === selectedId), [medications, selectedId]);
  const selectedLabs = useMemo(() => labs.filter((l) => l.patientId === selectedId), [labs, selectedId]);

  const openCreate = () => {
    setEditingId(undefined);
    setForm(EMPTY_FORM);
    setSubmitted(false);
    setWarningsConfirmed(false);
    setFormOpen(true);
  };

  const openEdit = (p: Patient) => {
    setEditingId(p.id);
    setForm({
      patientCode: p.patientCode,
      fullName: p.fullName,
      pseudonym: p.pseudonym,
      dateOfBirth: p.dateOfBirth,
      sex: p.sex,
      weightKg: String(p.weightKg),
      pregnancyLactationStatus: p.pregnancyLactationStatus,
      consentRecorded: p.consentRecorded,
      clinicalNotes: p.clinicalNotes,
    });
    setSubmitted(false);
    setWarningsConfirmed(false);
    setFormOpen(true);
  };

  const handleSubmitPatient = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (errors.length > 0) return;
    if (warnings.length > 0 && !warningsConfirmed) return;

    const duplicate = activePatients.some(
      (p) => p.id !== editingId && p.patientCode.trim().toLowerCase() === form.patientCode.trim().toLowerCase(),
    );
    if (duplicate) return;

    onSavePatient(
      {
        patientCode: form.patientCode.trim(),
        fullName: form.fullName.trim(),
        pseudonym: form.pseudonym.trim(),
        dateOfBirth: form.dateOfBirth,
        sex: form.sex,
        weightKg: Number(form.weightKg),
        pregnancyLactationStatus: form.pregnancyLactationStatus,
        consentRecorded: form.consentRecorded,
        consentRecordedAt: form.consentRecorded ? new Date().toISOString() : null,
        clinicalNotes: form.clinicalNotes.trim(),
      },
      editingId,
    );
    setFormOpen(false);
  };

  const duplicateCodeError =
    submitted &&
    activePatients.some(
      (p) => p.id !== editingId && p.patientCode.trim().toLowerCase() === form.patientCode.trim().toLowerCase(),
    )
      ? 'A patient with this identification number already exists.'
      : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Patients</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Full name and patient ID with role-restricted access · {activePatients.length} active{' '}
            {activePatients.length === 1 ? 'record' : 'records'}
          </p>
        </div>
        {canEdit ? (
          <Button variant="primary" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            <span>Register patient</span>
          </Button>
        ) : null}
      </div>

      {!canEdit ? (
        <InlineNotice variant="info">
          Administrative roles have metadata oversight only. Switch to a Medical Doctor, Clinical Pharmacist, or Registered Pharmacist role in Settings to create or edit clinical patient records.
        </InlineNotice>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by patient ID, full name, or pseudonym"
            aria-label="Search patients"
            className="w-full min-h-[38px] rounded-md border border-hairline-strong bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinical-700"
          />
        </div>
        <select
          value={sexFilter}
          onChange={(e) => setSexFilter(e.target.value as 'all' | PatientSex)}
          aria-label="Filter by sex"
          className="min-h-[38px] rounded-md border border-hairline-strong bg-surface px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinical-700"
        >
          <option value="all">All sex categories</option>
          {(Object.keys(SEX_LABELS) as PatientSex[]).map((sex) => (
            <option key={sex} value={sex}>
              {SEX_LABELS[sex]}
            </option>
          ))}
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'updated' | 'name' | 'weight')}
          aria-label="Sort patients"
          className="min-h-[38px] rounded-md border border-hairline-strong bg-surface px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinical-700"
        >
          <option value="updated">Sort: Recently updated</option>
          <option value="name">Sort: Name (A–Z)</option>
          <option value="weight">Sort: Weight (high–low)</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={activePatients.length === 0 ? 'No patients registered yet' : 'No matching patients'}
          description={
            activePatients.length === 0
              ? 'Register a patient with age, weight in kilograms, allergies, current medications, and relevant history before running a suspension assessment.'
              : 'Adjust your search query or filter criteria to locate the patient record.'
          }
          action={
            activePatients.length === 0 && canEdit ? (
              <Button variant="primary" onClick={openCreate}>
                Register first patient
              </Button>
            ) : activePatients.length > 0 ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setQuery('');
                  setSexFilter('all');
                }}
              >
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-md border border-hairline bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-hairline bg-canvas text-xs font-medium text-ink-muted">
              <tr>
                <th className="px-4 py-3">Patient ID</th>
                <th className="px-4 py-3">Name / identifier</th>
                <th className="px-4 py-3">Age</th>
                <th className="px-4 py-3">Sex</th>
                <th className="px-4 py-3 text-right">Weight (kg)</th>
                <th className="px-4 py-3 text-right">Allergies</th>
                <th className="px-4 py-3">Consent</th>
                <th className="px-4 py-3 text-right">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {filtered.map((patient) => {
                const allergyCount = allergies.filter((a) => a.patientId === patient.id).length;
                return (
                  <tr
                    key={patient.id}
                    onClick={() => {
                      setSelectedId(patient.id);
                      setDetailTab('overview');
                    }}
                    className="cursor-pointer transition-colors hover:bg-canvas"
                  >
                    <td className="px-4 py-3 font-mono text-xs font-medium text-clinical-700 whitespace-nowrap tabular-nums">
                      {patient.patientCode}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">{getPatientDisplayName(patient)}</p>
                      {patient.fullName && patient.pseudonym ? (
                        <p className="text-xs text-ink-subtle">Pseudonym: {patient.pseudonym}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-ink-secondary whitespace-nowrap tabular-nums">
                      {formatAge(patient.dateOfBirth)}
                    </td>
                    <td className="px-4 py-3 text-ink-secondary whitespace-nowrap">
                      {SEX_LABELS[patient.sex]}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-ink whitespace-nowrap tabular-nums">
                      {patient.weightKg.toFixed(1)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-ink-secondary whitespace-nowrap tabular-nums">
                      {allergyCount}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusText
                        tone={patient.consentRecorded ? 'nominal' : 'caution'}
                        label={patient.consentRecorded ? 'Recorded' : 'Pending'}
                      />
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-ink-muted whitespace-nowrap tabular-nums">
                      {formatDate(patient.updatedAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Register / Edit Patient SlideOver */}
      <SlideOver
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit patient record' : 'Register patient'}
        subtitle="Only clinically necessary identifiers and safety parameters are requested."
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="patient-form">
              {editingId ? 'Save changes' : 'Create patient record'}
            </Button>
          </>
        }
      >
        <form id="patient-form" onSubmit={handleSubmitPatient} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput
              label="Patient ID"
              required
              value={form.patientCode}
              onChange={(e) => setForm((f) => ({ ...f, patientCode: e.target.value }))}
              placeholder="e.g. PT-2026-001"
              error={duplicateCodeError || fieldError('patientCode')}
            />
            <TextInput
              label="Full name"
              required
              value={form.fullName}
              onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
              placeholder="Patient legal name"
              error={fieldError('fullName')}
            />
          </div>

          <TextInput
            label="Approved pseudonymous identifier (optional)"
            value={form.pseudonym}
            onChange={(e) => setForm((f) => ({ ...f, pseudonym: e.target.value }))}
            placeholder="Optional institutional alias"
            hint="Used instead of full name in de-identified summaries."
          />

          <div className="grid gap-4 sm:grid-cols-3">
            <TextInput
              label="Date of birth"
              type="date"
              required
              value={form.dateOfBirth}
              onChange={(e) => setForm((f) => ({ ...f, dateOfBirth: e.target.value }))}
              hint={form.dateOfBirth ? `Calculated age: ${formatAge(form.dateOfBirth)}` : undefined}
              error={fieldError('dateOfBirth')}
            />
            <SelectInput
              label="Sex"
              value={form.sex}
              onChange={(e) => setForm((f) => ({ ...f, sex: e.target.value as PatientSex }))}
            >
              {(Object.keys(SEX_LABELS) as PatientSex[]).map((sex) => (
                <option key={sex} value={sex}>
                  {SEX_LABELS[sex]}
                </option>
              ))}
            </SelectInput>
            <TextInput
              label="Weight (kg)"
              type="number"
              step="0.1"
              min="0.3"
              max="400"
              required
              value={form.weightKg}
              onChange={(e) => setForm((f) => ({ ...f, weightKg: e.target.value }))}
              placeholder="e.g. 14.5"
              error={fieldError('weightKg')}
            />
          </div>

          <SelectInput
            label="Pregnancy or breastfeeding status"
            value={form.pregnancyLactationStatus}
            onChange={(e) =>
              setForm((f) => ({ ...f, pregnancyLactationStatus: e.target.value as PregnancyLactationStatus }))
            }
            error={fieldError('pregnancyLactationStatus')}
          >
            {(Object.keys(PREGNANCY_LABELS) as PregnancyLactationStatus[]).map((status) => (
              <option key={status} value={status}>
                {PREGNANCY_LABELS[status]}
              </option>
            ))}
          </SelectInput>

          <TextAreaInput
            label="Relevant clinical notes (optional)"
            rows={3}
            value={form.clinicalNotes}
            onChange={(e) => setForm((f) => ({ ...f, clinicalNotes: e.target.value }))}
            placeholder="Swallowing difficulties, administration considerations, or caregiver notes"
          />

          <label className="flex items-start gap-2.5 rounded-md border border-hairline bg-canvas p-3 text-sm text-ink-secondary">
            <input
              type="checkbox"
              checked={form.consentRecorded}
              onChange={(e) => setForm((f) => ({ ...f, consentRecorded: e.target.checked }))}
              className="mt-0.5 h-4 w-4 rounded border-hairline-strong text-clinical-700 focus:ring-clinical-700"
            />
            <span>
              Explicit patient or guardian consent for clinical record processing has been recorded (NDPA 2023).
            </span>
          </label>

          {warnings.length > 0 ? (
            <InlineNotice variant="caution" title="Plausibility and completeness checks">
              <ul className="list-disc space-y-1 pl-4 text-xs">
                {warnings.map((w, idx) => (
                  <li key={idx}>{w.message}</li>
                ))}
              </ul>
              <label className="mt-3 flex items-center gap-2 text-xs font-medium text-amber-950">
                <input
                  type="checkbox"
                  checked={warningsConfirmed}
                  onChange={(e) => setWarningsConfirmed(e.target.checked)}
                  className="h-4 w-4 rounded border-amber-600 text-clinical-700 focus:ring-clinical-700"
                />
                <span>I have verified these flagged values and wish to proceed</span>
              </label>
              {submitted && !warningsConfirmed ? (
                <p className="mt-1.5 text-xs font-medium text-critical-700">
                  Please confirm the flagged checks above before saving.
                </p>
              ) : null}
            </InlineNotice>
          ) : null}
        </form>
      </SlideOver>

      {/* Patient Detail SlideOver */}
      <SlideOver
        open={Boolean(selectedPatient)}
        onClose={() => setSelectedId(null)}
        title={selectedPatient ? getPatientDisplayName(selectedPatient) : ''}
        subtitle={
          selectedPatient
            ? `${selectedPatient.patientCode} · ${formatAge(selectedPatient.dateOfBirth)} · ${selectedPatient.weightKg.toFixed(1)} kg · ${SEX_LABELS[selectedPatient.sex]}`
            : undefined
        }
        width="max-w-3xl"
        footer={
          selectedPatient && canEdit ? (
            <div className="flex w-full flex-wrap items-center justify-between gap-3">
              <Button variant="ghost" onClick={() => setArchiveTarget(selectedPatient)}>
                Archive record
              </Button>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => openEdit(selectedPatient)}>
                  Edit demographics
                </Button>
                <Button
                  variant="primary"
                  onClick={() => {
                    const id = selectedPatient.id;
                    setSelectedId(null);
                    onStartAssessment(id);
                  }}
                >
                  Start suspension assessment
                </Button>
              </div>
            </div>
          ) : undefined
        }
      >
        {selectedPatient ? (
          <div className="space-y-5">
            <SegmentedTabs
              ariaLabel="Patient clinical sections"
              value={detailTab}
              onChange={setDetailTab}
              items={[
                { value: 'overview', label: 'Overview' },
                { value: 'allergies', label: 'Allergies', count: selectedAllergies.length },
                { value: 'medications', label: 'Medications', count: selectedMeds.length },
                { value: 'history', label: 'History', count: selectedHistory.length },
                { value: 'labs', label: 'Labs', count: selectedLabs.length },
              ]}
            />

            {detailTab === 'overview' ? (
              <dl className="grid grid-cols-1 gap-x-6 gap-y-4 divide-y divide-hairline sm:grid-cols-2 sm:divide-y-0">
                {[
                  ['Patient ID', selectedPatient.patientCode],
                  ['Full name', selectedPatient.fullName || '—'],
                  ['Pseudonym', selectedPatient.pseudonym || '—'],
                  ['Date of birth', `${formatDate(selectedPatient.dateOfBirth)} (${formatAge(selectedPatient.dateOfBirth)})`],
                  ['Sex', SEX_LABELS[selectedPatient.sex]],
                  ['Weight', `${selectedPatient.weightKg.toFixed(1)} kg`],
                  ['Pregnancy / breastfeeding', PREGNANCY_LABELS[selectedPatient.pregnancyLactationStatus]],
                  ['Privacy consent', selectedPatient.consentRecorded ? `Recorded (${formatDate(selectedPatient.consentRecordedAt)})` : 'Not recorded'],
                ].map(([label, val]) => (
                  <div key={label} className="border-b border-hairline pb-3">
                    <dt className="text-xs text-ink-muted">{label}</dt>
                    <dd className="mt-1 text-sm font-medium text-ink">{val}</dd>
                  </div>
                ))}
                <div className="sm:col-span-2">
                  <dt className="text-xs text-ink-muted">Clinical notes</dt>
                  <dd className="mt-1 text-sm leading-relaxed text-ink-secondary">
                    {selectedPatient.clinicalNotes || 'No clinical notes recorded.'}
                  </dd>
                </div>
              </dl>
            ) : null}

            {detailTab === 'allergies' ? (
              <div className="space-y-4">
                {canEdit ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newAllergy.substance.trim()) return;
                      onAddAllergy({ ...newAllergy, substance: newAllergy.substance.trim(), patientId: selectedPatient.id });
                      setNewAllergy({ substance: '', substanceType: 'active_ingredient', reaction: '', severity: 'moderate', notes: '' });
                    }}
                    className="grid gap-3 border-b border-hairline pb-4 sm:grid-cols-2"
                  >
                    <TextInput
                      label="Substance / allergen"
                      required
                      value={newAllergy.substance}
                      onChange={(e) => setNewAllergy((s) => ({ ...s, substance: e.target.value }))}
                      placeholder="e.g. Penicillin, sucrose, sulfonamide"
                    />
                    <SelectInput
                      label="Type"
                      value={newAllergy.substanceType}
                      onChange={(e) =>
                        setNewAllergy((s) => ({ ...s, substanceType: e.target.value as PatientAllergy['substanceType'] }))
                      }
                    >
                      <option value="active_ingredient">Active ingredient</option>
                      <option value="drug_class">Drug class</option>
                      <option value="excipient">Excipient</option>
                      <option value="other">Other</option>
                    </SelectInput>
                    <TextInput
                      label="Reaction"
                      value={newAllergy.reaction}
                      onChange={(e) => setNewAllergy((s) => ({ ...s, reaction: e.target.value }))}
                      placeholder="e.g. Urticaria, angioedema"
                    />
                    <SelectInput
                      label="Severity"
                      value={newAllergy.severity}
                      onChange={(e) =>
                        setNewAllergy((s) => ({ ...s, severity: e.target.value as PatientAllergy['severity'] }))
                      }
                    >
                      <option value="mild">Mild</option>
                      <option value="moderate">Moderate</option>
                      <option value="severe">Severe</option>
                      <option value="anaphylaxis">Anaphylaxis</option>
                    </SelectInput>
                    <div className="sm:col-span-2">
                      <Button variant="secondary" size="sm" type="submit">
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add allergy</span>
                      </Button>
                    </div>
                  </form>
                ) : null}

                {selectedAllergies.length === 0 ? (
                  <p className="text-sm text-ink-muted">No allergies recorded. Verify directly with the patient or caregiver before clinical decisions.</p>
                ) : (
                  <ul className="divide-y divide-hairline border-t border-hairline">
                    {selectedAllergies.map((a) => (
                      <li key={a.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                        <div>
                          <p className="font-medium text-ink">
                            {a.substance}{' '}
                            <span className="text-xs font-normal text-ink-muted">
                              · {a.substanceType.replace('_', ' ')}
                            </span>
                          </p>
                          <p className="mt-0.5 text-xs text-ink-muted">
                            {a.reaction || 'Reaction not specified'}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <StatusText
                            tone={a.severity === 'severe' || a.severity === 'anaphylaxis' ? 'critical' : a.severity === 'moderate' ? 'caution' : 'info'}
                            label={a.severity[0].toUpperCase() + a.severity.slice(1)}
                          />
                          {canEdit ? (
                            <button
                              type="button"
                              onClick={() => onDeleteAllergy(a.id)}
                              aria-label={`Remove ${a.substance} allergy`}
                              className="rounded p-1 text-ink-subtle hover:bg-critical-50 hover:text-critical-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}

            {detailTab === 'medications' ? (
              <div className="space-y-4">
                {canEdit ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newMed.medicationName.trim()) return;
                      onAddMedication({
                        patientId: selectedPatient.id,
                        medicationName: newMed.medicationName.trim(),
                        activeIngredient: newMed.activeIngredient.trim(),
                        status: 'active',
                        startDate: newMed.startDate,
                        notes: newMed.notes.trim(),
                      });
                      setNewMed({ medicationName: '', activeIngredient: '', startDate: '', notes: '' });
                    }}
                    className="grid gap-3 border-b border-hairline pb-4 sm:grid-cols-2"
                  >
                    <TextInput
                      label="Medication name"
                      required
                      value={newMed.medicationName}
                      onChange={(e) => setNewMed((s) => ({ ...s, medicationName: e.target.value }))}
                      placeholder="Current medication"
                    />
                    <TextInput
                      label="Active ingredient"
                      value={newMed.activeIngredient}
                      onChange={(e) => setNewMed((s) => ({ ...s, activeIngredient: e.target.value }))}
                      placeholder="Used for interaction & duplicate checks"
                    />
                    <TextInput
                      label="Start date"
                      type="date"
                      value={newMed.startDate}
                      onChange={(e) => setNewMed((s) => ({ ...s, startDate: e.target.value }))}
                    />
                    <TextInput
                      label="Notes"
                      value={newMed.notes}
                      onChange={(e) => setNewMed((s) => ({ ...s, notes: e.target.value }))}
                      placeholder="Optional context"
                    />
                    <div className="sm:col-span-2">
                      <Button variant="secondary" size="sm" type="submit">
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add current medication</span>
                      </Button>
                    </div>
                  </form>
                ) : null}

                {selectedMeds.length === 0 ? (
                  <p className="text-sm text-ink-muted">No current medications recorded.</p>
                ) : (
                  <ul className="divide-y divide-hairline border-t border-hairline">
                    {selectedMeds.map((m) => (
                      <li key={m.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                        <div>
                          <p className="font-medium text-ink">
                            {m.medicationName}
                            {m.activeIngredient ? (
                              <span className="text-xs font-normal text-ink-muted"> · {m.activeIngredient}</span>
                            ) : null}
                          </p>
                          <p className="mt-0.5 text-xs text-ink-muted">
                            Started {formatDate(m.startDate)} {m.notes ? `· ${m.notes}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <StatusText
                            tone={m.status === 'active' ? 'nominal' : 'neutral'}
                            label={m.status === 'active' ? 'Active' : 'Stopped'}
                          />
                          {canEdit ? (
                            <Button size="sm" variant="ghost" onClick={() => onToggleMedicationStatus(m.id)}>
                              {m.status === 'active' ? 'Mark stopped' : 'Reactivate'}
                            </Button>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}

            {detailTab === 'history' ? (
              <div className="space-y-4">
                {canEdit ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newHistory.conditionName.trim()) return;
                      onAddHistory({
                        ...newHistory,
                        conditionName: newHistory.conditionName.trim(),
                        patientId: selectedPatient.id,
                      });
                      setNewHistory({ conditionName: '', status: 'active', organSystemFlag: 'none', onsetDate: '', notes: '' });
                    }}
                    className="grid gap-3 border-b border-hairline pb-4 sm:grid-cols-2"
                  >
                    <TextInput
                      label="Condition"
                      required
                      value={newHistory.conditionName}
                      onChange={(e) => setNewHistory((s) => ({ ...s, conditionName: e.target.value }))}
                      placeholder="e.g. Asthma, chronic kidney disease"
                    />
                    <SelectInput
                      label="Organ safety flag"
                      value={newHistory.organSystemFlag}
                      onChange={(e) =>
                        setNewHistory((s) => ({
                          ...s,
                          organSystemFlag: e.target.value as PatientMedicalHistory['organSystemFlag'],
                        }))
                      }
                    >
                      <option value="none">None</option>
                      <option value="renal">Renal</option>
                      <option value="hepatic">Hepatic</option>
                      <option value="cardiac">Cardiac</option>
                      <option value="respiratory">Respiratory</option>
                      <option value="other">Other</option>
                    </SelectInput>
                    <SelectInput
                      label="Status"
                      value={newHistory.status}
                      onChange={(e) =>
                        setNewHistory((s) => ({ ...s, status: e.target.value as PatientMedicalHistory['status'] }))
                      }
                    >
                      <option value="active">Active</option>
                      <option value="chronic">Chronic</option>
                      <option value="resolved">Resolved</option>
                    </SelectInput>
                    <TextInput
                      label="Onset date"
                      type="date"
                      value={newHistory.onsetDate}
                      onChange={(e) => setNewHistory((s) => ({ ...s, onsetDate: e.target.value }))}
                    />
                    <div className="sm:col-span-2">
                      <Button variant="secondary" size="sm" type="submit">
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add history item</span>
                      </Button>
                    </div>
                  </form>
                ) : null}

                {selectedHistory.length === 0 ? (
                  <p className="text-sm text-ink-muted">No medical history recorded.</p>
                ) : (
                  <ul className="divide-y divide-hairline border-t border-hairline">
                    {selectedHistory.map((h) => (
                      <li key={h.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                        <div>
                          <p className="font-medium text-ink">
                            {h.conditionName}
                            {h.organSystemFlag !== 'none' ? (
                              <span className="text-xs font-normal text-ink-muted"> · {h.organSystemFlag}</span>
                            ) : null}
                          </p>
                          <p className="mt-0.5 text-xs text-ink-muted">
                            Onset {formatDate(h.onsetDate)}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <StatusText
                            tone={h.status === 'resolved' ? 'neutral' : 'caution'}
                            label={h.status[0].toUpperCase() + h.status.slice(1)}
                          />
                          {canEdit ? (
                            <button
                              type="button"
                              onClick={() => onDeleteHistory(h.id)}
                              aria-label={`Remove ${h.conditionName}`}
                              className="rounded p-1 text-ink-subtle hover:bg-critical-50 hover:text-critical-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}

            {detailTab === 'labs' ? (
              <div className="space-y-4">
                {canEdit ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newLab.testName.trim() || !newLab.value.trim()) return;
                      onAddLab({ ...newLab, testName: newLab.testName.trim(), value: newLab.value.trim(), patientId: selectedPatient.id });
                      setNewLab({
                        testName: '',
                        value: '',
                        unit: '',
                        referenceRange: '',
                        isAbnormal: false,
                        measuredAt: new Date().toISOString().slice(0, 10),
                        notes: '',
                      });
                    }}
                    className="grid gap-3 border-b border-hairline pb-4 sm:grid-cols-3"
                  >
                    <TextInput
                      label="Test name"
                      required
                      value={newLab.testName}
                      onChange={(e) => setNewLab((s) => ({ ...s, testName: e.target.value }))}
                      placeholder="e.g. eGFR, ALT, Creatinine"
                    />
                    <TextInput
                      label="Result value"
                      required
                      value={newLab.value}
                      onChange={(e) => setNewLab((s) => ({ ...s, value: e.target.value }))}
                      placeholder="e.g. 88"
                    />
                    <TextInput
                      label="Unit"
                      value={newLab.unit}
                      onChange={(e) => setNewLab((s) => ({ ...s, unit: e.target.value }))}
                      placeholder="e.g. mL/min/1.73m²"
                    />
                    <TextInput
                      label="Reference range"
                      value={newLab.referenceRange}
                      onChange={(e) => setNewLab((s) => ({ ...s, referenceRange: e.target.value }))}
                      placeholder="Optional lab range"
                    />
                    <TextInput
                      label="Date measured"
                      type="date"
                      value={newLab.measuredAt}
                      onChange={(e) => setNewLab((s) => ({ ...s, measuredAt: e.target.value }))}
                    />
                    <label className="flex items-end gap-2 pb-2 text-sm text-ink-secondary">
                      <input
                        type="checkbox"
                        checked={newLab.isAbnormal}
                        onChange={(e) => setNewLab((s) => ({ ...s, isAbnormal: e.target.checked }))}
                        className="h-4 w-4 rounded border-hairline-strong text-clinical-700"
                      />
                      <span>Flag as abnormal</span>
                    </label>
                    <div className="sm:col-span-3">
                      <Button variant="secondary" size="sm" type="submit">
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add lab result</span>
                      </Button>
                    </div>
                  </form>
                ) : null}

                {selectedLabs.length === 0 ? (
                  <p className="text-sm text-ink-muted">No laboratory results recorded.</p>
                ) : (
                  <ul className="divide-y divide-hairline border-t border-hairline">
                    {selectedLabs.map((l) => (
                      <li key={l.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                        <div>
                          <p className="font-medium text-ink">
                            {l.testName}:{' '}
                            <span className="font-mono text-xs tabular-nums">
                              {l.value} {l.unit}
                            </span>
                          </p>
                          <p className="mt-0.5 text-xs text-ink-muted">
                            {formatDate(l.measuredAt)} {l.referenceRange ? `· Ref: ${l.referenceRange}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <StatusText
                            tone={l.isAbnormal ? 'critical' : 'nominal'}
                            label={l.isAbnormal ? 'Abnormal' : 'Within range'}
                          />
                          {canEdit ? (
                            <button
                              type="button"
                              onClick={() => onDeleteLab(l.id)}
                              aria-label={`Remove ${l.testName}`}
                              className="rounded p-1 text-ink-subtle hover:bg-critical-50 hover:text-critical-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </div>
        ) : null}
      </SlideOver>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => {
          if (archiveTarget) {
            onArchivePatient(archiveTarget.id);
            setSelectedId(null);
          }
        }}
        title="Archive patient record?"
        description={
          archiveTarget
            ? `${getPatientDisplayName(archiveTarget)} (${archiveTarget.patientCode}) will be archived from active search. Historical assessments and audit logs remain preserved.`
            : ''
        }
        confirmLabel="Archive"
        variant="danger"
      />
    </div>
  );
}
