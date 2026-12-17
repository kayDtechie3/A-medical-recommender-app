import React, { useMemo, useState } from 'react';
import { ExternalLink, Plus, Search } from 'lucide-react';
import {
  APPROVAL_STATUS_LABELS,
  SUSPENSION_TYPE_LABELS,
  canApproveFormulary,
  canStageFormularyDrafts,
  type ApprovalStatus,
  type AvailabilityStatus,
  type ClinicalReference,
  type FormularyVersionEntry,
  type PharmaceuticalProduct,
  type SuspensionType,
  type User,
} from '../../types/clinical.ts';
import { createId, formatAgeRange, formatDate, formatWeightRange } from '../../utils/format.ts';
import { isSafeHttpUrl, validateConcentration } from '../../utils/validation.ts';
import {
  Button,
  EmptyState,
  InlineNotice,
  Modal,
  SegmentedTabs,
  SelectInput,
  SlideOver,
  StatusText,
  TextAreaInput,
  TextInput,
} from '../ui/Primitives.tsx';

interface FormularyViewProps {
  currentUser: User;
  initialTab?: 'active' | 'queue' | 'references';
  products: PharmaceuticalProduct[];
  references: ClinicalReference[];
  versionHistory: FormularyVersionEntry[];
  onSaveProductDraft: (
    product: Omit<
      PharmaceuticalProduct,
      'id' | 'version' | 'createdByUserId' | 'approvedByUserId' | 'approvedAt' | 'approvalNote' | 'updatedAt'
    >,
    changeSummary: string,
    existingId?: string,
  ) => void;
  onTransitionProduct: (productId: string, nextStatus: ApprovalStatus, note: string) => void;
  onAddReference: (ref: Omit<ClinicalReference, 'id' | 'version' | 'createdByUserId' | 'updatedAt' | 'approvalStatus'>) => void;
  onApproveReference: (refId: string) => void;
}

const AVAILABILITY_LABELS: Record<AvailabilityStatus, string> = {
  available: 'Available',
  limited: 'Limited stock',
  unavailable: 'Unavailable',
  unknown: 'Unknown',
};

const EMPTY_PRODUCT_FORM = {
  genericName: '',
  brandName: '',
  activeIngredients: '',
  therapeuticClass: '',
  manufacturer: '',
  regulatoryApprovalStatus: 'Pending verification',
  registrationNumber: '',
  availabilityStatus: 'available' as AvailabilityStatus,
  isPrescriptionOnly: true,
  suspensionType: 'oral' as SuspensionType,
  concentrationDisplay: '',
  strength: '',
  routeOfAdministration: 'Oral',
  excipients: '',
  minAgeMonths: '',
  maxAgeMonths: '',
  minWeightKg: '',
  maxWeightKg: '',
  storageConditions: '',
  reconstitutionInstructions: '',
  beyondUseAfterReconstitution: '',
  administrationRisks: '',
  indicationsLine: '',
  contraindicationsLine: '',
  interactionsLine: '',
  adverseEffectsLine: '',
  referenceIds: [] as string[],
  changeSummary: 'Initial draft record staged for review',
};

