import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus, RotateCcw, Search } from 'lucide-react';
import type { LexemeEntry, PinnedLexiconBundle, PosTag } from '../kernel/types';

interface PinnedLexiconViewProps {
  lexicon: PinnedLexiconBundle;
  onAddEntry: (entry: LexemeEntry) => void;
  onResetLexicon: () => void;
}

const POS_OPTIONS: { value: PosTag; label: string }[] = [
  { value: 'noun', label: 'Noun' },
  { value: 'verb', label: 'Verb' },
  { value: 'adjective', label: 'Adjective' },
  { value: 'adverb', label: 'Adverb' },
  { value: 'functionWord', label: 'Function Word' },
  { value: 'technicalName', label: 'Technical Name' },
];

export function PinnedLexiconView({
  lexicon,
  onAddEntry,
  onResetLexicon,
}: PinnedLexiconViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [posFilter, setPosFilter] = useState<PosTag | 'all'>('all');
  const [newStem, setNewStem] = useState('');
  const [newPos, setNewPos] = useState<PosTag>('technicalName');

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return lexicon.entries.filter((e) => {
      if (posFilter !== 'all' && e.pos !== posFilter) return false;
      if (q && !e.stem.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [lexicon.entries, posFilter, searchQuery]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newStem.trim().toLowerCase();
    if (!cleaned) return;
    onAddEntry({
      stem: cleaned,
      pos: newPos,
      pack: 'uor.mcp.domain',
    });
    setNewStem('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-[var(--line)] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-[var(--ink)]">
            Pinned Closed Lexicon &amp; POS Disjointness
          </h1>
          <p className="max-w-2xl text-sm text-[var(--quiet)]">
            Content-addressed <code className="font-mono text-xs">uor.ste1.core</code> + domain
            glossary snapshot pinned into <code className="font-mono text-xs">SurfaceEnvelopeV2</code>.
          </p>
        </div>

        <button
          type="button"
          onClick={onResetLexicon}
          className="prism-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs whitespace-nowrap shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset to Pinned Core</span>
        </button>
      </div>

      {/* KPI Row matching Prism Console .kpi-grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="prism-card p-4">
          <p className="text-xs font-semibold text-[var(--quiet)]">Pinned kappa_lexicon (JCS SHA-256)</p>
          <p className="mt-1.5 font-mono text-xs font-semibold text-[var(--ink)] break-all tabular-nums">
            {lexicon.kappa_lexicon}
          </p>
        </div>

        <div className="prism-card p-4">
          <p className="text-xs font-semibold text-[var(--quiet)]">Noun / Verb Disjointness (SR-02)</p>
          <p className="mt-1.5 flex items-center gap-2 text-sm font-semibold">
            {lexicon.posDisjoint ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-[var(--accent)]" />
                <span className="text-[var(--ink)]">100% Disjoint (0 collisions)</span>
              </>
            ) : (
              <>
                <AlertTriangle className="h-4 w-4 text-[var(--status-err-ink)]" />
                <span className="text-[var(--status-err-ink)]">
                  Collision: {lexicon.nounVerbCollisions.join(', ')} (Rank 11)
                </span>
              </>
            )}
          </p>
        </div>

        <div className="prism-card p-4">
          <p className="text-xs font-semibold text-[var(--quiet)]">Banned Contract Verbs (SR-04 · Rank 12)</p>
          <p className="mt-1.5 font-mono text-xs text-[var(--ink)]">
            {Array.from(lexicon.bannedContractVerbs).join(', ')}
          </p>
        </div>
      </div>

      {/* Add Domain Term Form */}
      <form
        onSubmit={handleAdd}
        className="prism-card flex flex-col gap-3 p-4 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label htmlFor="lexeme-stem-input" className="block text-xs font-medium text-[var(--quiet)] mb-1">
            Register Domain Term or Test POS Collision
          </label>
          <input
            id="lexeme-stem-input"
            type="text"
            value={newStem}
            onChange={(e) => setNewStem(e.target.value)}
            placeholder="e.g. quorum-reconciliation-heuristic or read (as Noun to test Rank 11)"
            className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-muted)] px-3 text-xs text-[var(--ink)] focus:bg-[var(--surface)]"
          />
        </div>
        <div className="sm:w-48">
          <label htmlFor="lexeme-pos-select" className="block text-xs font-medium text-[var(--quiet)] mb-1">
            Part of Speech
          </label>
          <select
            id="lexeme-pos-select"
            value={newPos}
            onChange={(e) => setNewPos(e.target.value as PosTag)}
            className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-muted)] px-2.5 text-xs text-[var(--ink)]"
          >
            {POS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          className="prism-btn-primary inline-flex h-9 items-center justify-center gap-1.5 px-4 text-xs whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Pin Term &amp; Rehash</span>
        </button>
      </form>

      {/* Closed Glossary Data Table */}
      <div className="prism-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-[var(--line)] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--quiet)]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter lexicon stems..."
              aria-label="Filter lexicon stems"
              className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-muted)] pl-8 pr-3 text-xs text-[var(--ink)] focus:bg-[var(--surface)]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--surface-muted)] p-1">
            <button
              type="button"
              onClick={() => setPosFilter('all')}
              className={`rounded px-2.5 py-1 text-xs font-medium ${
                posFilter === 'all'
                  ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'text-[var(--quiet)] hover:text-[var(--ink)]'
              }`}
            >
              All ({lexicon.entries.length})
            </button>
            {POS_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => setPosFilter(o.value)}
                className={`rounded px-2.5 py-1 text-xs font-medium ${
                  posFilter === o.value
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'text-[var(--quiet)] hover:text-[var(--ink)]'
                }`}
              >
                {o.label}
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
              {filteredEntries.map((entry, idx) => (
                <tr key={`${entry.stem}-${entry.pos}-${idx}`} className="hover:bg-[var(--surface-muted)]">
                  <td className="px-4 py-2 font-mono font-medium text-[var(--ink)]">{entry.stem}</td>
                  <td className="px-4 py-2 text-[var(--quiet)]">{entry.pos}</td>
                  <td className="px-4 py-2 font-mono text-[var(--quiet)]">{entry.pack}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
