import React, { useMemo, useState } from 'react';
import { ExternalLink, Send } from 'lucide-react';
import type {
  AssistantMessage,
  Patient,
  PatientAllergy,
  PatientMedicalHistory,
  PatientMedication,
  PharmaceuticalProduct,
} from '../../types/clinical.ts';
import { buildDeidentifiedSummary, formatDateTime, getPatientDisplayName } from '../../utils/format.ts';
import { isSafeHttpUrl } from '../../utils/validation.ts';
import { Button, InlineNotice, SelectInput } from '../ui/Primitives.tsx';

const PROMPT_STARTERS = [
  'What suspension formulations are available for this active ingredient?',
  'Compare two verified pharmaceutical suspension products.',
  'What are the contraindications associated with this medication?',
  "Does this formulation contain an ingredient linked to the patient's recorded allergy?",
  'What important drug interactions should be reviewed?',
  'What additional patient information is required before evaluating suitability?',
  'Explain the differences between these suspension formulations.',
  'Summarize the official product information.',
];

interface AssistantViewProps {
  messages: AssistantMessage[];
  patients: Patient[];
  allergies: PatientAllergy[];
  medications: PatientMedication[];
  history: PatientMedicalHistory[];
  products: PharmaceuticalProduct[];
  onSendMessage: (prompt: string, deidentifiedPatientId: string | null) => void;
  onClearThread: () => void;
}

export function AssistantView({
  messages,
  patients,
  allergies,
  medications,
  history,
  products,
  onSendMessage,
  onClearThread,
}: AssistantViewProps) {
  const [input, setInput] = useState('');
  const [contextPatientId, setContextPatientId] = useState('');
  const activePatients = useMemo(() => patients.filter((p) => !p.isArchived), [patients]);
  const activeProductCount = useMemo(
    () => products.filter((p) => p.approvalStatus === 'active').length,
    [products],
  );

  const selectedPatient = useMemo(
    () => activePatients.find((p) => p.id === contextPatientId) || null,
    [activePatients, contextPatientId],
  );

  const deidentified = useMemo(() => {
    if (!selectedPatient) return null;
    return buildDeidentifiedSummary(
      selectedPatient,
      allergies.filter((a) => a.patientId === selectedPatient.id),
      medications.filter((m) => m.patientId === selectedPatient.id),
      history.filter((h) => h.patientId === selectedPatient.id),
    );
  }, [selectedPatient, allergies, medications, history]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    onSendMessage(input.trim(), contextPatientId || null);
    setInput('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">AI Pharmaceutical Assistant</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Retrieval-augmented assistant grounded in verified active records · Zero-retention mode
          </p>
        </div>
        {messages.length > 0 ? (
          <Button variant="secondary" size="sm" onClick={onClearThread}>
            Clear conversation
          </Button>
        ) : null}
      </div>

      <InlineNotice variant="info">
        Live Gemini retrieval-augmented generation connects in Milestone 5. Until then, queries inspect only matching active formulary records and return structured references without generating unverified clinical claims or fabricated answers.
      </InlineNotice>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="flex min-h-[520px] flex-col rounded-md border border-hairline bg-surface lg:col-span-8">
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.length === 0 ? (
              <div className="space-y-4 py-6">
                <div>
                  <h2 className="text-base font-semibold text-ink">Ask about verified suspension formulations</h2>
                  <p className="mt-1 text-sm text-ink-muted">
                    Select a starter question below or type a clinical inquiry. Responses always cite verified sources and identify uncertainty.
                  </p>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {PROMPT_STARTERS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => onSendMessage(prompt, contextPatientId || null)}
                      className="rounded-md border border-hairline bg-canvas px-3.5 py-2.5 text-left text-xs leading-relaxed text-ink-secondary transition-colors hover:border-clinical-200 hover:bg-clinical-50 hover:text-ink"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[90%] rounded-md border px-4 py-3 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'border-clinical-200 bg-clinical-50 text-clinical-900'
                        : 'border-hairline bg-canvas text-ink'
                    }`}
                  >
                    <p className="mb-1 text-xs text-ink-subtle">
                      {msg.role === 'user' ? 'You' : 'Assistant'} · {formatDateTime(msg.createdAt)}
                      {msg.deidentifiedContextLabel ? ` · Context: ${msg.deidentifiedContextLabel}` : ''}
                    </p>
                    <p className="whitespace-pre-line">{msg.content}</p>

                    {msg.citations.length > 0 ? (
                      <div className="mt-3 border-t border-hairline pt-2.5">
                        <p className="text-xs font-semibold text-ink">Cited verified records</p>
                        <ul className="mt-1 space-y-1 text-xs text-ink-secondary">
                          {msg.citations.map((c) => (
                            <li key={`${c.type}-${c.id}`}>
                              <span className="font-medium text-ink">{c.label}</span> — {c.detail}
                              {c.url && isSafeHttpUrl(c.url) ? (
                                <a
                                  href={c.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="ml-1.5 inline-flex items-center gap-0.5 text-clinical-700 hover:underline"
                                >
                                  <span>Source</span>
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    {msg.uncertaintyNote ? (
                      <p className="mt-2.5 border-t border-hairline pt-2 text-xs text-caution-700">
                        Uncertainty and limitations: {msg.uncertaintyNote}
                      </p>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSubmit} className="flex items-end gap-2 border-t border-hairline p-4">
            <label htmlFor="assistant-prompt" className="sr-only">
              Ask the pharmaceutical assistant
            </label>
            <textarea
              id="assistant-prompt"
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit(e);
                }
              }}
              placeholder="Ask about available formulations, contraindications, interactions, or missing information..."
              className="flex-1 resize-none rounded-md border border-hairline-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinical-700"
            />
            <Button variant="primary" type="submit" disabled={!input.trim()}>
              <Send className="h-4 w-4" />
              <span>Send</span>
            </Button>
          </form>
        </div>

        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-md border border-hairline bg-surface p-5 space-y-3">
            <h2 className="text-sm font-semibold text-ink">De-identified patient context</h2>
            <p className="text-xs leading-relaxed text-ink-muted">
              Optional. Full name, patient ID, and exact date of birth are stripped before any AI request is sent.
            </p>
            <SelectInput
              label="Attach patient (optional)"
              value={contextPatientId}
              onChange={(e) => setContextPatientId(e.target.value)}
            >
              <option value="">No patient context</option>
              {activePatients.map((p) => (
                <option key={p.id} value={p.id}>
                  {getPatientDisplayName(p)} ({p.patientCode})
                </option>
              ))}
            </SelectInput>

            {deidentified ? (
              <dl className="space-y-2 border-t border-hairline pt-3 text-xs">
                <p className="font-medium text-ink">Fields shared (de-identified):</p>
                {Object.entries(deidentified.payload).map(([key, val]) => (
                  <div key={key}>
                    <dt className="text-ink-subtle">{key}</dt>
                    <dd className="text-ink-secondary">{Array.isArray(val) ? val.join(', ') : val}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </div>

          <div className="rounded-md border border-hairline bg-surface p-5 text-xs space-y-2">
            <h2 className="text-sm font-semibold text-ink">Grounding status</h2>
            <p className="text-ink-secondary">
              Active verified products indexed: <span className="font-mono font-medium text-ink tabular-nums">{activeProductCount}</span>
            </p>
            <p className="text-ink-muted leading-relaxed">
              Draft and unverified records are excluded from assistant answers. The assistant will never invent dosing schedules, registration numbers, or clinical references.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
