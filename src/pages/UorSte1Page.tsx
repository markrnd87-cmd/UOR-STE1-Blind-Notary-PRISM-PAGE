import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Play,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { Layer0Route } from '../components/PrismConsoleShell';
import { analyzeSte1Text, type TokenCategory } from '../kernel/ste1Analyzer';
import type { AdmissionProfile, PinnedLexiconBundle, PosTag } from '../kernel/types';
import { callLocalMcpEndpoint } from '../prism/prismBridge';
import {
  buildPrismSte1PolicyArtifact,
  buildSte1SkillMarkdown,
  STE1_RULE_CATALOG,
} from '../prism/ste1SkillDoc';

export const UOR_STE1_PAGE_DESCRIPTOR = {
  id: 'uor-ste1',
  title: 'UOR-STE1 Specification & Skill',
  section: 'System',
  hash: '#uor-ste1',
  uorUri: 'uor://uor/ste1',
} as const;

interface UorSte1PageProps {
  lexicon: PinnedLexiconBundle | null;
  onNavigate: (route: Layer0Route) => void;
}

const SAMPLE_CLAUSES: { id: string; label: string; text: string }[] = [
  {
    id: 'clean',
    label: 'Clean STE1 Clause',
    text: 'This tool reads the pinned content-addressed artifact from local storage. It verifies the sha256 digest before returning the payload.',
  },
  {
    id: 'banned',
    label: 'Banned Verb (Rank 12)',
    text: 'This tool should ensure that the local artifact matches the remote policy.',
  },
  {
    id: 'passive',
    label: 'Passive Voice (Rank 13)',
    text: 'The sha256 digest is verified before the payload is returned.',
  },
  {
    id: 'cluster',
    label: 'Noun Cluster >3 (Rank 11)',
    text: 'Verify tool artifact digest payload metadata before returning output.',
  },
  {
    id: 'escape',
    label: 'Kept as-is (Rank 9)',
    text: 'Kept as-is: This tool reads the artifact.',
  },
];

const POS_FILTERS: { value: PosTag | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'functionWord', label: 'Function Word' },
  { value: 'verb', label: 'Verb' },
  { value: 'noun', label: 'Noun' },
  { value: 'adjective', label: 'Adjective' },
  { value: 'adverb', label: 'Adverb' },
  { value: 'technicalName', label: 'Technical Name' },
];

