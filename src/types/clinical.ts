export type NavSection =
  | 'dashboard'
  | 'patients'
  | 'formulary'
  | 'recommender'
  | 'safety'
  | 'assistant'
  | 'history'
  | 'reports'
  | 'settings';

export type UserRole =
  | 'system_admin'
  | 'institution_admin'
  | 'medical_doctor'
  | 'clinical_pharmacist'
  | 'registered_pharmacist';

export type VerificationStatus = 'pending' | 'verified' | 'rejected';

export type ApprovalStatus = 'draft' | 'pending_review' | 'active' | 'archived';

export type AvailabilityStatus = 'available' | 'limited' | 'unavailable' | 'unknown';

export type SuspensionType =
  | 'oral'
  | 'pediatric'
  | 'antibiotic'
  | 'antifungal'
  | 'antiparasitic'
  | 'analgesic_antipyretic'
  | 'other';

export type PatientSex = 'female' | 'male' | 'intersex' | 'not_specified';

export type PregnancyLactationStatus =
  | 'not_applicable'
  | 'not_pregnant_or_breastfeeding'
  | 'pregnant'
  | 'breastfeeding'
  | 'pregnant_and_breastfeeding'
  | 'unknown';

export type DiagnosisStatus = 'confirmed' | 'working' | 'symptoms_only';

export type SuitabilityCategory =
  | 'suitable'
  | 'requires_review'
  | 'unsuitable'
  | 'insufficient_evidence'
  | 'insufficient_info';

export type AlertPriority = 'critical' | 'high' | 'moderate' | 'info';

export type AlertCategory =
  | 'allergy'
  | 'duplicate_api'
  | 'drug_interaction'
  | 'contraindication'
  | 'age_restriction'
  | 'weight_precaution'
  | 'renal_hepatic'
  | 'pregnancy_lactation'
  | 'excipient'
  | 'formulation_incompatibility'
  | 'administration_risk'
  | 'emergency_escalation'
  | 'missing_information';

export type ReviewDecision =
  | 'pending_review'
  | 'approved'
  | 'approved_with_caution'
  | 'rejected'
  | 'deferred';

// 1. Users
export interface User {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  institutionName: string;
  verificationStatus: VerificationStatus;
  isActive: boolean;
  createdAt: string;
  lastActiveAt: string;
}

// 2. ProfessionalCredentials
export interface ProfessionalCredential {
  id: string;
  userId: string;
  licenseNumber: string;
  issuingBody: string;
  specialty: string;
  expiryDate: string;
  status: VerificationStatus;
  reviewNotes: string;
  reviewedByUserId: string | null;
  reviewedAt: string | null;
  submittedAt: string;
}

// 3. Patients
export interface Patient {
  id: string;
  patientCode: string;
  fullName: string;
  pseudonym: string;
  dateOfBirth: string;
  sex: PatientSex;
  weightKg: number;
  pregnancyLactationStatus: PregnancyLactationStatus;
  consentRecorded: boolean;
  consentRecordedAt: string | null;
  clinicalNotes: string;
  isArchived: boolean;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
}

// 4. PatientMedicalHistory
export interface PatientMedicalHistory {
  id: string;
  patientId: string;
  conditionName: string;
  status: 'active' | 'chronic' | 'resolved';
  organSystemFlag: 'none' | 'renal' | 'hepatic' | 'cardiac' | 'respiratory' | 'other';
  onsetDate: string;
  notes: string;
  createdAt: string;
}

// 5. PatientAllergies
export interface PatientAllergy {
  id: string;
  patientId: string;
  substance: string;
  substanceType: 'active_ingredient' | 'drug_class' | 'excipient' | 'other';
  reaction: string;
  severity: 'mild' | 'moderate' | 'severe' | 'anaphylaxis';
  notes: string;
  createdAt: string;
}

// 6. PatientMedications
export interface PatientMedication {
  id: string;
  patientId: string;
  medicationName: string;
  activeIngredient: string;
  status: 'active' | 'stopped';
  startDate: string;
  notes: string;
  createdAt: string;
}

// Supporting: PatientLabResults
export interface PatientLabResult {
  id: string;
  patientId: string;
  testName: string;
  value: string;
  unit: string;
  referenceRange: string;
  isAbnormal: boolean;
  measuredAt: string;
  notes: string;
}

// 8. ActiveIngredients
export interface ActiveIngredient {
  id: string;
  name: string;
  pharmacologicalClass: string;
  crossSensitivityGroup: string;
  description: string;
}

// 9. SuspensionFormulations
export interface SuspensionFormulation {
  id: string;
  productId: string;
  suspensionType: SuspensionType;
  concentrationDisplay: string;
  strength: string;
  routeOfAdministration: string;
  excipients: string[];
  minAgeMonths: number | null;
  maxAgeMonths: number | null;
  minWeightKg: number | null;
  maxWeightKg: number | null;
  storageConditions: string;
  reconstitutionInstructions: string;
  beyondUseAfterReconstitution: string;
  administrationRisks: string;
}

