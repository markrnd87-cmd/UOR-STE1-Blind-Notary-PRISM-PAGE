import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type {
  AdmissionPipelineResult,
  AdmissionProfile,
  NotarizedLayer0Bundle,
  PinnedLexiconBundle,
  RawMcpManifest,
} from '../kernel/types';
import { GOLDEN_VECTORS } from '../kernel/vectorsAndDrills';

interface AdmissionWorkbenchProps {
  lexicon: PinnedLexiconBundle;
  profile: AdmissionProfile;
  onProfileChange: (profile: AdmissionProfile) => void;
  manifestText: string;
  onManifestTextChange: (text: string) => void;
  onLoadPreset: (text: string, profile: AdmissionProfile) => void;
  simulateInvalidUtf8: boolean;
  onSimulateInvalidUtf8Change: (val: boolean) => void;
  result: AdmissionPipelineResult | null;
  parseError: string | null;
  isRunning: boolean;
  onRunPipeline: () => void;
  onSendToVerifier: (bundle: NotarizedLayer0Bundle, rawManifest: RawMcpManifest) => void;
}

const PROFILES: { value: AdmissionProfile; label: string }[] = [
  { value: 'Ste1StrictV1', label: 'Ste1StrictV1 (Default)' },
  { value: 'Ste1RgiAwareV1', label: 'Ste1RgiAwareV1' },
  { value: 'UnicodeStrictV1', label: 'UnicodeStrictV1' },
];