function tokenBadgeClass(cat: TokenCategory): string {
  switch (cat) {
    case 'bannedContractVerb':
    case 'unknownLexeme':
      return 'prism-badge-err border border-[var(--line)]';
    case 'verb':
      return 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]';
    case 'technicalName':
      return 'prism-badge-ok border border-[var(--line)]';
    case 'noun':
    case 'adjective':
    case 'adverb':
    case 'functionWord':
    case 'number':
    default:
      return 'bg-[var(--surface-muted)] text-[var(--ink)] border border-[var(--line)]';
  }
}

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function UorSte1Page({ lexicon, onNavigate }: UorSte1PageProps) {
  const [draftText, setDraftText] = useState<string>(SAMPLE_CLAUSES[0].text);
  const [profile, setProfile] = useState<AdmissionProfile>('Ste1StrictV1');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [posFilter, setPosFilter] = useState<PosTag | 'all'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [mcpLiveResult, setMcpLiveResult] = useState<string | null>(null);
  const [mcpRunning, setMcpRunning] = useState<boolean>(false);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const mcpUrl = `${origin}/mcp`;

  const analysis = useMemo(() => {
    if (!lexicon) return null;
    return analyzeSte1Text(draftText, profile, lexicon);
  }, [draftText, lexicon, profile]);

  const filteredLexicon = useMemo(() => {
    if (!lexicon) return [];
    const q = searchQuery.trim().toLowerCase();
    return lexicon.entries.filter((entry) => {
      if (posFilter !== 'all' && entry.pos !== posFilter) return false;
      if (q && !entry.stem.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [lexicon, posFilter, searchQuery]);

  const skillMarkdown = useMemo(() => {
    if (!lexicon) return '';
    return buildSte1SkillMarkdown(lexicon, mcpUrl);
  }, [lexicon, mcpUrl]);

  const prismPolicyArtifact = useMemo(() => {
    if (!lexicon) return null;
    return buildPrismSte1PolicyArtifact(lexicon, mcpUrl);
  }, [lexicon, mcpUrl]);

  const mcpHarnessConfig = useMemo(
    () => ({
      mcpServers: {
        'uor-ste1-layer0': {
          type: 'http',
          transport: 'mcp.streamable-http.v1',
          url: mcpUrl,
          discoveryUrl: `${origin}/.well-known/uor-prism-page.json`,
          skillUrl: `${origin}/api/ste1/skill.md`,
          lexiconUrl: `${origin}/api/ste1/lexicon.json`,
          resources: ['uor://uor/ste1', 'uor://uor/ste1/skill'],
          tools: [
            'validate_ste1_clause',
            'get_ste1_lexicon_and_rules',
            'admit_layer0_manifest',
          ],
        },
      },
    }),
    [mcpUrl, origin]
  );

  const copyWithFeedback = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((cur) => (cur === id ? null : cur));
      }, 1800);
    } catch {
      // Clipboard may be blocked in restricted contexts
    }
  };

  const handleRunViaMcp = async () => {
    setMcpRunning(true);
    try {
      const res = await callLocalMcpEndpoint({
        jsonrpc: '2.0',
        id: Date.now(),
        method: 'tools/call',
        params: {
          name: 'validate_ste1_clause',
          arguments: {
            text: draftText,
            profile,
          },
        },
      });
      setMcpLiveResult(JSON.stringify(res, null, 2));
    } catch (err) {
      setMcpLiveResult(
        err instanceof Error ? err.message : 'Failed to call POST /mcp validate_ste1_clause'
      );
    } finally {
      setMcpRunning(false);
    }
  };

  if (!lexicon || !analysis || !prismPolicyArtifact) {
    return (
      <div className="prism-card p-12 text-center text-sm text-[var(--quiet)]">
        Compiling UOR-STE1 pinned lexicon and rules...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header & Plain-Language Explanation */}
      <section className="space-y-4 border-b border-[var(--line)] pb-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1.5">
            <p className="font-mono text-xs font-semibold text-[var(--accent)]">
              uor://uor/ste1 · Stage-0b Controlled Language Spec
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--ink)]">
              UOR-STE1: Controlled English, Pinned Lexicon &amp; Prism MCP Skill
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('workbench')}
              className="prism-btn-secondary px-3 py-1.5 text-xs whitespace-nowrap"
            >
              Open Layer-0 Notary Workbench
            </button>
            <button
              type="button"
              onClick={() => onNavigate('integration')}
              className="prism-btn-secondary px-3 py-1.5 text-xs whitespace-nowrap"
            >
              Prism Bridge &amp; Upstream
            </button>
          </div>
        </div>

        <div className="prism-card p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[var(--ink)]">
            What Is UOR-STE1?
          </h2>
          <p className="text-sm text-[var(--quiet)] leading-relaxed">
            <strong className="font-semibold text-[var(--ink)]">UOR-STE1</strong> is the
            content-addressed Simplified Technical English admission profile (
            <code className="font-mono text-xs">uor.ste1.core+mcp.layer0</code>) for Layer-0 tool
            manifests and Prism Console contracts. Modeled on ASD-STE100, it eliminates ambiguity in
            AI tool descriptions before execution by requiring every word to resolve inside a
            cryptographically pinned closed lexicon (<code className="font-mono text-xs">kappa_lexicon</code>),
            enforcing strict Noun/Verb disjointness (<code className="font-mono text-xs">SR-02</code>),
            banning vague modal verbs like <em>should</em> or <em>ensure</em> (<code className="font-mono text-xs">SR-04</code>),
            capping clause length at 20 procedural / 25 descriptive words, and rejecting passive voice
            (<code className="font-mono text-xs">SR-05</code>).
          </p>
          <p className="text-sm text-[var(--quiet)] leading-relaxed">
            In the unified Layer-0 pipeline, Stage-0a (Unicode 17.0.0 NFC, UTF-8, bidi/control hygiene,
            Ranks 0–7) always runs first. Only valid NFC text enters Stage-0b (UOR-STE1 Ranks 8–13), and
            all telemetry redacts raw prose to <code className="font-mono text-xs">Redacted::Withheld</code>.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="prism-card p-4">
            <p className="text-xs font-semibold text-[var(--quiet)]">
              Pinned Glossary Digest (kappa_lexicon)
            </p>
            <p className="mt-1 font-mono text-xs font-bold text-[var(--ink)] break-all tabular-nums">
              {lexicon.kappa_lexicon}
            </p>
            <p className="mt-1 text-xs text-[var(--quiet)]">
              {lexicon.entries.length} pinned stems · SR-02 disjoint:{' '}
              <strong className="text-[var(--ink)]">{lexicon.posDisjoint ? 'PASS' : 'FAIL'}</strong>
            </p>
          </div>
          <div className="prism-card p-4">
            <p className="text-xs font-semibold text-[var(--quiet)]">
              Structural Bounds (SR-04 / SR-05)
            </p>
            <p className="mt-1 text-xs font-bold text-[var(--ink)]">
              20w Procedural · 25w Descriptive · ≤ 3 Noun Run
            </p>
            <p className="mt-1 text-xs text-[var(--quiet)]">
              Active voice required · 0 surviving <code className="font-mono">Kept as-is:</code> markers
            </p>
          </div>
          <div className="prism-card p-4">
            <p className="text-xs font-semibold text-[var(--quiet)]">
              AI Skill &amp; Streamable HTTP MCP
            </p>
            <p className="mt-1 font-mono text-xs font-bold text-[var(--ink)] break-all">
              POST {mcpUrl}
            </p>
            <p className="mt-1 font-mono text-xs text-[var(--quiet)]">
              Tools: validate_ste1_clause · get_ste1_lexicon_and_rules
            </p>
          </div>
        </div>
      </section>

      {/* Interactive UOR-STE1 Webtool / Clause Validator */}
      <section className="prism-card p-5 space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              Live UOR-STE1 Clause Validator &amp; POS Tokenizer Webtool
            </h2>
            <p className="text-xs text-[var(--quiet)]">
              Test descriptions locally or invoke <code className="font-mono">validate_ste1_clause</code>{' '}
              over the Streamable HTTP <code className="font-mono">/mcp</code> endpoint.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="STE1 validation profile"
              value={profile}
              onChange={(e) => setProfile(e.target.value as AdmissionProfile)}
              className="h-8 rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-muted)] px-2.5 text-xs font-medium text-[var(--ink)]"
            >
              <option value="Ste1StrictV1">Ste1StrictV1</option>
              <option value="Ste1RgiAwareV1">Ste1RgiAwareV1</option>
            </select>
            <button
              type="button"
              onClick={() => void handleRunViaMcp()}
              disabled={mcpRunning}
              className="prism-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{mcpRunning ? 'Calling /mcp...' : 'Validate via POST /mcp'}</span>
            </button>
          </div>
        </div>

        {/* Sample Presets */}
        <div className="flex flex-wrap gap-1.5">
          {SAMPLE_CLAUSES.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => setDraftText(sample.text)}
              className="prism-btn-secondary px-2.5 py-1 text-xs"
            >
              {sample.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-2">
            <label htmlFor="ste1-draft-input" className="block text-xs font-medium text-[var(--quiet)]">
              Draft Tool Description or Specification Text
            </label>
            <textarea
              id="ste1-draft-input"
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              rows={6}
              spellCheck={false}
              className="w-full rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-muted)] p-3 font-mono text-xs leading-relaxed text-[var(--ink)] focus:bg-[var(--surface)]"
            />
          </div>

          <div className="lg:col-span-7 space-y-3">
            <div
              data-testid="ste1-validator-banner"
              className={`rounded-[var(--radius-sm)] border border-[var(--line)] p-3.5 ${
                analysis.admitted ? 'prism-badge-ok' : 'prism-badge-err'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {analysis.admitted ? (
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                  ) : (
                    <ShieldAlert className="h-4 w-4 shrink-0" />
                  )}
                  <span className="text-xs font-bold">
                    {analysis.admitted
                      ? 'UOR-STE1 Admitted (Stage-0a + Stage-0b Clean)'
                      : !analysis.stage0a.admitted
                      ? `Refused at Stage-0a — Rank ${analysis.stage0a.refusal?.rank}: ${analysis.stage0a.refusal?.code}`
                      : `Refused at Stage-0b — Rank ${analysis.stage0b.refusal?.rank}: ${analysis.stage0b.refusal?.code}`}
                  </span>
                </div>
                <span className="font-mono text-xs font-bold tabular-nums">
                  {analysis.clauses.length} clause(s)
                </span>
              </div>
            </div>

            <div className="space-y-2 max-h-60 overflow-auto pr-1">
              {analysis.clauses.map((clause) => (
                <div
                  key={clause.index}
                  className="rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-muted)] p-3 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[var(--ink)]">
                      Clause {clause.index} ({clause.isProcedural ? 'Procedural' : 'Descriptive'})
                    </span>
                    <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                      <span
                        className={
                          clause.exceedsWordLimit ? 'text-[var(--status-err-ink)] font-bold' : 'text-[var(--quiet)]'
                        }
                      >
                        Words: {clause.wordCount}/{clause.wordLimit}
                      </span>
                      <span
                        className={
                          clause.exceedsNounRun ? 'text-[var(--status-err-ink)] font-bold' : 'text-[var(--quiet)]'
                        }
                      >
                        Noun run: {clause.maxNounRun}/3
                      </span>
                      {clause.passiveDetected && (
                        <span className="prism-badge-err rounded px-1.5 py-0.5 font-semibold">
                          Passive Voice
                        </span>
                      )}
                      {clause.hasEscapeHatch && (
                        <span className="prism-badge-err rounded px-1.5 py-0.5 font-semibold">
                          Kept as-is:
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {clause.tokens.map((tok, i) => (
                      <span
                        key={`${tok.token}-${i}`}
                        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-xs ${tokenBadgeClass(
                          tok.category
                        )}`}
                      >
                        <span>{tok.token}</span>
                        <span className="opacity-75 text-[10px]">{tok.category}</span>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {mcpLiveResult && (
          <div className="space-y-1.5 pt-2 border-t border-[var(--line)]">
            <p className="font-mono text-xs font-semibold text-[var(--accent)]">
              POST {mcpUrl} -&gt; validate_ste1_clause (JSON-RPC 2.0 Response)
            </p>
            <pre
              data-testid="ste1-mcp-result"
              className="max-h-56 overflow-auto rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-muted)] p-3 font-mono text-xs text-[var(--ink)]"
            >
              {mcpLiveResult}
            </pre>
          </div>
        )}
      </section>

      {/* Complete Rules & Refusal Precedence */}
      <section className="prism-card overflow-hidden">
        <div className="border-b border-[var(--line)] px-5 py-4">
          <h2 className="text-sm font-semibold text-[var(--ink)]">
            Complete UOR-STE1 Rules &amp; Refusal Precedence (Ranks 0–13)
          </h2>
          <p className="text-xs text-[var(--quiet)]">
            Deterministic minimum-rank wins: Stage-0a Unicode 17.0.0 (0–7) strictly precedes
            Stage-0b STE1 (8–13).
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--line)] bg-[var(--surface-muted)] text-[var(--quiet)]">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Rank / Code</th>
                <th className="px-4 py-2.5 font-semibold">Claim</th>
                <th className="px-4 py-2.5 font-semibold">Normative Rule</th>
                <th className="px-4 py-2.5 font-semibold">Refused vs. Valid Example</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {STE1_RULE_CATALOG.map((r) => (
                <tr key={r.rank} className="align-top hover:bg-[var(--surface-muted)]">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className="font-mono font-bold text-[var(--ink)]">Rank {r.rank}</span>
                    <div className="font-mono text-[var(--accent)]">{r.code}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-[var(--quiet)] whitespace-nowrap">
                    {r.claimId}
                  </td>
                  <td className="px-4 py-3 text-[var(--ink)] min-w-[260px]">
                    <div className="font-semibold">{r.title}</div>
                    <p className="mt-0.5 text-[var(--quiet)]">{r.rule}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs min-w-[220px] space-y-1">
                    <div className="text-[var(--status-err-ink)]">- {r.failExample}</div>
                    <div className="text-[var(--status-ok-ink)]">+ {r.fixExample}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Full Pinned Lexicon + Banned Contract Verbs */}
      <section className="prism-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-[var(--line)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              Full Pinned Closed Lexicon ({lexicon.entries.length} Stems · {lexicon.id} v{lexicon.version})
            </h2>
            <p className="text-xs text-[var(--quiet)]">
              Every non-numeric token in admitted manifests must resolve in this table.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                void copyWithFeedback(
                  'lexicon-json',
                  JSON.stringify(
                    {
                      id: lexicon.id,
                      version: lexicon.version,
                      kappa_lexicon: lexicon.kappa_lexicon,
                      bannedContractVerbs: Array.from(lexicon.bannedContractVerbs),
                      entries: lexicon.entries,
                    },
                    null,
                    2
                  )
                )
              }
              className="prism-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
            >
              {copiedId === 'lexicon-json' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedId === 'lexicon-json' ? 'Copied JSON' : 'Copy Lexicon JSON'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  'uor-ste1-lexicon.json',
                  JSON.stringify(
                    {
                      id: lexicon.id,
                      version: lexicon.version,
                      kappa_lexicon: lexicon.kappa_lexicon,
                      bannedContractVerbs: Array.from(lexicon.bannedContractVerbs),
                      entries: lexicon.entries,
                    },
                    null,
                    2
                  ),
                  'application/json'
                )
              }
              className="prism-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export JSON</span>
            </button>
          </div>
        </div>

        {/* Banned Verbs Callout */}
        <div className="border-b border-[var(--line)] bg-[var(--surface-muted)] px-5 py-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 font-semibold text-[var(--status-err-ink)]">
            <AlertTriangle className="h-3.5 w-3.5" />
            Banned Contract Verbs (Rank 12):
          </span>
          {Array.from(lexicon.bannedContractVerbs).map((verb) => (
            <span
              key={verb}
              className="prism-badge-err rounded border border-[var(--line)] px-1.5 py-0.5 font-mono font-semibold"
            >
              {verb}
            </span>
          ))}
        </div>

        {/* Filter Bar */}
        <div className="flex flex-col gap-3 border-b border-[var(--line)] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--quiet)]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search full UOR-STE1 lexicon..."
              aria-label="Search full UOR-STE1 lexicon"
              className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-muted)] pl-8 pr-3 text-xs text-[var(--ink)] focus:bg-[var(--surface)]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--surface-muted)] p-1">
            {POS_FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                onClick={() => setPosFilter(f.value)}
                className={`rounded px-2.5 py-1 text-xs font-medium ${
                  posFilter === f.value
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'text-[var(--quiet)] hover:text-[var(--ink)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="max-h-96 overflow-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 border-b border-[var(--line)] bg-[var(--surface-muted)] text-[var(--quiet)]">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Stem / Token</th>
                <th className="px-4 py-2.5 font-semibold">Part of Speech</th>
                <th className="px-4 py-2.5 font-semibold">Glossary Pack</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {filteredLexicon.map((entry, idx) => (
                <tr key={`${entry.stem}-${entry.pos}-${idx}`} className="hover:bg-[var(--surface-muted)]">
                  <td className="px-4 py-2 font-mono font-medium text-[var(--ink)]">{entry.stem}</td>
                  <td className="px-4 py-2 text-[var(--quiet)]">{entry.pos}</td>
                  <td className="px-4 py-2 font-mono text-[var(--quiet)]">{entry.pack}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Prism Integration Tools + AI Skill & MCP Setup */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Prism Console Integration Tooling */}
        <section className="prism-card flex min-w-0 flex-col lg:col-span-6 p-5 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                Prism Console Integration Tools (uor://uor/ste1)
              </h2>
              <p className="text-xs text-[var(--quiet)]">
                Export <code className="font-mono">policy.json</code> and MCP server bindings for{' '}
                <code className="font-mono">https://prism.uor.foundation/</code>.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  void copyWithFeedback('prism-policy', JSON.stringify(prismPolicyArtifact, null, 2))
                }
                className="prism-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs"
              >
                {copiedId === 'prism-policy' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedId === 'prism-policy' ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    'uor-ste1-prism-policy.json',
                    JSON.stringify(prismPolicyArtifact, null, 2),
                    'application/json'
                  )
                }
                className="prism-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                <span>policy.json</span>
              </button>
            </div>
          </div>

          <pre className="max-h-64 max-w-full flex-1 overflow-auto rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-muted)] p-3.5 font-mono text-xs text-[var(--ink)]">
            {JSON.stringify(prismPolicyArtifact, null, 2)}
          </pre>

          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--ink)]">
                MCP Harness Registration Config (mcp.streamable-http.v1)
              </span>
              <button
                type="button"
                onClick={() =>
                  void copyWithFeedback('mcp-config', JSON.stringify(mcpHarnessConfig, null, 2))
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
              >
                {copiedId === 'mcp-config' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedId === 'mcp-config' ? 'Copied Config' : 'Copy MCP Config'}</span>
              </button>
            </div>
            <pre className="max-h-48 max-w-full overflow-auto rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-muted)] p-3.5 font-mono text-xs text-[var(--ink)]">
              {JSON.stringify(mcpHarnessConfig, null, 2)}
            </pre>
          </div>
        </section>

        {/* AI Skill SKILL.md for Using UOR-STE1 */}
        <section className="prism-card flex min-w-0 flex-col lg:col-span-6 p-5 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                AI Agent Skill (SKILL.md) &amp; Webtool Endpoints
              </h2>
              <p className="text-xs text-[var(--quiet)]">
                Served live at <code className="font-mono">GET /api/ste1/skill.md</code> and MCP
                resource <code className="font-mono">uor://uor/ste1/skill</code>.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void copyWithFeedback('skill-md', skillMarkdown)}
                className="prism-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs"
              >
                {copiedId === 'skill-md' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedId === 'skill-md' ? 'Copied' : 'Copy SKILL.md'}</span>
              </button>
              <button
                type="button"
                onClick={() => downloadTextFile('SKILL.md', skillMarkdown, 'text/markdown')}
                className="prism-btn-primary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download SKILL.md</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--quiet)]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent)]" />
            <span>
              Includes pinned lexicon ({lexicon.entries.length} stems), banned verbs, rank 0–13 rules,
              and <code className="font-mono">validate_ste1_clause</code> MCP usage.
            </span>
          </div>

          <pre
            data-testid="ste1-skill-preview"
            className="max-h-[430px] max-w-full flex-1 overflow-auto rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-muted)] p-3.5 font-mono text-xs leading-relaxed text-[var(--ink)] whitespace-pre-wrap break-words"
          >
            {skillMarkdown}
          </pre>
        </section>
      </div>
    </div>
  );
}
