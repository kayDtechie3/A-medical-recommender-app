import { useCallback, useMemo, useState } from 'react';
import { AppShell, NAV_LABELS } from './components/layout/AppShell.tsx';
import { ErrorBoundary, ToastContainer } from './components/ui/Primitives.tsx';
import { AssistantView } from './components/views/AssistantView.tsx';
import { AuthScreen } from './components/views/AuthScreen.tsx';
import { DashboardView } from './components/views/DashboardView.tsx';
import { FormularyView } from './components/views/FormularyView.tsx';
import { HistoryView } from './components/views/HistoryView.tsx';
import { PatientsView } from './components/views/PatientsView.tsx';
import { RecommenderView } from './components/views/RecommenderView.tsx';
import { ReportsView } from './components/views/ReportsView.tsx';
import { SafetyView } from './components/views/SafetyView.tsx';
import { SettingsView } from './components/views/SettingsView.tsx';
import {
  APPROVAL_STATUS_LABELS,
  ROLE_LABELS,
  SUSPENSION_TYPE_LABELS,
  type ApprovalStatus,
  type AssessmentStepTrace,
  type AssistantCitation,
  type AssistantMessage,
  type AuditLog,
  type ClinicalReference,
  type DiagnosisStatus,
  type FormularyVersionEntry,
  type NavSection,
  type Patient,
  type PatientAllergy,
  type PatientLabResult,
  type PatientMedicalHistory,
  type PatientMedication,
  type PharmaceuticalProduct,
  type ProfessionalCredential,
  type RecommendationAssessment,
  type RecommendationResult,
  type ReviewDecision,
  type SafetyAlert,
  type ToastItem,
  type User,
  type UserRole,
  type VerificationStatus,
} from './types/clinical.ts';
import { buildDeidentifiedSummary, buildPatientSnapshot, createId } from './utils/format.ts';

function createInitialAdminUser(): User {
  const now = new Date().toISOString();
  return {
    id: 'usr_owner',
    email: 'admin@institution.local',
    displayName: 'Clinical Workspace Owner',
    role: 'system_admin',
    institutionName: 'Primary Clinical Institution',
    verificationStatus: 'verified',
    isActive: true,
    createdAt: now,
    lastActiveAt: now,
  };
}