export function FormularyView({
  currentUser,
  initialTab = 'active',
  products,
  references,
  versionHistory,
  onSaveProductDraft,
  onTransitionProduct,
  onAddReference,
  onApproveReference,
}: FormularyViewProps) {
  const canStage = canStageFormularyDrafts(currentUser);
  const canApprove = canApproveFormulary(currentUser);

  const [tab, setTab] = useState<'active' | 'queue' | 'references'>(initialTab);
  const [query, setQuery] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [typeFilter, setTypeFilter] = useState<'all' | SuspensionType>('all');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | AvailabilityStatus>('all');
  const [sortBy, setSortBy] = useState<'generic' | 'updated' | 'version'>('generic');

  const [inspectId, setInspectId] = useState<string | null>(null);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | undefined>(undefined);
  const [pForm, setPForm] = useState(EMPTY_PRODUCT_FORM);
  const [pError, setPError] = useState('');

  const [transitionModal, setTransitionModal] = useState<{
    product: PharmaceuticalProduct;
    nextStatus: ApprovalStatus;
  } | null>(null);
  const [transitionNote, setTransitionNote] = useState('');
  const [confirmMissingReg, setConfirmMissingReg] = useState(false);

  const [refModalOpen, setRefModalOpen] = useState(false);
  const [refForm, setRefForm] = useState({
    title: '',
    publisher: '',
    publicationDate: '',
    url: '',
    summary: '',
  });
  const [refError, setRefError] = useState('');

  const activeProducts = useMemo(() => products.filter((p) => p.approvalStatus === 'active'), [products]);
  const queueProducts = useMemo(
    () => products.filter((p) => p.approvalStatus !== 'active'),
    [products],
  );

  const baseList = tab === 'active' ? activeProducts : queueProducts;

  const classes = useMemo(
    () => Array.from(new Set(products.map((p) => p.therapeuticClass).filter(Boolean))).sort(),
    [products],
  );

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const terms = new Set<string>();
    products.forEach((p) => {
      [
        p.genericName,
        p.brandName,
        p.therapeuticClass,
        p.manufacturer,
        p.registrationNumber,
        ...p.activeIngredients,
        ...p.formulations.map((f) => f.concentrationDisplay),
      ].forEach((val) => {
        if (val && val.toLowerCase().includes(q)) terms.add(val);
      });
    });
    return Array.from(terms).slice(0, 6);
  }, [products, query]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = baseList.filter((p) => {
      if (typeFilter !== 'all' && !p.formulations.some((f) => f.suspensionType === typeFilter)) return false;
      if (classFilter !== 'all' && p.therapeuticClass !== classFilter) return false;
      if (availabilityFilter !== 'all' && p.availabilityStatus !== availabilityFilter) return false;
      if (!q) return true;
      return (
        p.genericName.toLowerCase().includes(q) ||
        p.brandName.toLowerCase().includes(q) ||
        p.therapeuticClass.toLowerCase().includes(q) ||
        p.manufacturer.toLowerCase().includes(q) ||
        p.registrationNumber.toLowerCase().includes(q) ||
        p.activeIngredients.some((api) => api.toLowerCase().includes(q)) ||
        p.formulations.some(
          (f) =>
            f.concentrationDisplay.toLowerCase().includes(q) ||
            SUSPENSION_TYPE_LABELS[f.suspensionType].toLowerCase().includes(q),
        )
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'updated') return b.updatedAt.localeCompare(a.updatedAt);
      if (sortBy === 'version') return b.version - a.version;
      return a.genericName.localeCompare(b.genericName);
    });
  }, [baseList, query, typeFilter, classFilter, availabilityFilter, sortBy]);

  const inspected = useMemo(() => products.find((p) => p.id === inspectId) || null, [products, inspectId]);

  const openNewDraft = () => {
    setEditingProductId(undefined);
    setPForm(EMPTY_PRODUCT_FORM);
    setPError('');
    setProductModalOpen(true);
  };

  const openEditDraft = (p: PharmaceuticalProduct) => {
    const f = p.formulations[0];
    setEditingProductId(p.id);
    setPForm({
      genericName: p.genericName,
      brandName: p.brandName,
      activeIngredients: p.activeIngredients.join(', '),
      therapeuticClass: p.therapeuticClass,
      manufacturer: p.manufacturer,
      regulatoryApprovalStatus: p.regulatoryApprovalStatus,
      registrationNumber: p.registrationNumber,
      availabilityStatus: p.availabilityStatus,
      isPrescriptionOnly: p.isPrescriptionOnly,
      suspensionType: f?.suspensionType || 'oral',
      concentrationDisplay: f?.concentrationDisplay || '',
      strength: f?.strength || '',
      routeOfAdministration: f?.routeOfAdministration || 'Oral',
      excipients: f?.excipients.join(', ') || '',
      minAgeMonths: f?.minAgeMonths !== null && f?.minAgeMonths !== undefined ? String(f.minAgeMonths) : '',
      maxAgeMonths: f?.maxAgeMonths !== null && f?.maxAgeMonths !== undefined ? String(f.maxAgeMonths) : '',
      minWeightKg: f?.minWeightKg !== null && f?.minWeightKg !== undefined ? String(f.minWeightKg) : '',
      maxWeightKg: f?.maxWeightKg !== null && f?.maxWeightKg !== undefined ? String(f.maxWeightKg) : '',
      storageConditions: f?.storageConditions || '',
      reconstitutionInstructions: f?.reconstitutionInstructions || '',
      beyondUseAfterReconstitution: f?.beyondUseAfterReconstitution || '',
      administrationRisks: f?.administrationRisks || '',
      indicationsLine: p.indications.map((i) => i.indicationName).join('; '),
      contraindicationsLine: p.contraindications.map((c) => c.conditionOrState).join('; '),
      interactionsLine: p.interactions.map((i) => i.interactingSubstance).join('; '),
      adverseEffectsLine: p.adverseEffects.map((a) => a.effect).join('; '),
      referenceIds: p.referenceIds,
      changeSummary: 'Updated draft formulation details',
    });
    setPError('');
    setProductModalOpen(true);
  };

  const handleSaveDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pForm.genericName.trim() || !pForm.activeIngredients.trim() || !pForm.therapeuticClass.trim()) {
      setPError('Generic name, active ingredient(s), and therapeutic class are required.');
      return;
    }
    if (!validateConcentration(pForm.concentrationDisplay)) {
      setPError('Enter a valid suspension concentration with units (e.g. 125 mg / 5 mL).');
      return;
    }
    const splitSemi = (raw: string) =>
      raw
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean);
    const splitComma = (raw: string) =>
      raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

    const existing = products.find((p) => p.id === editingProductId);
    const tempProductId = existing?.id || createId('prod_tmp');

    onSaveProductDraft(
      {
        genericName: pForm.genericName.trim(),
        brandName: pForm.brandName.trim(),
        activeIngredients: splitComma(pForm.activeIngredients),
        therapeuticClass: pForm.therapeuticClass.trim(),
        manufacturer: pForm.manufacturer.trim(),
        regulatoryApprovalStatus: pForm.regulatoryApprovalStatus.trim() || 'Pending verification',
        registrationNumber: pForm.registrationNumber.trim(),
        availabilityStatus: pForm.availabilityStatus,
        approvalStatus: 'draft',
        isPrescriptionOnly: pForm.isPrescriptionOnly,
        formulations: [
          {
            id: existing?.formulations[0]?.id || createId('form'),
            productId: tempProductId,
            suspensionType: pForm.suspensionType,
            concentrationDisplay: pForm.concentrationDisplay.trim(),
            strength: pForm.strength.trim() || pForm.concentrationDisplay.trim(),
            routeOfAdministration: pForm.routeOfAdministration.trim() || 'Oral',
            excipients: splitComma(pForm.excipients),
            minAgeMonths: pForm.minAgeMonths ? Number(pForm.minAgeMonths) : null,
            maxAgeMonths: pForm.maxAgeMonths ? Number(pForm.maxAgeMonths) : null,
            minWeightKg: pForm.minWeightKg ? Number(pForm.minWeightKg) : null,
            maxWeightKg: pForm.maxWeightKg ? Number(pForm.maxWeightKg) : null,
            storageConditions: pForm.storageConditions.trim(),
            reconstitutionInstructions: pForm.reconstitutionInstructions.trim(),
            beyondUseAfterReconstitution: pForm.beyondUseAfterReconstitution.trim(),
            administrationRisks: pForm.administrationRisks.trim(),
          },
        ],
        indications: splitSemi(pForm.indicationsLine).map((name) => ({
          id: createId('ind'),
          productId: tempProductId,
          indicationName: name,
          categoryCode: '',
          requiresConfirmedDiagnosis: pForm.isPrescriptionOnly,
          populationNotes: '',
          lineOfTherapyNote: '',
          referenceId: pForm.referenceIds[0] || null,
        })),
        contraindications: splitSemi(pForm.contraindicationsLine).map((cond) => ({
          id: createId('ci'),
          productId: tempProductId,
          conditionOrState: cond,
          severity: 'absolute',
          rationale: 'Verify against official product label.',
          referenceId: pForm.referenceIds[0] || null,
        })),
        interactions: splitSemi(pForm.interactionsLine).map((sub) => ({
          id: createId('ddi'),
          productId: tempProductId,
          interactingSubstance: sub,
          severity: 'major',
          clinicalEffect: 'Review interaction severity in official product information.',
          managementGuidance: 'Confirm with pharmacist or prescriber.',
          referenceId: pForm.referenceIds[0] || null,
        })),
        adverseEffects: splitSemi(pForm.adverseEffectsLine).map((eff) => ({
          id: createId('ae'),
          productId: tempProductId,
          effect: eff,
          frequency: 'common',
          monitoringNote: '',
          referenceId: pForm.referenceIds[0] || null,
        })),
        referenceIds: pForm.referenceIds,
      },
      pForm.changeSummary.trim() || 'Draft updated',
      editingProductId,
    );
    setProductModalOpen(false);
    setTab('queue');
  };

  const handleSaveReference = (e: React.FormEvent) => {
    e.preventDefault();
    if (!refForm.title.trim() || !refForm.publisher.trim()) {
      setRefError('Title and publisher are required.');
      return;
    }
    if (!isSafeHttpUrl(refForm.url)) {
      setRefError('Reference URL must start with https:// or http://.');
      return;
    }
    onAddReference({
      title: refForm.title.trim(),
      publisher: refForm.publisher.trim(),
      publicationDate: refForm.publicationDate,
      url: refForm.url.trim(),
      summary: refForm.summary.trim(),
    });
    setRefForm({ title: '', publisher: '', publicationDate: '', url: '', summary: '' });
    setRefError('');
    setRefModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Pharmaceutical Database</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Verified suspension formulations only · Drafts require administrator approval before clinical use
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canStage ? (
            <>
              <Button variant="secondary" onClick={() => setRefModalOpen(true)}>
                Add reference
              </Button>
              <Button variant="primary" onClick={openNewDraft}>
                <Plus className="h-4 w-4" />
                <span>Stage draft product</span>
              </Button>
            </>
          ) : null}
        </div>
      </div>

      <SegmentedTabs
        ariaLabel="Formulary sections"
        value={tab}
        onChange={setTab}
        items={[
          { value: 'active', label: 'Active catalog', count: activeProducts.length },
          { value: 'queue', label: 'Draft and approval queue', count: queueProducts.length },
          { value: 'references', label: 'Clinical references', count: references.length },
        ]}
      />

      {tab === 'references' ? (
        references.length === 0 ? (
          <EmptyState
            title="No clinical references stored yet"
            description="Add official product information, WHO Essential Medicines List entries, or regulatory guideline references to cite across products and safety alerts."
            action={
              canStage ? (
                <Button variant="primary" onClick={() => setRefModalOpen(true)}>
                  Add clinical reference
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto rounded-md border border-hairline bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-hairline bg-canvas text-xs font-medium text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Publisher</th>
                  <th className="px-4 py-3">Published</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {references.map((ref) => (
                  <tr key={ref.id} className="hover:bg-canvas/70">
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">{ref.title}</p>
                      {ref.summary ? <p className="mt-0.5 text-xs text-ink-muted">{ref.summary}</p> : null}
                    </td>
                    <td className="px-4 py-3 text-ink-secondary">{ref.publisher}</td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-muted tabular-nums whitespace-nowrap">
                      {formatDate(ref.publicationDate)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusText
                        tone={ref.approvalStatus === 'active' ? 'nominal' : 'caution'}
                        label={APPROVAL_STATUS_LABELS[ref.approvalStatus]}
                      />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-3">
                        {ref.url && isSafeHttpUrl(ref.url) ? (
                          <a
                            href={ref.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-clinical-700 hover:underline"
                          >
                            <span>Source</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : null}
                        {canApprove && ref.approvalStatus !== 'active' ? (
                          <Button size="sm" variant="secondary" onClick={() => onApproveReference(ref.id)}>
                            Verify
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <div className="space-y-4">
          <div className="grid gap-3 md:grid-cols-12">
            <div className="relative md:col-span-4">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
              <input
                type="search"
                value={query}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowSuggestions(true);
                }}
                placeholder="Generic, brand, API, class, concentration, manufacturer, or reg. no."
                aria-label="Search pharmaceutical products"
                className="w-full min-h-[38px] rounded-md border border-hairline-strong bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinical-700"
              />
              {showSuggestions && suggestions.length > 0 ? (
                <ul
                  role="listbox"
                  className="absolute left-0 right-0 z-20 mt-1 rounded-md border border-hairline bg-surface py-1 shadow-md"
                >
                  {suggestions.map((term) => (
                    <li key={term}>
                      <button
                        type="button"
                        onMouseDown={() => {
                          setQuery(term);
                          setShowSuggestions(false);
                        }}
                        className="w-full px-3 py-1.5 text-left text-sm text-ink-secondary hover:bg-rail hover:text-ink"
                      >
                        {term}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | SuspensionType)}
              aria-label="Filter by suspension type"
              className="min-h-[38px] rounded-md border border-hairline-strong bg-surface px-3 text-sm text-ink md:col-span-2"
            >
              <option value="all">All types</option>
              {(Object.keys(SUSPENSION_TYPE_LABELS) as SuspensionType[]).map((t) => (
                <option key={t} value={t}>
                  {SUSPENSION_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              aria-label="Filter by therapeutic class"
              className="min-h-[38px] rounded-md border border-hairline-strong bg-surface px-3 text-sm text-ink md:col-span-2"
            >
              <option value="all">All classes</option>
              {classes.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
            <select
              value={availabilityFilter}
              onChange={(e) => setAvailabilityFilter(e.target.value as 'all' | AvailabilityStatus)}
              aria-label="Filter by availability"
              className="min-h-[38px] rounded-md border border-hairline-strong bg-surface px-3 text-sm text-ink md:col-span-2"
            >
              <option value="all">All availability</option>
              {(Object.keys(AVAILABILITY_LABELS) as AvailabilityStatus[]).map((a) => (
                <option key={a} value={a}>
                  {AVAILABILITY_LABELS[a]}
                </option>
              ))}
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'generic' | 'updated' | 'version')}
              aria-label="Sort products"
              className="min-h-[38px] rounded-md border border-hairline-strong bg-surface px-3 text-sm text-ink md:col-span-2"
            >
              <option value="generic">Name (A–Z)</option>
              <option value="updated">Recently updated</option>
              <option value="version">Version</option>
            </select>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title={
                tab === 'active'
                  ? 'No active suspension records'
                  : 'No draft or pending records in queue'
              }
              description={
                tab === 'active'
                  ? 'Only verified, administrator-approved suspension products appear here and participate in clinical recommendations. Stage a draft product and verify it against official product information, or wait for the core draft seed in Milestone 3.'
                  : 'New or edited suspension records are staged here for verification before becoming active. Never enter fictional medications or registration numbers.'
              }
              action={
                canStage ? (
                  <Button variant="primary" onClick={openNewDraft}>
                    Stage draft product
                  </Button>
                ) : undefined
              }
              secondaryAction={
                query || typeFilter !== 'all' || classFilter !== 'all' || availabilityFilter !== 'all' ? (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setQuery('');
                      setTypeFilter('all');
                      setClassFilter('all');
                      setAvailabilityFilter('all');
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
                    <th className="px-4 py-3">Generic / brand</th>
                    <th className="px-4 py-3">Active ingredient(s)</th>
                    <th className="px-4 py-3">Suspension type</th>
                    <th className="px-4 py-3">Concentration</th>
                    <th className="px-4 py-3">Reg. number</th>
                    <th className="px-4 py-3">Availability</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {filtered.map((p) => {
                    const primary = p.formulations[0];
                    return (
                      <tr
                        key={p.id}
                        onClick={() => setInspectId(p.id)}
                        className="cursor-pointer transition-colors hover:bg-canvas"
                      >
                        <td className="px-4 py-3">
                          <p className="font-medium text-ink">{p.genericName}</p>
                          <p className="text-xs text-ink-muted">
                            {p.brandName || 'Generic / unbranded'} · {p.therapeuticClass}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-ink-secondary">{p.activeIngredients.join(', ')}</td>
                        <td className="px-4 py-3 text-ink-secondary whitespace-nowrap">
                          {primary ? SUSPENSION_TYPE_LABELS[primary.suspensionType] : '—'}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-ink whitespace-nowrap tabular-nums">
                          {primary?.concentrationDisplay || '—'}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-ink-muted whitespace-nowrap">
                          {p.registrationNumber || 'Pending verification'}
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-secondary whitespace-nowrap">
                          {AVAILABILITY_LABELS[p.availabilityStatus]}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <StatusText
                            tone={
                              p.approvalStatus === 'active'
                                ? 'nominal'
                                : p.approvalStatus === 'archived'
                                  ? 'neutral'
                                  : 'caution'
                            }
                            label={`${APPROVAL_STATUS_LABELS[p.approvalStatus]} · v${p.version}`}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Monograph Inspector SlideOver */}
      <SlideOver
        open={Boolean(inspected)}
        onClose={() => setInspectId(null)}
        title={inspected?.genericName || ''}
        subtitle={
          inspected
            ? `${inspected.brandName || 'Generic reference'} · ${inspected.therapeuticClass} · Version ${inspected.version}`
            : undefined
        }
        width="max-w-3xl"
        footer={
          inspected ? (
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {canStage ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      openEditDraft(inspected);
                    }}
                  >
                    Edit as draft
                  </Button>
                ) : null}
                {canApprove && inspected.approvalStatus !== 'archived' ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setTransitionModal({ product: inspected, nextStatus: 'archived' });
                      setTransitionNote('');
                      setConfirmMissingReg(false);
                    }}
                  >
                    Archive
                  </Button>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                {canStage && inspected.approvalStatus === 'draft' ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setTransitionModal({ product: inspected, nextStatus: 'pending_review' });
                      setTransitionNote('Submitted for verification');
                      setConfirmMissingReg(false);
                    }}
                  >
                    Submit for approval
                  </Button>
                ) : null}
                {canApprove && (inspected.approvalStatus === 'draft' || inspected.approvalStatus === 'pending_review') ? (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setTransitionModal({ product: inspected, nextStatus: 'active' });
                      setTransitionNote('');
                      setConfirmMissingReg(false);
                    }}
                  >
                    Verify and publish
                  </Button>
                ) : null}
              </div>
            </div>
          ) : undefined
        }
      >
        {inspected ? (
          <div className="space-y-6 text-sm">
            {inspected.approvalStatus !== 'active' ? (
              <InlineNotice variant="caution">
                Status: <strong>{APPROVAL_STATUS_LABELS[inspected.approvalStatus]}</strong>. This record is excluded from clinical recommendations until verified and published by an authorized reviewer.
              </InlineNotice>
            ) : null}

            <dl className="grid gap-4 sm:grid-cols-2">
              {[
                ['Active ingredient(s)', inspected.activeIngredients.join(', ')],
                ['Therapeutic class', inspected.therapeuticClass],
                ['Manufacturer', inspected.manufacturer || 'Not specified'],
                ['Regulatory status', inspected.regulatoryApprovalStatus],
                ['Registration number', inspected.registrationNumber || 'Pending official NAFDAC verification'],
                ['Availability', AVAILABILITY_LABELS[inspected.availabilityStatus]],
                ['Classification', inspected.isPrescriptionOnly ? 'Prescription-only' : 'Non-prescription / OTC'],
                ['Last updated', formatDate(inspected.updatedAt)],
              ].map(([label, val]) => (
                <div key={label} className="border-b border-hairline pb-2.5">
                  <dt className="text-xs text-ink-muted">{label}</dt>
                  <dd className="mt-1 font-medium text-ink">{val}</dd>
                </div>
              ))}
            </dl>

            {inspected.formulations.map((f) => (
              <div key={f.id} className="space-y-3 border-t border-hairline pt-4">
                <h3 className="text-sm font-semibold text-ink">
                  Suspension formulation · {SUSPENSION_TYPE_LABELS[f.suspensionType]}
                </h3>
                <dl className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-ink-muted">Concentration</dt>
                    <dd className="mt-0.5 font-mono text-xs text-ink">{f.concentrationDisplay}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">Strength / Route</dt>
                    <dd className="mt-0.5 text-ink">
                      {f.strength} · {f.routeOfAdministration}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">Approved age range</dt>
                    <dd className="mt-0.5 text-ink">{formatAgeRange(f.minAgeMonths, f.maxAgeMonths)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">Approved weight range</dt>
                    <dd className="mt-0.5 text-ink">{formatWeightRange(f.minWeightKg, f.maxWeightKg)}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-ink-muted">Excipients</dt>
                    <dd className="mt-0.5 text-ink">{f.excipients.length ? f.excipients.join(', ') : 'Not listed'}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-ink-muted">Storage conditions</dt>
                    <dd className="mt-0.5 text-ink-secondary">{f.storageConditions || 'Not specified'}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-ink-muted">Reconstitution instructions</dt>
                    <dd className="mt-0.5 text-ink-secondary">{f.reconstitutionInstructions || 'Not specified'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">Beyond-use after reconstitution</dt>
                    <dd className="mt-0.5 text-ink-secondary">{f.beyondUseAfterReconstitution || 'Not specified'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">Administration risks</dt>
                    <dd className="mt-0.5 text-ink-secondary">{f.administrationRisks || 'Not specified'}</dd>
                  </div>
                </dl>
              </div>
            ))}

            <div className="grid gap-4 border-t border-hairline pt-4 sm:grid-cols-2">
              <div>
                <h3 className="text-sm font-semibold text-ink">Approved indications</h3>
                {inspected.indications.length ? (
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-ink-secondary">
                    {inspected.indications.map((i) => (
                      <li key={i.id}>{i.indicationName}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-xs text-ink-muted">None recorded.</p>
                )}
              </div>
              <div>
                <h3 className="text-sm font-semibold text-ink">Contraindications</h3>
                {inspected.contraindications.length ? (
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-ink-secondary">
                    {inspected.contraindications.map((c) => (
                      <li key={c.id}>{c.conditionOrState}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-xs text-ink-muted">None recorded.</p>
                )}
              </div>
              <div>
                <h3 className="text-sm font-semibold text-ink">Drug interactions</h3>
                {inspected.interactions.length ? (
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-ink-secondary">
                    {inspected.interactions.map((i) => (
                      <li key={i.id}>
                        {i.interactingSubstance} ({i.severity})
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-xs text-ink-muted">None recorded.</p>
                )}
              </div>
              <div>
                <h3 className="text-sm font-semibold text-ink">Known adverse effects</h3>
                {inspected.adverseEffects.length ? (
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-ink-secondary">
                    {inspected.adverseEffects.map((a) => (
                      <li key={a.id}>{a.effect}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-xs text-ink-muted">None recorded.</p>
                )}
              </div>
            </div>

            <div className="border-t border-hairline pt-4">
              <h3 className="text-sm font-semibold text-ink">Official product references</h3>
              {inspected.referenceIds.length === 0 ? (
                <p className="mt-1 text-xs text-ink-muted">No linked references yet.</p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {inspected.referenceIds.map((id) => {
                    const ref = references.find((r) => r.id === id);
                    if (!ref) return null;
                    return (
                      <li key={id} className="text-xs text-ink-secondary">
                        <span className="font-medium text-ink">{ref.title}</span> · {ref.publisher}
                        {ref.url && isSafeHttpUrl(ref.url) ? (
                          <a
                            href={ref.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ml-2 inline-flex items-center gap-0.5 text-clinical-700 hover:underline"
                          >
                            <span>Open</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="border-t border-hairline pt-4">
              <h3 className="text-sm font-semibold text-ink">Version history</h3>
              <ul className="mt-2 divide-y divide-hairline">
                {versionHistory
                  .filter((v) => v.entityType === 'product' && v.entityId === inspected.id)
                  .map((v) => (
                    <li key={v.id} className="py-2 text-xs text-ink-secondary">
                      <span className="font-mono font-medium text-ink">v{v.version}</span> ·{' '}
                      {APPROVAL_STATUS_LABELS[v.approvalStatus]} · {v.changeSummary}
                      <span className="text-ink-subtle">
                        {' '}
                        · {v.actorName} ({formatDate(v.createdAt)})
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          </div>
        ) : null}
      </SlideOver>

      {/* Stage / Edit Draft Product Modal */}
      <Modal
        open={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        title={editingProductId ? 'Edit draft suspension record' : 'Stage draft suspension product'}
        subtitle="Saved as Draft. Only enter verified product data; leave registration number blank until confirmed against NAFDAC Greenbook."
        maxWidth="max-w-3xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setProductModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="product-draft-form">
              Save as draft
            </Button>
          </>
        }
      >
        <form id="product-draft-form" onSubmit={handleSaveDraft} className="space-y-4">
          {pError ? <InlineNotice variant="critical">{pError}</InlineNotice> : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput
              label="Generic medication name"
              required
              value={pForm.genericName}
              onChange={(e) => setPForm((f) => ({ ...f, genericName: e.target.value }))}
              placeholder="e.g. Amoxicillin"
            />
            <TextInput
              label="Verified brand name (optional)"
              value={pForm.brandName}
              onChange={(e) => setPForm((f) => ({ ...f, brandName: e.target.value }))}
              placeholder="Leave blank if generic"
            />
            <TextInput
              label="Active ingredient(s)"
              required
              hint="Comma-separated for combinations"
              value={pForm.activeIngredients}
              onChange={(e) => setPForm((f) => ({ ...f, activeIngredients: e.target.value }))}
              placeholder="e.g. Amoxicillin trihydrate"
            />
            <TextInput
              label="Therapeutic class"
              required
              value={pForm.therapeuticClass}
              onChange={(e) => setPForm((f) => ({ ...f, therapeuticClass: e.target.value }))}
              placeholder="e.g. Beta-lactam antibiotic"
            />
            <TextInput
              label="Manufacturer"
              value={pForm.manufacturer}
              onChange={(e) => setPForm((f) => ({ ...f, manufacturer: e.target.value }))}
            />
            <TextInput
              label="Product registration number"
              hint="Leave blank if pending official verification"
              value={pForm.registrationNumber}
              onChange={(e) => setPForm((f) => ({ ...f, registrationNumber: e.target.value }))}
              placeholder="Pending official verification"
            />
            <SelectInput
              label="Suspension type"
              value={pForm.suspensionType}
              onChange={(e) => setPForm((f) => ({ ...f, suspensionType: e.target.value as SuspensionType }))}
            >
              {(Object.keys(SUSPENSION_TYPE_LABELS) as SuspensionType[]).map((t) => (
                <option key={t} value={t}>
                  {SUSPENSION_TYPE_LABELS[t]}
                </option>
              ))}
            </SelectInput>
            <TextInput
              label="Concentration"
              required
              value={pForm.concentrationDisplay}
              onChange={(e) => setPForm((f) => ({ ...f, concentrationDisplay: e.target.value }))}
              placeholder="e.g. 125 mg / 5 mL"
            />
            <TextInput
              label="Strength"
              value={pForm.strength}
              onChange={(e) => setPForm((f) => ({ ...f, strength: e.target.value }))}
              placeholder="e.g. 125 mg"
            />
            <TextInput
              label="Route of administration"
              value={pForm.routeOfAdministration}
              onChange={(e) => setPForm((f) => ({ ...f, routeOfAdministration: e.target.value }))}
            />
            <TextInput
              label="Min age (months)"
              type="number"
              min="0"
              value={pForm.minAgeMonths}
              onChange={(e) => setPForm((f) => ({ ...f, minAgeMonths: e.target.value }))}
            />
            <TextInput
              label="Max age (months)"
              type="number"
              min="0"
              value={pForm.maxAgeMonths}
              onChange={(e) => setPForm((f) => ({ ...f, maxAgeMonths: e.target.value }))}
            />
            <TextInput
              label="Min weight (kg)"
              type="number"
              step="0.1"
              min="0"
              value={pForm.minWeightKg}
              onChange={(e) => setPForm((f) => ({ ...f, minWeightKg: e.target.value }))}
            />
            <SelectInput
              label="Availability"
              value={pForm.availabilityStatus}
              onChange={(e) => setPForm((f) => ({ ...f, availabilityStatus: e.target.value as AvailabilityStatus }))}
            >
              {(Object.keys(AVAILABILITY_LABELS) as AvailabilityStatus[]).map((a) => (
                <option key={a} value={a}>
                  {AVAILABILITY_LABELS[a]}
                </option>
              ))}
            </SelectInput>
          </div>

          <label className="flex items-center gap-2 text-sm text-ink-secondary">
            <input
              type="checkbox"
              checked={pForm.isPrescriptionOnly}
              onChange={(e) => setPForm((f) => ({ ...f, isPrescriptionOnly: e.target.checked }))}
              className="h-4 w-4 rounded border-hairline-strong text-clinical-700"
            />
            <span>Prescription-only medication</span>
          </label>

          <TextInput
            label="Excipients (comma-separated)"
            value={pForm.excipients}
            onChange={(e) => setPForm((f) => ({ ...f, excipients: e.target.value }))}
            placeholder="e.g. Sucrose, sodium benzoate, xanthan gum"
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <TextAreaInput
              label="Storage conditions"
              rows={2}
              value={pForm.storageConditions}
              onChange={(e) => setPForm((f) => ({ ...f, storageConditions: e.target.value }))}
            />
            <TextAreaInput
              label="Reconstitution instructions"
              rows={2}
              value={pForm.reconstitutionInstructions}
              onChange={(e) => setPForm((f) => ({ ...f, reconstitutionInstructions: e.target.value }))}
            />
            <TextInput
              label="Beyond-use after reconstitution"
              value={pForm.beyondUseAfterReconstitution}
              onChange={(e) => setPForm((f) => ({ ...f, beyondUseAfterReconstitution: e.target.value }))}
              placeholder="Per official product label"
            />
            <TextInput
              label="Administration risks"
              value={pForm.administrationRisks}
              onChange={(e) => setPForm((f) => ({ ...f, administrationRisks: e.target.value }))}
              placeholder="e.g. Shake well prior to measuring with oral syringe"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput
              label="Approved indications (semicolon-separated)"
              value={pForm.indicationsLine}
              onChange={(e) => setPForm((f) => ({ ...f, indicationsLine: e.target.value }))}
            />
            <TextInput
              label="Contraindications (semicolon-separated)"
              value={pForm.contraindicationsLine}
              onChange={(e) => setPForm((f) => ({ ...f, contraindicationsLine: e.target.value }))}
            />
            <TextInput
              label="Drug interactions (semicolon-separated)"
              value={pForm.interactionsLine}
              onChange={(e) => setPForm((f) => ({ ...f, interactionsLine: e.target.value }))}
            />
            <TextInput
              label="Known adverse effects (semicolon-separated)"
              value={pForm.adverseEffectsLine}
              onChange={(e) => setPForm((f) => ({ ...f, adverseEffectsLine: e.target.value }))}
            />
          </div>

          {references.length > 0 ? (
            <div className="space-y-1.5">
              <p className="text-sm font-medium text-ink">Link official references</p>
              <div className="space-y-1.5 rounded-md border border-hairline bg-canvas p-3">
                {references.map((ref) => (
                  <label key={ref.id} className="flex items-center gap-2 text-xs text-ink-secondary">
                    <input
                      type="checkbox"
                      checked={pForm.referenceIds.includes(ref.id)}
                      onChange={(e) =>
                        setPForm((f) => ({
                          ...f,
                          referenceIds: e.target.checked
                            ? [...f.referenceIds, ref.id]
                            : f.referenceIds.filter((id) => id !== ref.id),
                        }))
                      }
                      className="h-4 w-4 rounded border-hairline-strong text-clinical-700"
                    />
                    <span>
                      {ref.title} ({ref.publisher})
                    </span>
                  </label>
                ))}
              </div>
            </div>
          ) : null}

          <TextInput
            label="Change summary"
            value={pForm.changeSummary}
            onChange={(e) => setPForm((f) => ({ ...f, changeSummary: e.target.value }))}
          />
        </form>
      </Modal>

      {/* Transition / Publish Approval Modal */}
      <Modal
        open={Boolean(transitionModal)}
        onClose={() => setTransitionModal(null)}
        title={
          transitionModal?.nextStatus === 'active'
            ? 'Verify and publish suspension record'
            : transitionModal?.nextStatus === 'archived'
              ? 'Archive suspension record'
              : 'Submit draft for approval'
        }
        maxWidth="max-w-lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setTransitionModal(null)}>
              Cancel
            </Button>
            <Button
              variant={transitionModal?.nextStatus === 'archived' ? 'danger' : 'primary'}
              disabled={
                !transitionNote.trim() ||
                (transitionModal?.nextStatus === 'active' &&
                  !transitionModal.product.registrationNumber.trim() &&
                  !confirmMissingReg)
              }
              onClick={() => {
                if (!transitionModal) return;
                onTransitionProduct(transitionModal.product.id, transitionModal.nextStatus, transitionNote.trim());
                setTransitionModal(null);
              }}
            >
              Confirm
            </Button>
          </>
        }
      >
        {transitionModal ? (
          <div className="space-y-4">
            <p className="text-sm text-ink-secondary">
              Product: <strong className="text-ink">{transitionModal.product.genericName}</strong> (v
              {transitionModal.product.version})
            </p>
            {transitionModal.nextStatus === 'active' && !transitionModal.product.registrationNumber.trim() ? (
              <InlineNotice variant="caution" title="Registration number not yet entered">
                This record does not currently list an official NAFDAC or regulatory registration number. Confirm below if you are publishing it strictly as an institutional generic reference while registration verification remains pending.
                <label className="mt-2.5 flex items-center gap-2 text-xs font-medium text-amber-950">
                  <input
                    type="checkbox"
                    checked={confirmMissingReg}
                    onChange={(e) => setConfirmMissingReg(e.target.checked)}
                    className="h-4 w-4 rounded border-amber-600 text-clinical-700"
                  />
                  <span>Acknowledge pending registration number</span>
                </label>
              </InlineNotice>
            ) : null}
            <TextAreaInput
              label="Verification / governance note"
              required
              rows={3}
              value={transitionNote}
              onChange={(e) => setTransitionNote(e.target.value)}
              placeholder="Document the source checked or reason for status change"
            />
          </div>
        ) : null}
      </Modal>

      {/* Add Reference Modal */}
      <Modal
        open={refModalOpen}
        onClose={() => setRefModalOpen(false)}
        title="Add clinical reference"
        subtitle="Only link verified official product labels, pharmacopeias, or clinical guidelines."
        maxWidth="max-w-lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRefModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="ref-form">
              Save reference
            </Button>
          </>
        }
      >
        <form id="ref-form" onSubmit={handleSaveReference} className="space-y-4">
          {refError ? <InlineNotice variant="critical">{refError}</InlineNotice> : null}
          <TextInput
            label="Title"
            required
            value={refForm.title}
            onChange={(e) => setRefForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="e.g. WHO Model List of Essential Medicines for Children"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput
              label="Publisher / authority"
              required
              value={refForm.publisher}
              onChange={(e) => setRefForm((f) => ({ ...f, publisher: e.target.value }))}
              placeholder="e.g. WHO, NAFDAC, FDA DailyMed"
            />
            <TextInput
              label="Publication date"
              type="date"
              value={refForm.publicationDate}
              onChange={(e) => setRefForm((f) => ({ ...f, publicationDate: e.target.value }))}
            />
          </div>
          <TextInput
            label="Verified URL (optional)"
            type="url"
            value={refForm.url}
            onChange={(e) => setRefForm((f) => ({ ...f, url: e.target.value }))}
            placeholder="https://..."
          />
          <TextAreaInput
            label="Citation summary"
            rows={3}
            value={refForm.summary}
            onChange={(e) => setRefForm((f) => ({ ...f, summary: e.target.value }))}
          />
        </form>
      </Modal>
    </div>
  );
}