// 10. ApprovedIndications
export interface ApprovedIndication {
  id: string;
  productId: string;
  indicationName: string;
  categoryCode: string;
  requiresConfirmedDiagnosis: boolean;
  populationNotes: string;
  lineOfTherapyNote: string;
  referenceId: string | null;
}

// 11. Contraindications
export interface Contraindication {
  id: string;
  productId: string;
  conditionOrState: string;
  severity: 'absolute' | 'relative';
  rationale: string;
  referenceId: string | null;
}

// 12. DrugInteractions
export interface DrugInteraction {
  id: string;
  productId: string;
  interactingSubstance: string;
  severity: 'contraindicated' | 'major' | 'moderate' | 'minor';
  clinicalEffect: string;
  managementGuidance: string;
  referenceId: string | null;
}

// 13. AdverseEffects
export interface AdverseEffect {
  id: string;
  productId: string;
  effect: string;
  frequency: 'common' | 'uncommon' | 'rare' | 'serious';
  monitoringNote: string;
  referenceId: string | null;
}

// 14. ClinicalReferences
export interface ClinicalReference {
  id: string;
  title: string;
  publisher: string;
  publicationDate: string;
  url: string;
  summary: string;
  approvalStatus: ApprovalStatus;
  version: number;
  createdByUserId: string;
  updatedAt: string;
}

// 7. PharmaceuticalProducts (aggregate view with linked sub-entities)
export interface PharmaceuticalProduct {
  id: string;
  genericName: string;
  brandName: string;
  activeIngredients: string[];
  therapeuticClass: string;
  manufacturer: string;
  regulatoryApprovalStatus: string;
  registrationNumber: string; // Empty when pending official verification
  availabilityStatus: AvailabilityStatus;
  approvalStatus: ApprovalStatus;
  version: number;
  isPrescriptionOnly: boolean;
  formulations: SuspensionFormulation[];
  indications: ApprovedIndication[];
  contraindications: Contraindication[];
  interactions: DrugInteraction[];
  adverseEffects: AdverseEffect[];
  referenceIds: string[];
  createdByUserId: string;
  approvedByUserId: string | null;
  approvedAt: string | null;
  approvalNote: string;
  updatedAt: string;
}

// Supporting: FormularyVersionHistory
export interface FormularyVersionEntry {
  id: string;
  entityType: 'product' | 'reference';
  entityId: string;
  entityLabel: string;
  version: number;
  changeSummary: string;
  approvalStatus: ApprovalStatus;
  actorUserId: string;
  actorName: string;
  createdAt: string;
}

export interface AssessmentStepTrace {
  stepNumber: number;
  title: string;
  status: 'completed' | 'flagged' | 'blocked' | 'pending_engine';
  detail: string;
}

export interface PatientSnapshot {
  patientCode: string;
  displayLabel: string;
  ageLabel: string;
  ageMonths: number;
  sex: PatientSex;
  weightKg: number;
  pregnancyLactationStatus: PregnancyLactationStatus;
  allergyCount: number;
  allergiesSummary: string[];
  activeMedicationsSummary: string[];
  activeConditionsSummary: string[];
  abnormalLabsSummary: string[];
}

// 17. SafetyAlerts
export interface SafetyAlert {
  id: string;
  assessmentId: string;
  resultId: string | null;
  patientId: string;
  category: AlertCategory;
  priority: AlertPriority;
  title: string;
  explanation: string;
  referenceIds: string[];
  acknowledged: boolean;
  acknowledgedByUserId: string | null;
  acknowledgedByName: string | null;
  acknowledgedAt: string | null;
  acknowledgementNote: string;
  createdAt: string;
}

// 16. RecommendationResults
export interface RecommendationResult {
  id: string;
  assessmentId: string;
  productId: string;
  formulationId: string | null;
  productVersion: number;
  suitability: SuitabilityCategory;
  rankOrder: number | null;
  inclusionRationale: string;
  exclusionReasons: string[];
  reviewFactors: string[];
  evidenceConfidence: 'high' | 'moderate' | 'limited' | 'not_evaluated';
  limitations: string;
}

// 18. ProfessionalReviews
export interface ProfessionalReview {
  id: string;
  assessmentId: string;
  selectedResultId: string | null;
  reviewerUserId: string;
  reviewerName: string;
  reviewerRole: UserRole;
  decision: Exclude<ReviewDecision, 'pending_review'>;
  justification: string;
  criticalAlertsConfirmed: boolean;
  reviewedAt: string;
}

// 15. RecommendationAssessments
export interface RecommendationAssessment {
  id: string;
  patientId: string;
  requestedByUserId: string;
  requestedByName: string;
  clinicalIndication: string;
  diagnosisStatus: DiagnosisStatus;
  diagnosisText: string;
  emergencyRedFlags: string[];
  additionalClinicalNotes: string;
  patientSnapshot: PatientSnapshot;
  overallOutcome: SuitabilityCategory;
  reviewStatus: ReviewDecision;
  missingInformation: string[];
  stepTrace: AssessmentStepTrace[];
  results: RecommendationResult[];
  review: ProfessionalReview | null;
  createdAt: string;
}