export default function App() {
  const [signedIn, setSignedIn] = useState(true);
  const [users, setUsers] = useState<User[]>(() => [createInitialAdminUser()]);
  const [currentUserId] = useState('usr_owner');
  const [credentials, setCredentials] = useState<ProfessionalCredential[]>([]);

  const [patients, setPatients] = useState<Patient[]>([]);
  const [history, setHistory] = useState<PatientMedicalHistory[]>([]);
  const [allergies, setAllergies] = useState<PatientAllergy[]>([]);
  const [medications, setMedications] = useState<PatientMedication[]>([]);
  const [labs, setLabs] = useState<PatientLabResult[]>([]);

  // Zero fictional medications or registration numbers preloaded in Milestone 2
  const [products, setProducts] = useState<PharmaceuticalProduct[]>([]);
  const [references, setReferences] = useState<ClinicalReference[]>([]);
  const [versionHistory, setVersionHistory] = useState<FormularyVersionEntry[]>([]);

  const [assessments, setAssessments] = useState<RecommendationAssessment[]>([]);
  const [alerts, setAlerts] = useState<SafetyAlert[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [formularyTabKey, setFormularyTabKey] = useState<{ tab: 'active' | 'queue' | 'references'; nonce: number }>({
    tab: 'active',
    nonce: 0,
  });
  const [preselectedPatientId, setPreselectedPatientId] = useState<string | null>(null);
  const [activeAssessmentId, setActiveAssessmentId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const currentUser = useMemo(
    () => users.find((u) => u.id === currentUserId) || users[0],
    [users, currentUserId],
  );

  const pushToast = useCallback((variant: ToastItem['variant'], message: string) => {
    const id = createId('toast');
    setToasts((prev) => [...prev, { id, variant, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const recordAudit = useCallback(
    (action: string, targetType: AuditLog['targetType'], targetId: string, summary: string, actor = currentUser) => {
      setAuditLogs((prev) => [
        {
          id: createId('aud'),
          actorUserId: actor.id,
          actorName: actor.displayName,
          actorRole: actor.role,
          action,
          targetType,
          targetId,
          summary,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
    },
    [currentUser],
  );

  const handleSwitchPreviewRole = (role: UserRole, verified: boolean) => {
    const status: VerificationStatus = verified ? 'verified' : 'pending';
    setUsers((prev) =>
      prev.map((u) =>
        u.id === currentUser.id ? { ...u, role, verificationStatus: status, lastActiveAt: new Date().toISOString() } : u,
      ),
    );
    pushToast('info', `Preview role set to ${ROLE_LABELS[role]} (${verified ? 'verified' : 'pending verification'}).`);
  };

  const handleEnterPreview = (role: UserRole, verified: boolean) => {
    handleSwitchPreviewRole(role, verified);
    setSignedIn(true);
    setActiveSection('dashboard');
  };

  const handleSavePatient = (
    input: Omit<Patient, 'id' | 'createdByUserId' | 'createdAt' | 'updatedAt' | 'isArchived'>,
    existingId?: string,
  ) => {
    const now = new Date().toISOString();
    if (existingId) {
      setPatients((prev) =>
        prev.map((p) => (p.id === existingId ? { ...p, ...input, updatedAt: now } : p)),
      );
      recordAudit('PATIENT_UPDATED', 'patient', existingId, `Updated demographics for patient ${input.patientCode}`);
      pushToast('success', 'Patient record updated.');
      return;
    }
    const created: Patient = {
      ...input,
      id: createId('pat'),
      isArchived: false,
      createdByUserId: currentUser.id,
      createdAt: now,
      updatedAt: now,
    };
    setPatients((prev) => [created, ...prev]);
    recordAudit('PATIENT_CREATED', 'patient', created.id, `Registered patient ${created.patientCode}`);
    pushToast('success', `Patient ${created.patientCode} registered.`);
  };

  const handleArchivePatient = (patientId: string) => {
    const target = patients.find((p) => p.id === patientId);
    setPatients((prev) => prev.map((p) => (p.id === patientId ? { ...p, isArchived: true } : p)));
    if (target) {
      recordAudit('PATIENT_ARCHIVED', 'patient', patientId, `Archived patient ${target.patientCode}`);
      pushToast('info', `Patient ${target.patientCode} archived.`);
    }
  };

  const handleSaveProductDraft = (
    input: Omit<
      PharmaceuticalProduct,
      'id' | 'version' | 'createdByUserId' | 'approvedByUserId' | 'approvedAt' | 'approvalNote' | 'updatedAt'
    >,
    changeSummary: string,
    existingId?: string,
  ) => {
    const now = new Date().toISOString();
    if (existingId) {
      const existing = products.find((p) => p.id === existingId);
      const nextVersion = (existing?.version || 1) + 1;
      setProducts((prev) =>
        prev.map((p) =>
          p.id === existingId
            ? {
                ...input,
                id: existingId,
                version: nextVersion,
                approvalStatus: 'draft',
                createdByUserId: p.createdByUserId,
                approvedByUserId: null,
                approvedAt: null,
                approvalNote: '',
                updatedAt: now,
              }
            : p,
        ),
      );
      setVersionHistory((prev) => [
        {
          id: createId('ver'),
          entityType: 'product',
          entityId: existingId,
          entityLabel: input.genericName,
          version: nextVersion,
          changeSummary,
          approvalStatus: 'draft',
          actorUserId: currentUser.id,
          actorName: currentUser.displayName,
          createdAt: now,
        },
        ...prev,
      ]);
      recordAudit('PRODUCT_DRAFT_UPDATED', 'product', existingId, `Saved ${input.genericName} v${nextVersion} as draft`);
      pushToast('success', `${input.genericName} v${nextVersion} saved to draft queue.`);
      return;
    }

    const id = createId('prod');
    const created: PharmaceuticalProduct = {
      ...input,
      id,
      version: 1,
      formulations: input.formulations.map((f) => ({ ...f, productId: id })),
      indications: input.indications.map((i) => ({ ...i, productId: id })),
      contraindications: input.contraindications.map((c) => ({ ...c, productId: id })),
      interactions: input.interactions.map((i) => ({ ...i, productId: id })),
      adverseEffects: input.adverseEffects.map((a) => ({ ...a, productId: id })),
      createdByUserId: currentUser.id,
      approvedByUserId: null,
      approvedAt: null,
      approvalNote: '',
      updatedAt: now,
    };
    setProducts((prev) => [created, ...prev]);
    setVersionHistory((prev) => [
      {
        id: createId('ver'),
        entityType: 'product',
        entityId: id,
        entityLabel: created.genericName,
        version: 1,
        changeSummary,
        approvalStatus: 'draft',
        actorUserId: currentUser.id,
        actorName: currentUser.displayName,
        createdAt: now,
      },
      ...prev,
    ]);
    recordAudit('PRODUCT_DRAFT_CREATED', 'product', id, `Staged draft suspension ${created.genericName} (v1)`);
    pushToast('success', `${created.genericName} staged as draft.`);
  };

  const handleTransitionProduct = (productId: string, nextStatus: ApprovalStatus, note: string) => {
    const now = new Date().toISOString();
    const target = products.find((p) => p.id === productId);
    if (!target) return;

    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId
          ? {
              ...p,
              approvalStatus: nextStatus,
              approvedByUserId: nextStatus === 'active' ? currentUser.id : p.approvedByUserId,
              approvedAt: nextStatus === 'active' ? now : p.approvedAt,
              approvalNote: note,
              updatedAt: now,
            }
          : p,
      ),
    );
    setVersionHistory((prev) => [
      {
        id: createId('ver'),
        entityType: 'product',
        entityId: productId,
        entityLabel: target.genericName,
        version: target.version,
        changeSummary: `${APPROVAL_STATUS_LABELS[nextStatus]}: ${note}`,
        approvalStatus: nextStatus,
        actorUserId: currentUser.id,
        actorName: currentUser.displayName,
        createdAt: now,
      },
      ...prev,
    ]);
    recordAudit(
      'PRODUCT_STATUS_CHANGED',
      'product',
      productId,
      `${target.genericName} v${target.version} moved to ${APPROVAL_STATUS_LABELS[nextStatus]}`,
    );
    pushToast('success', `${target.genericName} marked as ${APPROVAL_STATUS_LABELS[nextStatus]}.`);
  };

  const handleAddReference = (
    input: Omit<ClinicalReference, 'id' | 'version' | 'createdByUserId' | 'updatedAt' | 'approvalStatus'>,
  ) => {
    const now = new Date().toISOString();
    const created: ClinicalReference = {
      ...input,
      id: createId('ref'),
      version: 1,
      approvalStatus: 'draft',
      createdByUserId: currentUser.id,
      updatedAt: now,
    };
    setReferences((prev) => [created, ...prev]);
    setVersionHistory((prev) => [
      {
        id: createId('ver'),
        entityType: 'reference',
        entityId: created.id,
        entityLabel: created.title,
        version: 1,
        changeSummary: 'Reference added (draft)',
        approvalStatus: 'draft',
        actorUserId: currentUser.id,
        actorName: currentUser.displayName,
        createdAt: now,
      },
      ...prev,
    ]);
    recordAudit('REFERENCE_CREATED', 'reference', created.id, `Added reference ${created.title}`);
    pushToast('success', 'Clinical reference saved.');
  };

  const handleApproveReference = (refId: string) => {
    const target = references.find((r) => r.id === refId);
    if (!target) return;
    const now = new Date().toISOString();
    setReferences((prev) =>
      prev.map((r) => (r.id === refId ? { ...r, approvalStatus: 'active', updatedAt: now } : r)),
    );
    recordAudit('REFERENCE_VERIFIED', 'reference', refId, `Verified clinical reference ${target.title}`);
    pushToast('success', 'Clinical reference verified.');
  };

  const handleRunAssessment = (input: {
    patientId: string;
    clinicalIndication: string;
    diagnosisStatus: DiagnosisStatus;
    diagnosisText: string;
    emergencyRedFlags: string[];
    additionalClinicalNotes: string;
  }) => {
    const patient = patients.find((p) => p.id === input.patientId);
    if (!patient) return;

    const pAllergies = allergies.filter((a) => a.patientId === patient.id);
    const pMeds = medications.filter((m) => m.patientId === patient.id);
    const pHistory = history.filter((h) => h.patientId === patient.id);
    const pLabs = labs.filter((l) => l.patientId === patient.id);
    const snapshot = buildPatientSnapshot(patient, pAllergies, pMeds, pHistory, pLabs);

    const now = new Date().toISOString();
    const assessmentId = createId('asm');
    const newAlerts: SafetyAlert[] = [];
    const missing: string[] = [];

    if (!patient.consentRecorded) {
      missing.push('Patient privacy consent (NDPA 2023) is not yet marked as recorded.');
    }
    if (pAllergies.length === 0) {
      missing.push('No allergies recorded; confirm “No known drug allergies” directly with the patient or caregiver.');
    }
    if (input.diagnosisStatus !== 'symptoms_only' && !input.diagnosisText) {
      missing.push('Diagnosis label was not typed; enter a specific structured diagnosis where available.');
    }

    const hasEmergency = input.emergencyRedFlags.length > 0;
    if (hasEmergency) {
      newAlerts.push({
        id: createId('alt'),
        assessmentId,
        resultId: null,
        patientId: patient.id,
        category: 'emergency_escalation',
        priority: 'critical',
        title: 'Emergency red-flag warning signs present',
        explanation: `Selected warning signs: ${input.emergencyRedFlags.join('; ')}. Standard suspension selection is halted. Escalate immediately to urgent or emergency clinical care.`,
        referenceIds: [],
        acknowledged: false,
        acknowledgedByUserId: null,
        acknowledgedByName: null,
        acknowledgedAt: null,
        acknowledgementNote: '',
        createdAt: now,
      });
    }

    const diagnosisEstablished = input.diagnosisStatus !== 'symptoms_only';
    const activeCatalog = products.filter((p) => p.approvalStatus === 'active');
    const draftCount = products.filter(
      (p) => p.approvalStatus === 'draft' || p.approvalStatus === 'pending_review',
    ).length;

    const term = input.clinicalIndication.toLowerCase();
    const matchedProducts =
      !hasEmergency && diagnosisEstablished
        ? activeCatalog.filter(
            (p) =>
              p.indications.some((i) => i.indicationName.toLowerCase().includes(term)) ||
              term.split(/\s+/).some(
                (word) =>
                  word.length > 3 &&
                  (p.indications.some((i) => i.indicationName.toLowerCase().includes(word)) ||
                    p.therapeuticClass.toLowerCase().includes(word)),
              ),
          )
        : [];

    // Milestone 2: Never falsely mark candidates "suitable" prior to Milestone 4's deterministic safety checks
    const results: RecommendationResult[] = matchedProducts.map((p) => ({
      id: createId('res'),
      assessmentId,
      productId: p.id,
      formulationId: p.formulations[0]?.id || null,
      productVersion: p.version,
      suitability: 'requires_review',
      rankOrder: null,
      inclusionRationale: `Matched active verified record (${p.genericName} v${p.version}) against recorded indication “${input.clinicalIndication}”.`,
      exclusionReasons: [],
      reviewFactors: ['Pending Milestone 4 deterministic safety matrix (Steps 5–11).'],
      evidenceConfidence: 'not_evaluated',
      limitations:
        'Full deterministic allergy, interaction, contraindication, age/weight, and organ-function screening activates in Milestone 4. Verify directly against official product information before any clinical decision.',
    }));

    let overallOutcome: RecommendationAssessment['overallOutcome'] = 'requires_review';
    if (hasEmergency) {
      overallOutcome = 'unsuitable';
    } else if (!diagnosisEstablished || matchedProducts.length === 0) {
      overallOutcome = 'insufficient_evidence';
    }

    const stepTrace: AssessmentStepTrace[] = [
      {
        stepNumber: 1,
        title: 'Validate patient information',
        status: missing.length > 0 ? 'flagged' : 'completed',
        detail: `Snapshot locked for ${snapshot.patientCode} (${snapshot.ageLabel}, ${snapshot.weightKg.toFixed(1)} kg). ${missing.length} completeness note(s).`,
      },
      {
        stepNumber: 2,
        title: 'Check clinical indication establishment',
        status: hasEmergency ? 'blocked' : diagnosisEstablished ? 'completed' : 'blocked',
        detail: hasEmergency
          ? 'Halted due to emergency red-flag warning signs.'
          : diagnosisEstablished
            ? `Indication “${input.clinicalIndication}” recorded as ${input.diagnosisStatus.replace('_', ' ')} diagnosis.`
            : 'Symptoms-only input does not meet threshold for recommending medications.',
      },
      {
        stepNumber: 3,
        title: 'Identify relevant pharmaceutical categories',
        status: hasEmergency || !diagnosisEstablished ? 'blocked' : 'completed',
        detail:
          hasEmergency || !diagnosisEstablished
            ? 'Skipped because earlier clinical gate halted evaluation.'
            : `Scanned ${activeCatalog.length} active verified product(s) (${draftCount} unapproved draft(s) excluded).`,
      },
      {
        stepNumber: 4,
        title: 'Retrieve approved suspension products',
        status:
          hasEmergency || !diagnosisEstablished
            ? 'blocked'
            : matchedProducts.length > 0
              ? 'completed'
              : 'flagged',
        detail:
          hasEmergency || !diagnosisEstablished
            ? 'No products retrieved.'
            : matchedProducts.length > 0
              ? `Retrieved ${matchedProducts.length} active verified candidate(s).`
              : 'No active verified products matched this indication.',
      },
      { stepNumber: 5, title: 'Evaluate active ingredients & formulation suitability', status: 'pending_engine', detail: 'Scheduled for deterministic engine in Milestone 4.' },
      { stepNumber: 6, title: 'Evaluate patient-specific safety considerations', status: 'pending_engine', detail: 'Renal, hepatic, pregnancy, and lactation rules activate in Milestone 4.' },
      { stepNumber: 7, title: 'Check known contraindications', status: 'pending_engine', detail: 'Activates in Milestone 4.' },
      { stepNumber: 8, title: 'Screen for drug-drug interactions & duplicates', status: 'pending_engine', detail: 'Activates in Milestone 4.' },
      { stepNumber: 9, title: 'Check age-related & weight-related restrictions', status: 'pending_engine', detail: 'Activates in Milestone 4.' },
      { stepNumber: 10, title: 'Identify missing information & safety alerts', status: newAlerts.length > 0 || missing.length > 0 ? 'flagged' : 'completed', detail: `${newAlerts.length} alert(s), ${missing.length} missing-info item(s) recorded.` },
      { stepNumber: 11, title: 'Rank clinically suitable options', status: 'pending_engine', detail: 'Transparent evidence-based ranking activates in Milestone 4.' },
      { stepNumber: 12, title: 'Generate recommendation report', status: 'completed', detail: `Report ${assessmentId} saved with pinned snapshot and product versions.` },
      { stepNumber: 13, title: 'Present to authorized professional for review', status: 'completed', detail: 'Ready for clinician inspection and acknowledgement of any alerts.' },
      { stepNumber: 14, title: 'Record professional decision & justification', status: 'flagged', detail: 'Awaiting verified clinician review submission.' },
    ];

    const created: RecommendationAssessment = {
      id: assessmentId,
      patientId: patient.id,
      requestedByUserId: currentUser.id,
      requestedByName: currentUser.displayName,
      clinicalIndication: input.clinicalIndication,
      diagnosisStatus: input.diagnosisStatus,
      diagnosisText: input.diagnosisText,
      emergencyRedFlags: input.emergencyRedFlags,
      additionalClinicalNotes: input.additionalClinicalNotes,
      patientSnapshot: snapshot,
      overallOutcome,
      reviewStatus: 'pending_review',
      missingInformation: missing,
      stepTrace,
      results,
      review: null,
      createdAt: now,
    };

    setAssessments((prev) => [created, ...prev]);
    if (newAlerts.length > 0) {
      setAlerts((prev) => [...newAlerts, ...prev]);
    }
    setActiveAssessmentId(assessmentId);
    recordAudit(
      'ASSESSMENT_CREATED',
      'assessment',
      assessmentId,
      `Ran assessment for ${patient.patientCode} (${input.clinicalIndication}) — ${overallOutcome}`,
    );
    pushToast(
      hasEmergency ? 'critical' : 'info',
      hasEmergency
        ? 'Emergency escalation alert triggered. Review immediately.'
        : 'Assessment saved and ready for professional review.',
    );
  };

  const handleAcknowledgeAlert = (alertId: string, note: string) => {
    const now = new Date().toISOString();
    setAlerts((prev) =>
      prev.map((a) =>
        a.id === alertId
          ? {
              ...a,
              acknowledged: true,
              acknowledgedByUserId: currentUser.id,
              acknowledgedByName: currentUser.displayName,
              acknowledgedAt: now,
              acknowledgementNote: note,
            }
          : a,
      ),
    );
    recordAudit('ALERT_ACKNOWLEDGED', 'alert', alertId, `Acknowledged safety alert with written rationale`);
    pushToast('success', 'Safety alert acknowledgement recorded.');
  };

  const handleSubmitReview = (input: {
    assessmentId: string;
    selectedResultId: string | null;
    decision: Exclude<ReviewDecision, 'pending_review'>;
    justification: string;
  }) => {
    const now = new Date().toISOString();
    setAssessments((prev) =>
      prev.map((a) => {
        if (a.id !== input.assessmentId) return a;
        return {
          ...a,
          reviewStatus: input.decision,
          review: {
            id: createId('rev'),
            assessmentId: a.id,
            selectedResultId: input.selectedResultId,
            reviewerUserId: currentUser.id,
            reviewerName: currentUser.displayName,
            reviewerRole: currentUser.role,
            decision: input.decision,
            justification: input.justification,
            criticalAlertsConfirmed: true,
            reviewedAt: now,
          },
          stepTrace: a.stepTrace.map((s) =>
            s.stepNumber === 14
              ? {
                  ...s,
                  status: 'completed',
                  detail: `Recorded ${input.decision.replace(/_/g, ' ')} by ${currentUser.displayName}.`,
                }
              : s,
          ),
        };
      }),
    );
    recordAudit(
      'REVIEW_RECORDED',
      'review',
      input.assessmentId,
      `Recorded clinical decision (${input.decision}) for assessment ${input.assessmentId}`,
    );
    pushToast('success', 'Professional review decision recorded.');
  };

  const handleSendAssistantMessage = (prompt: string, deidentifiedPatientId: string | null) => {
    const now = new Date().toISOString();
    let contextLabel: string | undefined;
    if (deidentifiedPatientId) {
      const p = patients.find((pat) => pat.id === deidentifiedPatientId);
      if (p) {
        contextLabel = buildDeidentifiedSummary(
          p,
          allergies.filter((a) => a.patientId === p.id),
          medications.filter((m) => m.patientId === p.id),
          history.filter((h) => h.patientId === p.id),
        ).label;
      }
    }

    const userMsg: AssistantMessage = {
      id: createId('msg'),
      role: 'user',
      content: prompt,
      citations: [],
      deidentifiedContextLabel: contextLabel,
      createdAt: now,
    };

    // Transparent local lookup across ACTIVE verified records only (no fabricated AI claims)
    const tokens = prompt
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length > 3);
    const activeProducts = products.filter((p) => p.approvalStatus === 'active');
    const matched = activeProducts.filter((p) => {
      const hay = [
        p.genericName,
        p.brandName,
        p.therapeuticClass,
        ...p.activeIngredients,
        ...p.indications.map((i) => i.indicationName),
        ...p.contraindications.map((c) => c.conditionOrState),
        ...p.interactions.map((i) => i.interactingSubstance),
      ]
        .join(' ')
        .toLowerCase();
      return tokens.some((t) => hay.includes(t));
    });

    const citations: AssistantCitation[] = matched.slice(0, 5).map((p) => ({
      type: 'product',
      id: p.id,
      label: `${p.genericName}${p.brandName ? ` (${p.brandName})` : ''} · v${p.version}`,
      detail: `${p.activeIngredients.join(', ')} — ${p.formulations[0] ? `${SUSPENSION_TYPE_LABELS[p.formulations[0].suspensionType]} ${p.formulations[0].concentrationDisplay}` : p.therapeuticClass}`,
    }));

    const replyContent =
      activeProducts.length === 0
        ? 'No active, verified suspension products are currently published in the database, and live Gemini retrieval-augmented generation connects in Milestone 5. To avoid inventing unverified clinical information, I cannot answer medication specifics until verified records are approved and the RAG backend is connected.'
        : matched.length > 0
          ? `Live Gemini RAG synthesis connects in Milestone 5. Based on an exact keyword check of the active verified formulary, ${matched.length} approved ${matched.length === 1 ? 'record matches' : 'records match'} terms in your question (cited below). Please inspect the full monographs in Pharmaceutical Database rather than relying on a summary.`
          : `No active verified formulary records matched the key terms in your question (${activeProducts.length} active record(s) indexed). Live Gemini RAG semantic retrieval connects in Milestone 5.`;

    const assistantMsg: AssistantMessage = {
      id: createId('msg'),
      role: 'assistant',
      content: replyContent,
      citations,
      uncertaintyNote:
        'Interface preview only: no language model was called, no external clinical guidelines were queried, and no dosing or prescribing guidance is provided.',
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    recordAudit('ASSISTANT_QUERY', 'assistant', userMsg.id, 'Submitted query in AI Pharmaceutical Assistant');
  };

  if (!signedIn) {
    return (
      <ErrorBoundary>
        <AuthScreen onEnterPreview={handleEnterPreview} />
      </ErrorBoundary>
    );
  }

  const breadcrumbs =
    activeSection === 'recommender' && activeAssessmentId
      ? ['Suspension Recommender', 'Assessment Results']
      : [NAV_LABELS[activeSection]];

  return (
    <ErrorBoundary>
      <AppShell
        activeSection={activeSection}
        onNavigate={(section) => {
          setActiveSection(section);
          if (section !== 'recommender') setPreselectedPatientId(null);
        }}
        breadcrumbs={breadcrumbs}
        currentUser={currentUser}
        onSignOut={() => setSignedIn(false)}
      >
        {activeSection === 'dashboard' ? (
          <DashboardView
            currentUser={currentUser}
            users={users}
            credentials={credentials}
            patients={patients}
            products={products}
            assessments={assessments}
            alerts={alerts}
            auditLogs={auditLogs}
            versionHistory={versionHistory}
            onNavigate={setActiveSection}
            onOpenFormularyDrafts={() => {
              setFormularyTabKey((k) => ({ tab: 'queue', nonce: k.nonce + 1 }));
              setActiveSection('formulary');
            }}
            onInspectAssessment={(id) => {
              setActiveAssessmentId(id);
              setActiveSection('recommender');
            }}
          />
        ) : null}

        {activeSection === 'patients' ? (
          <PatientsView
            currentUser={currentUser}
            patients={patients}
            history={history}
            allergies={allergies}
            medications={medications}
            labs={labs}
            onSavePatient={handleSavePatient}
            onArchivePatient={handleArchivePatient}
            onAddHistory={(item) => {
              const created: PatientMedicalHistory = { ...item, id: createId('hist'), createdAt: new Date().toISOString() };
              setHistory((prev) => [created, ...prev]);
              recordAudit('PATIENT_HISTORY_ADDED', 'patient', item.patientId, `Added condition: ${item.conditionName}`);
              pushToast('success', 'Medical history added.');
            }}
            onDeleteHistory={(id) => {
              setHistory((prev) => prev.filter((h) => h.id !== id));
              pushToast('info', 'History item removed.');
            }}
            onAddAllergy={(item) => {
              const created: PatientAllergy = { ...item, id: createId('alg'), createdAt: new Date().toISOString() };
              setAllergies((prev) => [created, ...prev]);
              recordAudit('PATIENT_ALLERGY_ADDED', 'patient', item.patientId, `Added allergy: ${item.substance} (${item.severity})`);
              pushToast('success', 'Allergy recorded.');
            }}
            onDeleteAllergy={(id) => {
              setAllergies((prev) => prev.filter((a) => a.id !== id));
              pushToast('info', 'Allergy removed.');
            }}
            onAddMedication={(item) => {
              const created: PatientMedication = { ...item, id: createId('med'), createdAt: new Date().toISOString() };
              setMedications((prev) => [created, ...prev]);
              recordAudit('PATIENT_MED_ADDED', 'patient', item.patientId, `Added current medication: ${item.medicationName}`);
              pushToast('success', 'Medication recorded.');
            }}
            onToggleMedicationStatus={(id) => {
              setMedications((prev) =>
                prev.map((m) => (m.id === id ? { ...m, status: m.status === 'active' ? 'stopped' : 'active' } : m)),
              );
              pushToast('info', 'Medication status updated.');
            }}
            onAddLab={(item) => {
              const created: PatientLabResult = { ...item, id: createId('lab') };
              setLabs((prev) => [created, ...prev]);
              recordAudit('PATIENT_LAB_ADDED', 'patient', item.patientId, `Added lab result: ${item.testName}`);
              pushToast('success', 'Lab result recorded.');
            }}
            onDeleteLab={(id) => {
              setLabs((prev) => prev.filter((l) => l.id !== id));
              pushToast('info', 'Lab result removed.');
            }}
            onStartAssessment={(patientId) => {
              setPreselectedPatientId(patientId);
              setActiveAssessmentId(null);
              setActiveSection('recommender');
            }}
          />
        ) : null}

        {activeSection === 'formulary' ? (
          <FormularyView
            key={formularyTabKey.nonce}
            initialTab={formularyTabKey.tab}
            currentUser={currentUser}
            products={products}
            references={references}
            versionHistory={versionHistory}
            onSaveProductDraft={handleSaveProductDraft}
            onTransitionProduct={handleTransitionProduct}
            onAddReference={handleAddReference}
            onApproveReference={handleApproveReference}
          />
        ) : null}

        {activeSection === 'recommender' ? (
          <RecommenderView
            currentUser={currentUser}
            preselectedPatientId={preselectedPatientId}
            patients={patients}
            allergies={allergies}
            medications={medications}
            history={history}
            labs={labs}
            products={products}
            references={references}
            assessments={assessments}
            alerts={alerts}
            activeAssessmentId={activeAssessmentId}
            onSelectAssessment={setActiveAssessmentId}
            onRunAssessment={handleRunAssessment}
            onAcknowledgeAlert={handleAcknowledgeAlert}
            onSubmitReview={handleSubmitReview}
            onGoToPatients={() => setActiveSection('patients')}
            onGoToFormulary={() => {
              setFormularyTabKey((k) => ({ tab: 'queue', nonce: k.nonce + 1 }));
              setActiveSection('formulary');
            }}
          />
        ) : null}

        {activeSection === 'safety' ? (
          <SafetyView
            currentUser={currentUser}
            alerts={alerts}
            patients={patients}
            onAcknowledgeAlert={handleAcknowledgeAlert}
            onInspectAssessment={(id) => {
              setActiveAssessmentId(id);
              setActiveSection('recommender');
            }}
          />
        ) : null}

        {activeSection === 'assistant' ? (
          <AssistantView
            messages={messages}
            patients={patients}
            allergies={allergies}
            medications={medications}
            history={history}
            products={products}
            onSendMessage={handleSendAssistantMessage}
            onClearThread={() => {
              setMessages([]);
              pushToast('info', 'Conversation cleared.');
            }}
          />
        ) : null}

        {activeSection === 'history' ? (
          <HistoryView
            assessments={assessments}
            products={products}
            alerts={alerts}
            onOpenInRecommender={(id) => {
              setActiveAssessmentId(id);
              setActiveSection('recommender');
            }}
          />
        ) : null}

        {activeSection === 'reports' ? (
          <ReportsView
            assessments={assessments}
            products={products}
            alerts={alerts}
            onLogExport={(label) => {
              recordAudit('REPORT_EXPORTED', 'report', currentUser.id, label);
              pushToast('info', label);
            }}
          />
        ) : null}

        {activeSection === 'settings' ? (
          <SettingsView
            currentUser={currentUser}
            users={users}
            credentials={credentials}
            auditLogs={auditLogs}
            versionHistory={versionHistory}
            onSwitchPreviewRole={handleSwitchPreviewRole}
            onUpdateProfile={(displayName, institutionName) => {
              setUsers((prev) =>
                prev.map((u) => (u.id === currentUser.id ? { ...u, displayName, institutionName } : u)),
              );
              recordAudit('PROFILE_UPDATED', 'user', currentUser.id, 'Updated user profile');
              pushToast('success', 'Profile saved.');
            }}
            onSubmitCredential={(input) => {
              const created: ProfessionalCredential = {
                ...input,
                id: createId('cred'),
                userId: currentUser.id,
                status: 'pending',
                reviewNotes: '',
                reviewedByUserId: null,
                reviewedAt: null,
                submittedAt: new Date().toISOString(),
              };
              setCredentials((prev) => [created, ...prev]);
              recordAudit('CREDENTIAL_SUBMITTED', 'credential', created.id, `Submitted license (${input.issuingBody})`);
              pushToast('success', 'Credential submitted for verification.');
            }}
            onChangeUserRole={(userId, role) => {
              setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role } : u)));
              recordAudit('USER_ROLE_CHANGED', 'user', userId, `Assigned role ${ROLE_LABELS[role]}`);
              pushToast('success', 'User role updated.');
            }}
            onToggleUserActive={(userId) => {
              const target = users.find((u) => u.id === userId);
              if (!target) return;
              const nextActive = !target.isActive;
              setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, isActive: nextActive } : u)));
              recordAudit(
                nextActive ? 'USER_REACTIVATED' : 'USER_DEACTIVATED',
                'user',
                userId,
                `${nextActive ? 'Reactivated' : 'Deactivated'} ${target.displayName || target.email}`,
              );
              pushToast('info', nextActive ? 'Account reactivated.' : 'Account deactivated.');
            }}
            onReviewCredential={(credId, status, note) => {
              const target = credentials.find((c) => c.id === credId);
              if (!target) return;
              const now = new Date().toISOString();
              setCredentials((prev) =>
                prev.map((c) =>
                  c.id === credId
                    ? { ...c, status, reviewNotes: note, reviewedByUserId: currentUser.id, reviewedAt: now }
                    : c,
                ),
              );
              setUsers((prev) =>
                prev.map((u) => (u.id === target.userId ? { ...u, verificationStatus: status } : u)),
              );
              recordAudit('CREDENTIAL_REVIEWED', 'credential', credId, `Marked credential ${status}`);
              pushToast('success', `Credential ${status}.`);
            }}
          />
        ) : null}
      </AppShell>

      <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))} />
    </ErrorBoundary>
  );
}
