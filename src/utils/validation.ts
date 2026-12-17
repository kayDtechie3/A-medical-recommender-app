import type { PatientSex, PregnancyLactationStatus } from '../types/clinical.ts';

export interface ValidationIssue {
  field: string;
  severity: 'error' | 'warning';
  message: string;
}

export function calculateAgeDetails(dateOfBirth: string): {
  valid: boolean;
  totalDays: number;
  totalMonths: number;
  years: number;
  remainingMonths: number;
} {
  if (!dateOfBirth) {
    return { valid: false, totalDays: 0, totalMonths: 0, years: 0, remainingMonths: 0 };
  }
  const dob = new Date(`${dateOfBirth}T00:00:00`);
  if (Number.isNaN(dob.getTime())) {
    return { valid: false, totalDays: 0, totalMonths: 0, years: 0, remainingMonths: 0 };
  }
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = today.getTime() - dob.getTime();
  if (diffMs < 0) {
    return { valid: false, totalDays: -1, totalMonths: -1, years: -1, remainingMonths: 0 };
  }
  const totalDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  let years = today.getFullYear() - dob.getFullYear();
  let months = today.getMonth() - dob.getMonth();
  if (today.getDate() < dob.getDate()) {
    months -= 1;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  const totalMonths = years * 12 + months;
  return { valid: true, totalDays, totalMonths, years, remainingMonths: months };
}

export interface PatientDraftInput {
  patientCode: string;
  fullName: string;
  pseudonym: string;
  dateOfBirth: string;
  sex: PatientSex;
  weightKg: string;
  pregnancyLactationStatus: PregnancyLactationStatus;
  consentRecorded: boolean;
}

export function validatePatientInput(input: PatientDraftInput): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!input.patientCode.trim()) {
    issues.push({
      field: 'patientCode',
      severity: 'error',
      message: 'Patient identification number is required.',
    });
  }

  if (!input.fullName.trim() && !input.pseudonym.trim()) {
    issues.push({
      field: 'fullName',
      severity: 'error',
      message: 'Enter the patient full name (or an approved pseudonymous identifier).',
    });
  }

  const age = calculateAgeDetails(input.dateOfBirth);
  if (!input.dateOfBirth) {
    issues.push({
      field: 'dateOfBirth',
      severity: 'error',
      message: 'Date of birth is required to evaluate age-related restrictions.',
    });
  } else if (!age.valid) {
    issues.push({
      field: 'dateOfBirth',
      severity: 'error',
      message: 'Date of birth must be a valid date on or before today.',
    });
  } else if (age.years > 120) {
    issues.push({
      field: 'dateOfBirth',
      severity: 'error',
      message: 'Age exceeds 120 years. Please verify the date of birth.',
    });
  }

  const weight = Number(input.weightKg);
  if (!input.weightKg.trim()) {
    issues.push({
      field: 'weightKg',
      severity: 'error',
      message: 'Current weight in kilograms is required for safety checks.',
    });
  } else if (Number.isNaN(weight) || weight <= 0) {
    issues.push({
      field: 'weightKg',
      severity: 'error',
      message: 'Weight must be a positive number in kilograms.',
    });
  } else if (weight < 0.3 || weight > 400) {
    issues.push({
      field: 'weightKg',
      severity: 'error',
      message: 'Weight is outside plausible clinical range (0.3–400 kg).',
    });
  } else if (age.valid) {
    // Gross age-vs-weight plausibility warnings (never silently ignored)
    if (age.totalMonths < 1 && (weight < 0.5 || weight > 7.5)) {
      issues.push({
        field: 'weightKg',
        severity: 'warning',
        message: 'Weight is unusual for a neonate under 1 month (typical 0.5–7.5 kg). Confirm before saving.',
      });
    } else if (age.totalMonths >= 1 && age.totalMonths < 12 && (weight < 2 || weight > 18)) {
      issues.push({
        field: 'weightKg',
        severity: 'warning',
        message: 'Weight is unusual for an infant aged 1–11 months (typical 2–18 kg). Confirm before saving.',
      });
    } else if (age.years >= 1 && age.years <= 5 && (weight < 5 || weight > 40)) {
      issues.push({
        field: 'weightKg',
        severity: 'warning',
        message: 'Weight is unusual for a child aged 1–5 years (typical 5–40 kg). Confirm before saving.',
      });
    } else if (age.years >= 6 && age.years <= 12 && (weight < 12 || weight > 90)) {
      issues.push({
        field: 'weightKg',
        severity: 'warning',
        message: 'Weight is unusual for a child aged 6–12 years (typical 12–90 kg). Confirm before saving.',
      });
    } else if (age.years >= 18 && (weight < 28 || weight > 250)) {
      issues.push({
        field: 'weightKg',
        severity: 'warning',
        message: 'Weight is outside typical adult bounds (28–250 kg). Confirm value is entered in kilograms.',
      });
    }
  }

  const isPregnantOrLactating =
    input.pregnancyLactationStatus === 'pregnant' ||
    input.pregnancyLactationStatus === 'breastfeeding' ||
    input.pregnancyLactationStatus === 'pregnant_and_breastfeeding';

  if (isPregnantOrLactating && input.sex === 'male') {
    issues.push({
      field: 'pregnancyLactationStatus',
      severity: 'error',
      message: 'Pregnancy or breastfeeding status conflicts with recorded sex. Please review.',
    });
  } else if (isPregnantOrLactating && age.valid && (age.years < 10 || age.years > 60)) {
    issues.push({
      field: 'pregnancyLactationStatus',
      severity: 'warning',
      message: 'Pregnancy or breastfeeding status is unusual for the recorded age. Confirm before saving.',
    });
  } else if (
    input.sex === 'female' &&
    age.valid &&
    age.years >= 12 &&
    age.years <= 55 &&
    input.pregnancyLactationStatus === 'not_applicable'
  ) {
    issues.push({
      field: 'pregnancyLactationStatus',
      severity: 'warning',
      message: 'Consider recording pregnancy/breastfeeding status explicitly rather than “Not applicable”.',
    });
  }

  if (!input.consentRecorded) {
    issues.push({
      field: 'consentRecorded',
      severity: 'warning',
      message: 'Patient privacy consent is not yet confirmed (required under NDPA 2023 before clinical processing).',
    });
  }

  return issues;
}

export function isSafeHttpUrl(raw: string): boolean {
  if (!raw.trim()) return true;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function validateConcentration(raw: string): boolean {
  if (!raw.trim()) return false;
  // Matches forms such as "125 mg / 5 mL", "250mg/5ml", "100,000 IU/mL", "200 mg + 28.5 mg / 5 mL"
  return /\d+(\.\d+)?\s*(mg|mcg|µg|g|iu|u|mmol|mEq|%)/i.test(raw.trim());
}