// 19. AuditLogs
export interface AuditLog {
  id: string;
  actorUserId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  targetType: 'user' | 'credential' | 'patient' | 'product' | 'reference' | 'assessment' | 'alert' | 'review' | 'assistant' | 'report';
  targetId: string;
  summary: string;
  createdAt: string;
}

export interface AssistantCitation {
  type: 'product' | 'reference';
  id: string;
  label: string;
  detail: string;
  url?: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations: AssistantCitation[];
  uncertaintyNote?: string;
  deidentifiedContextLabel?: string;
  createdAt: string;
}

export interface ToastItem {
  id: string;
  variant: 'success' | 'info' | 'caution' | 'critical';
  message: string;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  system_admin: 'System Administrator',
  institution_admin: 'Institution Administrator',
  medical_doctor: 'Medical Doctor',
  clinical_pharmacist: 'Clinical Pharmacist',
  registered_pharmacist: 'Registered Pharmacist',
};

export const SUSPENSION_TYPE_LABELS: Record<SuspensionType, string> = {
  oral: 'Oral suspension',
  pediatric: 'Pediatric suspension',
  antibiotic: 'Antibiotic suspension',
  antifungal: 'Antifungal suspension',
  antiparasitic: 'Antiparasitic suspension',
  analgesic_antipyretic: 'Analgesic / antipyretic',
  other: 'Other suspension',
};

export const SUITABILITY_LABELS: Record<SuitabilityCategory, string> = {
  suitable: 'Suitable option',
  requires_review: 'Requires additional review',
  unsuitable: 'Unsuitable option',
  insufficient_evidence: 'Insufficient evidence',
  insufficient_info: 'Insufficient patient info',
};

export const APPROVAL_STATUS_LABELS: Record<ApprovalStatus, string> = {
  draft: 'Draft',
  pending_review: 'Pending approval',
  active: 'Active (verified)',
  archived: 'Archived',
};

export const REVIEW_DECISION_LABELS: Record<ReviewDecision, string> = {
  pending_review: 'Pending review',
  approved: 'Approved',
  approved_with_caution: 'Approved with caution',
  rejected: 'Rejected',
  deferred: 'Deferred',
};

export const ALERT_CATEGORY_LABELS: Record<AlertCategory, string> = {
  allergy: 'Allergy',
  duplicate_api: 'Duplicate active ingredient',
  drug_interaction: 'Drug interaction',
  contraindication: 'Contraindication',
  age_restriction: 'Age restriction',
  weight_precaution: 'Weight precaution',
  renal_hepatic: 'Renal / hepatic',
  pregnancy_lactation: 'Pregnancy / breastfeeding',
  excipient: 'Excipient sensitivity',
  formulation_incompatibility: 'Formulation incompatibility',
  administration_risk: 'Administration risk',
  emergency_escalation: 'Emergency escalation',
  missing_information: 'Missing information',
};

export const EMERGENCY_RED_FLAGS = [
  'Airway compromise, facial/throat swelling, or suspected anaphylaxis',
  'Severe respiratory distress or inability to breathe comfortably',
  'Altered mental status, seizures, or unresponsiveness',
  'Signs of shock, severe dehydration, or hemodynamic instability',
  'Inability to tolerate oral liquids or persistent intractable vomiting',
] as const;

export function isAdminRole(role: UserRole): boolean {
  return role === 'system_admin' || role === 'institution_admin';
}

export function canManagePatients(user: User): boolean {
  return (
    user.isActive &&
    (user.role === 'medical_doctor' ||
      user.role === 'clinical_pharmacist' ||
      user.role === 'registered_pharmacist')
  );
}

export function canRunAssessments(user: User): boolean {
  return canManagePatients(user);
}

export function canApproveClinicalRecommendations(user: User): boolean {
  return (
    user.isActive &&
    user.verificationStatus === 'verified' &&
    (user.role === 'medical_doctor' ||
      user.role === 'clinical_pharmacist' ||
      user.role === 'registered_pharmacist')
  );
}

export function canFinalApprovePrescribing(user: User): boolean {
  return (
    user.isActive &&
    user.verificationStatus === 'verified' &&
    (user.role === 'medical_doctor' || user.role === 'clinical_pharmacist')
  );
}

export function canStageFormularyDrafts(user: User): boolean {
  return user.isActive && user.role !== 'institution_admin';
}

export function canApproveFormulary(user: User): boolean {
  return (
    user.isActive &&
    user.verificationStatus === 'verified' &&
    (user.role === 'system_admin' || user.role === 'clinical_pharmacist')
  );
}

export function canManageUsers(user: User): boolean {
  return (
    user.isActive &&
    (user.role === 'system_admin' || user.role === 'institution_admin')
  );
}
