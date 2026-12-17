import type {
  Patient,
  PatientAllergy,
  PatientLabResult,
  PatientMedicalHistory,
  PatientMedication,
  PatientSnapshot,
} from '../types/clinical.ts';
import { calculateAgeDetails } from './validation.ts';

export function formatAge(dateOfBirth: string): string {
  const age = calculateAgeDetails(dateOfBirth);
  if (!age.valid) return 'Invalid DOB';
  if (age.totalMonths < 1) {
    return `${age.totalDays} ${age.totalDays === 1 ? 'day' : 'days'}`;
  }
  if (age.years < 2) {
    return `${age.totalMonths} mo`;
  }
  if (age.years < 12 && age.remainingMonths > 0) {
    return `${age.years} yr ${age.remainingMonths} mo`;
  }
  return `${age.years} yr`;
}

export function formatAgeBand(ageMonths: number): string {
  if (ageMonths < 1) return 'Neonate (< 1 month)';
  if (ageMonths < 12) return 'Infant (1–11 months)';
  if (ageMonths < 24) return 'Toddler (12–23 months)';
  if (ageMonths < 72) return 'Early child (2–5 years)';
  if (ageMonths < 144) return 'Child (6–11 years)';
  if (ageMonths < 216) return 'Adolescent (12–17 years)';
  if (ageMonths < 780) return 'Adult (18–64 years)';
  return 'Older adult (65+ years)';
}

export function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getPatientDisplayName(patient: Patient): string {
  if (patient.fullName.trim()) return patient.fullName.trim();
  return patient.pseudonym.trim() || patient.patientCode;
}

export function buildPatientSnapshot(
  patient: Patient,
  allergies: PatientAllergy[],
  medications: PatientMedication[],
  history: PatientMedicalHistory[],
  labs: PatientLabResult[],
): PatientSnapshot {
  const age = calculateAgeDetails(patient.dateOfBirth);
  return {
    patientCode: patient.patientCode,
    displayLabel: getPatientDisplayName(patient),
    ageLabel: formatAge(patient.dateOfBirth),
    ageMonths: age.valid ? age.totalMonths : 0,
    sex: patient.sex,
    weightKg: patient.weightKg,
    pregnancyLactationStatus: patient.pregnancyLactationStatus,
    allergyCount: allergies.length,
    allergiesSummary: allergies.map((a) => `${a.substance} (${a.severity})`),
    activeMedicationsSummary: medications
      .filter((m) => m.status === 'active')
      .map((m) => (m.activeIngredient ? `${m.medicationName} [${m.activeIngredient}]` : m.medicationName)),
    activeConditionsSummary: history
      .filter((h) => h.status !== 'resolved')
      .map((h) => (h.organSystemFlag !== 'none' ? `${h.conditionName} (${h.organSystemFlag})` : h.conditionName)),
    abnormalLabsSummary: labs
      .filter((l) => l.isAbnormal)
      .map((l) => `${l.testName}: ${l.value} ${l.unit}`.trim()),
  };
}

export function buildDeidentifiedSummary(
  patient: Patient,
  allergies: PatientAllergy[],
  medications: PatientMedication[],
  history: PatientMedicalHistory[],
): { label: string; payload: Record<string, string | string[]> } {
  const age = calculateAgeDetails(patient.dateOfBirth);
  const band = age.valid ? formatAgeBand(age.totalMonths) : 'Unknown age band';
  const activeMeds = medications
    .filter((m) => m.status === 'active')
    .map((m) => m.activeIngredient || m.medicationName);
  const organFlags = Array.from(
    new Set(
      history
        .filter((h) => h.status !== 'resolved' && h.organSystemFlag !== 'none')
        .map((h) => `${h.organSystemFlag} history`),
    ),
  );
  return {
    label: `${band} · ${patient.weightKg} kg · ${allergies.length} allergy ${allergies.length === 1 ? 'entry' : 'entries'}`,
    payload: {
      ageBand: band,
      weightKg: `${patient.weightKg} kg`,
      sex: patient.sex,
      pregnancyLactation: patient.pregnancyLactationStatus,
      allergies: allergies.length ? allergies.map((a) => `${a.substance} (${a.severity})`) : ['None recorded'],
      activeIngredients: activeMeds.length ? activeMeds : ['None recorded'],
      organFlags: organFlags.length ? organFlags : ['None recorded'],
    },
  };
}

function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  // Neutralize spreadsheet formula prefixes
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function downloadCsv(filename: string, headers: string[], rows: unknown[][]): void {
  const lines = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.map(escapeCsvCell).join(','))];
  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function createId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function formatAgeRange(minMonths: number | null, maxMonths: number | null): string {
  const fmt = (m: number) => (m < 24 ? `${m} mo` : `${Math.floor(m / 12)} yr`);
  if (minMonths === null && maxMonths === null) return 'Not specified';
  if (minMonths !== null && maxMonths === null) return `≥ ${fmt(minMonths)}`;
  if (minMonths === null && maxMonths !== null) return `≤ ${fmt(maxMonths)}`;
  return `${fmt(minMonths!)} – ${fmt(maxMonths!)}`;
}

export function formatWeightRange(minKg: number | null, maxKg: number | null): string {
  if (minKg === null && maxKg === null) return 'Not specified';
  if (minKg !== null && maxKg === null) return `≥ ${minKg} kg`;
  if (minKg === null && maxKg !== null) return `≤ ${maxKg} kg`;
  return `${minKg} – ${maxKg} kg`;
}