export function AdmissionWorkbench({
  lexicon,
  profile,
  onProfileChange,
  manifestText,
  onManifestTextChange,
  onLoadPreset,
  simulateInvalidUtf8,
  onSimulateInvalidUtf8Change,
  result,
  parseError,
  isRunning,
  onRunPipeline,
  onSendToVerifier,
}: AdmissionWorkbenchProps) {
  const [selectedVectorId, setSelectedVectorId] = useState<string>(GOLDEN_VECTORS[0].id);
  const [inspectorTab, setInspectorTab] = useState<'chain' | 'envelope' | 'effects'>('chain');

  const handleVectorSelect = (vectorId: string) => {
    setSelectedVectorId(vectorId);
    const vec = GOLDEN_VECTORS.find((v) => v.id === vectorId);
    if (!vec) return;
    onLoadPreset(JSON.stringify(vec.manifest, null, 2), vec.profile);
  };

  const handleOpenInVerifier = () => {
    if (!result?.bundle) return;
    try {
      const parsed = JSON.parse(manifestText) as RawMcpManifest;
      onSendToVerifier(result.bundle, parsed);
    } catch {
      onSendToVerifier(result.bundle, { tools: [] });
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Head matching Prism Console */}
      <div className="flex flex-col gap-4 border-b border-[var(--line)] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-[var(--ink)]">
            Layer-0 Admission &amp; Blind Notary
          </h1>
          <p className="max-w-2xl text-sm text-[var(--quiet)]">
            Deterministic Stage-0a Unicode 17.0.0 gate followed by Stage-0b STE1 lexical admission,
            RFC 8785 JCS projection, and 4-link in-toto DSSE notarization.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] p-1">
          {PROFILES.map((p) => {
            const active = profile === p.value;
            return (
              <button
                key={p.value}
                type="button"
                onClick={() => onProfileChange(p.value)}
                className={`rounded-[var(--radius-sm)] px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'text-[var(--quiet)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Two-Column Workbench */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
        {/* Left Column: Manifest Input */}
        <section className="prism-card flex flex-col lg:col-span-6">
          <div className="flex flex-col gap-3 border-b border-[var(--line)] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                MCP Tools Manifest Input
              </h2>
              <p className="truncate text-xs text-[var(--quiet)]">
                Evaluated locally inside the Layer-0 kernel.
              </p>
            </div>
            <div className="shrink-0">
              <label htmlFor="golden-vector-select" className="sr-only">
                Load golden vector preset
              </label>
              <select
                id="golden-vector-select"
                value={selectedVectorId}
                onChange={(e) => handleVectorSelect(e.target.value)}
                className="h-9 max-w-[215px] rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-muted)] px-2.5 text-xs font-medium text-[var(--ink)]"
              >
                {GOLDEN_VECTORS.map((vec) => (
                  <option key={vec.id} value={vec.id}>
                    {vec.id}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-1 flex-col p-5 space-y-4">
            <div className="flex items-center justify-between text-xs text-[var(--quiet)]">
              <span>
                Active profile: <strong className="font-semibold text-[var(--ink)]">{profile}</strong>
              </span>
              <span className="font-mono tabular-nums">
                Lexicon: {lexicon.kappa_lexicon.slice(0, 18)}...
              </span>
            </div>

            <label htmlFor="mcp-manifest-editor" className="sr-only">
              MCP tools/list JSON manifest
            </label>
            <textarea
              id="mcp-manifest-editor"
              value={manifestText}
              onChange={(e) => onManifestTextChange(e.target.value)}
              spellCheck={false}
              rows={14}
              className="w-full flex-1 rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-muted)] p-3.5 font-mono text-xs leading-relaxed text-[var(--ink)] focus:bg-[var(--surface)]"
              placeholder='{"tools": [{"name": "read_artifact", "description": "...", "inputSchema": {"type": "object"}}]}'
            />

            {parseError && (
              <div
                role="alert"
                className="prism-badge-err flex items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--line)] px-3.5 py-2.5 text-xs"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{parseError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="flex items-center gap-2 text-xs text-[var(--quiet)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={simulateInvalidUtf8}
                  onChange={(e) => onSimulateInvalidUtf8Change(e.target.checked)}
                  className="h-4 w-4 rounded border-[var(--line)]"
                />
                <span>Inject invalid UTF-8 byte frame (Rank 0 test)</span>
              </label>

              <button
                type="button"
                onClick={onRunPipeline}
                disabled={isRunning}
                className="prism-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs whitespace-nowrap shrink-0"
              >
                <span>{isRunning ? 'Evaluating...' : 'Admit & Notarize'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </section>

        {/* Right Column: Verdict & Blind Receipt */}
        <section className="prism-card flex flex-col lg:col-span-6">
          <div className="flex flex-col gap-3 border-b border-[var(--line)] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                Layer-0 Gate Verdict &amp; Blind Receipt
              </h2>
              <p className="truncate text-xs text-[var(--quiet)]">
                Total refusal precedence (Ranks 0–13) with Redacted::Withheld telemetry.
              </p>
            </div>
            {result?.admitted && result.bundle && (
              <button
                type="button"
                onClick={handleOpenInVerifier}
                className="prism-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs whitespace-nowrap shrink-0"
              >
                <span>Send to Offline Verifier</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-1 flex-col p-5 space-y-4">
            {!result ? (
              <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
                <Lock className="h-8 w-8 text-[var(--quiet)] mb-3" />
                <p className="text-sm font-semibold text-[var(--ink)]">No Layer-0 Evaluation Yet</p>
                <p className="mt-1 max-w-xs text-xs text-[var(--quiet)]">
                  Run the admission pipeline to inspect Stage-0a/0b verdicts and mint a 4-link blind
                  notary receipt.
                </p>
              </div>
            ) : (
              <>
                <div
                  data-testid="admission-verdict-banner"
                  className={`rounded-[var(--radius-sm)] border border-[var(--line)] p-4 ${
                    result.admitted ? 'prism-badge-ok' : 'prism-badge-err'
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      {result.admitted ? (
                        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
                      ) : (
                        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
                      )}
                      <div>
                        <p className="text-sm font-bold">
                          {result.admitted
                            ? 'Admitted & Notarized (Layer-0 Sealed)'
                            : `Refused at ${result.refusal?.stage} — Rank ${result.refusal?.rank}: ${result.refusal?.code}`}
                        </p>
                        <p className="mt-1 text-xs opacity-90">
                          {result.admitted
                            ? `${result.toolCount} tool(s) normalized into SurfaceEnvelope v2 and signed with ${result.bundle?.algorithm}.`
                            : 'Fail-closed boundary engaged. Diagnostic prose is Redacted::Withheld to preserve payload blindness.'}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-bold tabular-nums shrink-0">
                      {result.admitted ? 'PASS' : `RANK ${result.refusal?.rank}`}
                    </span>
                  </div>
                </div>

                {/* Stage Breakdown Grid */}
                <div className="grid grid-cols-1 divide-y divide-[var(--line)] sm:grid-cols-3 sm:divide-x sm:divide-y-0 rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-muted)]">
                  <div className="p-3">
                    <p className="text-xs text-[var(--quiet)]">Stage-0a (0–7)</p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)]">
                      {result.stage0aPassed ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                          <span>Passed</span>
                        </>
                      ) : (
                        <>
                          <AlertTriangle className="h-3.5 w-3.5" />
                          <span>Refused</span>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="p-3">
                    <p className="text-xs text-[var(--quiet)]">Stage-0b (8–13)</p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)]">
                      {profile === 'UnicodeStrictV1' && result.stage0aPassed ? (
                        <span>Bypassed (Opt-in)</span>
                      ) : result.stage0bPassed ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                          <span>Passed</span>
                        </>
                      ) : (
                        <>
                          <AlertTriangle className="h-3.5 w-3.5" />
                          <span>{result.stage0aPassed ? 'Refused' : 'Halted at 0a'}</span>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="p-3">
                    <p className="text-xs text-[var(--quiet)]">Blind Diagnostic</p>
                    <p className="mt-1 font-mono text-xs font-semibold text-[var(--ink)]">
                      Redacted::Withheld
                    </p>
                  </div>
                </div>

                {/* Prism Tabs Bar */}
                <div className="flex gap-1 overflow-x-auto border-b border-[var(--line)]">
                  {(
                    [
                      ['chain', '4-Link Kappa-Chain'],
                      ['envelope', 'SurfaceEnvelope v2'],
                      ['effects', `HostEffects (${result.hostEffects.length})`],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setInspectorTab(id)}
                      className={`border-b-2 px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                        inspectorTab === id
                          ? 'border-[var(--accent)] text-[var(--accent)]'
                          : 'border-transparent text-[var(--quiet)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {inspectorTab === 'chain' && (
                  <div className="divide-y divide-[var(--line)] rounded-[var(--radius-sm)] border border-[var(--line)]">
                    {result.bundle ? (
                      <>
                        <ChainRow
                          link="Link 1 · kappa_lexicon"
                          desc="Pinned STE1 glossary snapshot"
                          digest={result.bundle.chain.kappa_lexicon}
                        />
                        <ChainRow
                          link="Link 2 · kappa_manifest"
                          desc="JCS SHA-256 of SurfaceEnvelope v2"
                          digest={result.bundle.chain.kappa_manifest}
                        />
                        <ChainRow
                          link="Link 3 · kappa_invocation"
                          desc="in-toto v1 statement predicate"
                          digest={result.bundle.chain.kappa_invocation}
                        />
                        <ChainRow
                          link="Link 4 · kappa_receipt"
                          desc="DSSE v1 PAE + C2SP checkpoint root"
                          digest={result.bundle.chain.kappa_receipt}
                        />
                      </>
                    ) : (
                      <div className="p-4 text-xs text-[var(--quiet)]">
                        <p className="font-semibold text-[var(--ink)]">
                          No receipt minted (Stage-0 refused admission)
                        </p>
                        <p className="mt-1 font-mono break-all">
                          Pinned kappa_lexicon: {result.kappa_lexicon}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {inspectorTab === 'envelope' && (
                  <pre className="max-h-64 overflow-auto rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-muted)] p-3.5 font-mono text-xs leading-relaxed text-[var(--ink)]">
                    {result.envelope
                      ? JSON.stringify(result.envelope, null, 2)
                      : '// SurfaceEnvelope v2 is withheld because Stage-0 refused admission.'}
                  </pre>
                )}

                {inspectorTab === 'effects' && (
                  <div className="divide-y divide-[var(--line)] rounded-[var(--radius-sm)] border border-[var(--line)]">
                    {result.hostEffects.map((eff) => (
                      <div
                        key={eff.id}
                        className="flex flex-col gap-1 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-[var(--ink)]">
                            {eff.effect}
                          </span>
                          <span className="text-[var(--quiet)]">·</span>
                          <span className="text-[var(--quiet)]">
                            {eff.reasonCode}
                            {eff.rank !== null ? ` (Rank ${eff.rank})` : ''}
                          </span>
                        </div>
                        <span className="font-mono text-[var(--quiet)]">{eff.payload}</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function ChainRow({
  link,
  desc,
  digest,
}: {
  link: string;
  desc: string;
  digest: string;
}) {
  return (
    <div className="px-3.5 py-2.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-[var(--ink)]">{link}</span>
        <span className="text-[var(--quiet)]">{desc}</span>
      </div>
      <p className="mt-1 font-mono text-xs text-[var(--quiet)] break-all tabular-nums">{digest}</p>
    </div>
  );
}
