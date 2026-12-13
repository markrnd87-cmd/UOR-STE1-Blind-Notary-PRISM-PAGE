import { useState } from 'react';
import { ArrowRight, CheckCircle2, Play, ShieldAlert } from 'lucide-react';
import type { AdmissionProfile, PinnedLexiconBundle, RawMcpManifest } from '../kernel/types';
import {
  type GoldenVectorRunResult,
  type PlantedDefectResult,
  runAllGoldenVectors,
  runPlantedDefectDrills,
} from '../kernel/vectorsAndDrills';

interface ConformanceDrillsViewProps {
  lexicon: PinnedLexiconBundle;
  onInspectVector: (manifest: RawMcpManifest, profile: AdmissionProfile) => void;
}

const CLAIM_REGISTER = [
  {
    id: 'UR-08',
    authority: 'A-UNICODE-17',
    declaration: 'UorLayer0.Admission.stage0a_refusal_precedence',
    summary: 'Stage-0a Unicode 17.0.0 gate enforces deterministic refusal precedence across ranks 0..7.',
  },
  {
    id: 'SR-01',
    authority: 'A-ASD-STE100',
    declaration: 'UorLayer0.SteAdmission.closed_lexicon_sound',
    summary: 'Every non-numeric token in tool.description under Ste1StrictV1 resolves in pinned lexicon.',
  },
  {
    id: 'SR-02',
    authority: 'A-ASD-STE100',
    declaration: 'UorLayer0.Lexicon.pos_disjoint_sound',
    summary: 'Approved Noun and Verb sets in any admitted lexicon snapshot have an empty intersection.',
  },
  {
    id: 'SR-03',
    authority: 'A-ASD-STE100',
    declaration: 'UorLayer0.SteAdmission.kept_as_is_fails_closed',
    summary: 'Surviving Kept as-is: marker refuses with Rank 9 (UnresolvedEscapeHatch).',
  },
  {
    id: 'SR-04',
    authority: 'A-ASD-STE100',
    declaration: 'UorLayer0.SteAdmission.banned_contract_verb_refused',
    summary: 'Ambiguous contract verbs (ensure, should, may, might) refuse with Rank 12.',
  },
  {
    id: 'SR-05',
    authority: 'A-ASD-STE100',
    declaration: 'UorLayer0.SteAdmission.structural_bounds_enforced',
    summary: 'Clauses > 20/25 words or passive voice refuse with Rank 13 (StructuralSteViolation).',
  },
  {
    id: 'SR-06',
    authority: 'A-UNICODE-17',
    declaration: 'UorLayer0.SteAdmission.stage0a_precedes_stage0b',
    summary: 'Minimum refusal rank always wins across Stage-0a (0..7) and Stage-0b (8..13).',
  },
  {
    id: 'SR-07',
    authority: 'A-RFC8785-JCS',
    declaration: 'UorLayer0.Surface.envelope_v2_binds_lexicon_kappa',
    summary: 'SurfaceEnvelope v2 commits to admission_profile and lexicon_kappa inside kappa_manifest.',
  },
  {
    id: 'SR-08',
    authority: 'A-PRISMPM-ARCH',
    declaration: 'UorLayer0.Observability.stage0b_refusal_redacted',
    summary: 'Stage-0b refusals and telemetry contain only Redacted::Withheld and closed ReasonCode.',
  },
];

export function ConformanceDrillsView({
  lexicon,
  onInspectVector,
}: ConformanceDrillsViewProps) {
  const [vectorResults, setVectorResults] = useState<readonly GoldenVectorRunResult[] | null>(null);
  const [drillResults, setDrillResults] = useState<readonly PlantedDefectResult[] | null>(null);
  const [runningVectors, setRunningVectors] = useState(false);
  const [runningDrills, setRunningDrills] = useState(false);

  const handleRunVectors = async () => {
    setRunningVectors(true);
    const res = await runAllGoldenVectors(lexicon);
    setVectorResults(res);
    setRunningVectors(false);
  };

  const handleRunDrills = async () => {
    setRunningDrills(true);
    const res = await runPlantedDefectDrills();
    setDrillResults(res);
    setRunningDrills(false);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--line)] pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-[var(--ink)]">
          Conformance Suite &amp; Planted-Defect Drills (PD-01..PD-12)
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--quiet)]">
          Executes the unified Unicode 17.0.0 + STE1 golden vector suite, anti-vacuity planted-defect
          mutations, and inspects the <code className="font-mono text-xs">model/claims.toml</code> register.
        </p>
      </div>

      {/* Golden Vectors Section */}
      <section className="prism-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              Layer-0 Golden Vectors (Stage-0a + Stage-0b)
            </h2>
            <p className="text-xs text-[var(--quiet)]">
              Verifies Ranks 3, 5, 9, 10, 11, 12, 13, clean STE1 notarization, and UnicodeStrictV1 opt-in.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleRunVectors()}
            disabled={runningVectors}
            className="prism-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5" />
            <span>{runningVectors ? 'Running...' : 'Run Golden Vectors'}</span>
          </button>
        </div>

        {!vectorResults ? (
          <div className="p-6 text-center text-xs text-[var(--quiet)]">
            Click &ldquo;Run Golden Vectors&rdquo; to execute all 9 Stage-0a + Stage-0b test vectors.
          </div>
        ) : (
          <div className="divide-y divide-[var(--line)]">
            {vectorResults.map((r) => (
              <div
                key={r.vector.id}
                className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    {r.passed ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                    ) : (
                      <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--status-err-ink)]" />
                    )}
                    <span className="font-mono text-xs font-semibold text-[var(--ink)]">
                      {r.vector.id}
                    </span>
                    <span className="text-xs text-[var(--quiet)]">· {r.vector.profile}</span>
                  </div>
                  <p className="pl-6 text-xs text-[var(--quiet)]">{r.vector.title}</p>
                </div>

                <div className="flex items-center gap-4 pl-6 sm:pl-0">
                  <span className="font-mono text-xs text-[var(--ink)] tabular-nums">
                    {r.actualAdmitted
                      ? 'ADMITTED'
                      : `RANK ${r.actualRank} (${r.actualCode})`}
                  </span>
                  <button
                    type="button"
                    onClick={() => onInspectVector(r.vector.manifest, r.vector.profile)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline whitespace-nowrap"
                  >
                    <span>Load</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Anti-Vacuity Planted Defects PD-01..PD-12 */}
      <section className="prism-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              Anti-Vacuity Planted-Defect Drills (PD-01..PD-12)
            </h2>
            <p className="text-xs text-[var(--quiet)]">
              Injects live pipeline mutations (including PD-09..PD-12) and verifies fail-closed rejection.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleRunDrills()}
            disabled={runningDrills}
            className="prism-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5" />
            <span>{runningDrills ? 'Running Drills...' : 'Run PD-01..PD-12 Drills'}</span>
          </button>
        </div>

        {!drillResults ? (
          <div className="p-6 text-center text-xs text-[var(--quiet)]">
            Click &ldquo;Run PD-01..PD-12 Drills&rdquo; to execute all 12 anti-vacuity defect checks.
          </div>
        ) : (
          <div className="divide-y divide-[var(--line)]">
            {drillResults.map((d) => (
              <div
                key={d.id}
                className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    {d.defectCaught ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                    ) : (
                      <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--status-err-ink)]" />
                    )}
                    <span className="font-mono text-xs font-semibold text-[var(--ink)]">{d.id}</span>
                    <span className="text-xs font-medium text-[var(--ink)]">{d.title}</span>
                  </div>
                  <p className="pl-6 text-xs text-[var(--quiet)]">{d.verificationDetail}</p>
                </div>
                <span
                  className={`pl-6 sm:pl-0 rounded px-2 py-0.5 font-mono text-xs font-bold whitespace-nowrap ${
                    d.defectCaught ? 'prism-badge-ok' : 'prism-badge-err'
                  }`}
                >
                  {d.defectCaught ? 'DEFECT CAUGHT' : 'FAILED'}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Claim Register Table */}
      <section className="prism-card overflow-hidden">
        <div className="border-b border-[var(--line)] px-5 py-4">
          <h2 className="text-sm font-semibold text-[var(--ink)]">
            Template Claim Register (model/claims.toml)
          </h2>
          <p className="text-xs text-[var(--quiet)]">
            LexLean 1.2 formal authority declarations mapped to unit and conformance tests.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--line)] bg-[var(--surface-muted)] text-[var(--quiet)]">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Claim ID</th>
                <th className="px-4 py-2.5 font-semibold">Authority</th>
                <th className="px-4 py-2.5 font-semibold">LexLean Declaration</th>
                <th className="px-4 py-2.5 font-semibold">Invariant Statement</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {CLAIM_REGISTER.map((row) => (
                <tr key={row.id} className="hover:bg-[var(--surface-muted)]">
                  <td className="px-4 py-2.5 font-mono font-semibold text-[var(--ink)] whitespace-nowrap">
                    {row.id}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[var(--quiet)] whitespace-nowrap">
                    {row.authority}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[var(--ink)] whitespace-nowrap">
                    {row.declaration}
                  </td>
                  <td className="px-4 py-2.5 text-[var(--quiet)]">{row.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
