import { jcsKappa } from './crypto.ts';
import type { LexemeEntry, PinnedLexiconBundle, PinnedLexiconSpec, PosTag } from './types.ts';

function entry(
  stem: string,
  pos: PosTag,
  pack: 'uor.ste1.core' | 'uor.mcp.domain' = 'uor.ste1.core'
): LexemeEntry {
  return { stem, pos, pack };
}

/**
 * Pinned UOR-STE1 Core + MCP Layer-0 Domain Lexicon.
 * Strictly disjoint Noun and Verb stem sets (`SR-02`).
 * Ambiguous modal/contract verbs (`ensure`, `should`, `may`, `might`, `could`, `would`, `ought`)
 * are excluded from approved verbs and explicitly listed in `bannedContractVerbs` (`SR-04`).
 */
export const CORE_STE1_LEXICON_SPEC: PinnedLexiconSpec = {
  id: 'uor.ste1.core+mcp.layer0',
  version: '1.2.0',
  bannedContractVerbs: [
    'ensure',
    'ensures',
    'ensured',
    'ensuring',
    'should',
    'may',
    'might',
    'could',
    'would',
    'ought',
  ],
  entries: [
    // Function words (closed set)
    entry('this', 'functionWord'),
    entry('that', 'functionWord'),
    entry('the', 'functionWord'),
    entry('a', 'functionWord'),
    entry('an', 'functionWord'),
    entry('it', 'functionWord'),
    entry('from', 'functionWord'),
    entry('to', 'functionWord'),
    entry('in', 'functionWord'),
    entry('into', 'functionWord'),
    entry('on', 'functionWord'),
    entry('by', 'functionWord'),
    entry('before', 'functionWord'),
    entry('after', 'functionWord'),
    entry('with', 'functionWord'),
    entry('without', 'functionWord'),
    entry('for', 'functionWord'),
    entry('of', 'functionWord'),
    entry('and', 'functionWord'),
    entry('or', 'functionWord'),
    entry('if', 'functionWord'),
    entry('when', 'functionWord'),
    entry('not', 'functionWord'),
    entry('all', 'functionWord'),
    entry('each', 'functionWord'),
    entry('one', 'functionWord'),
    entry('against', 'functionWord'),
    entry('under', 'functionWord'),
    entry('through', 'functionWord'),
    entry('is', 'functionWord'),
    entry('are', 'functionWord'),
    entry('be', 'functionWord'),

    // Approved Verbs (strictly disjoint from Nouns)
    entry('reads', 'verb'),
    entry('read', 'verb'),
    entry('reading', 'verb'),
    entry('writes', 'verb'),
    entry('write', 'verb'),
    entry('verifies', 'verb'),
    entry('verify', 'verb'),
    entry('verifying', 'verb'),
    entry('verified', 'verb'),
    entry('validates', 'verb'),
    entry('validate', 'verb'),
    entry('computes', 'verb'),
    entry('compute', 'verb'),
    entry('checks', 'verb'),
    entry('check', 'verb'),
    entry('checking', 'verb'),
    entry('requires', 'verb'),
    entry('require', 'verb'),
    entry('guarantees', 'verb'),
    entry('guarantee', 'verb'),
    entry('returns', 'verb'),
    entry('return', 'verb'),
    entry('returning', 'verb'),
    entry('rejects', 'verb'),
    entry('reject', 'verb'),
    entry('refuses', 'verb'),
    entry('refuse', 'verb'),
    entry('admits', 'verb'),
    entry('admit', 'verb'),
    entry('hashes', 'verb'),
    entry('hash', 'verb'),
    entry('signs', 'verb'),
    entry('sign', 'verb'),
    entry('projects', 'verb'),
    entry('project', 'verb'),
    entry('strips', 'verb'),
    entry('strip', 'verb'),
    entry('sorts', 'verb'),
    entry('sort', 'verb'),
    entry('pins', 'verb'),
    entry('pin', 'verb'),
    entry('matches', 'verb'),
    entry('match', 'verb'),
    entry('records', 'verb'),
    entry('record', 'verb'),
    entry('emits', 'verb'),
    entry('emit', 'verb'),
    entry('synchronizes', 'verb'),
    entry('synchronize', 'verb'),
    entry('stores', 'verb'),
    entry('opens', 'verb'),
    entry('lists', 'verb'),
    entry('parses', 'verb'),
    entry('canonicalizes', 'verb'),

    // Approved Nouns (strictly disjoint from Verbs)
    entry('tool', 'noun'),
    entry('tools', 'noun'),
    entry('artifact', 'noun'),
    entry('artifacts', 'noun'),
    entry('storage', 'noun'),
    entry('digest', 'noun'),
    entry('digests', 'noun'),
    entry('payload', 'noun'),
    entry('payloads', 'noun'),
    entry('manifest', 'noun'),
    entry('manifests', 'noun'),
    entry('envelope', 'noun'),
    entry('receipt', 'noun'),
    entry('receipts', 'noun'),
    entry('signature', 'noun'),
    entry('signatures', 'noun'),
    entry('verifier', 'noun'),
    entry('host', 'noun'),
    entry('notary', 'noun'),
    entry('ledger', 'noun'),
    entry('state', 'noun'),
    entry('token', 'noun'),
    entry('tokens', 'noun'),
    entry('caller', 'noun'),
    entry('policy', 'noun'),
    entry('glossary', 'noun'),
    entry('lexicon', 'noun'),
    entry('clause', 'noun'),
    entry('clauses', 'noun'),
    entry('entry', 'noun'),
    entry('entries', 'noun'),
    entry('checkpoint', 'noun'),
    entry('metadata', 'noun'),
    entry('schema', 'noun'),
    entry('input', 'noun'),
    entry('output', 'noun'),
    entry('chain', 'noun'),
    entry('boundary', 'noun'),
    entry('description', 'noun'),
    entry('descriptions', 'noun'),
    entry('name', 'noun'),
    entry('names', 'noun'),
    entry('key', 'noun'),
    entry('keys', 'noun'),
    entry('record_id', 'noun', 'uor.mcp.domain'),
    entry('integrity', 'noun'),
    entry('profile', 'noun'),
    entry('snapshot', 'noun'),
    entry('path', 'noun'),
    entry('file', 'noun'),
    entry('files', 'noun'),
    entry('directory', 'noun'),
    entry('server', 'noun'),
    entry('client', 'noun'),
    entry('user', 'noun'),
    entry('request', 'noun'),
    entry('response', 'noun'),
    entry('error', 'noun'),
    entry('code', 'noun'),
    entry('result', 'noun'),

    // Approved Adjectives
    entry('pinned', 'adjective'),
    entry('local', 'adjective'),
    entry('remote', 'adjective'),
    entry('blind', 'adjective'),
    entry('active', 'adjective'),
    entry('canonical', 'adjective'),
    entry('deterministic', 'adjective'),
    entry('atomic', 'adjective'),
    entry('closed', 'adjective'),
    entry('offline', 'adjective'),
    entry('valid', 'adjective'),
    entry('invalid', 'adjective'),
    entry('raw', 'adjective'),
    entry('clean', 'adjective'),
    entry('redacted', 'adjective'),
    entry('causal', 'adjective'),
    entry('empty', 'adjective'),
    entry('strict', 'adjective'),
    entry('signed', 'adjective'),

    // Approved Adverbs
    entry('only', 'adverb'),
    entry('locally', 'adverb'),
    entry('strictly', 'adverb'),
    entry('deterministically', 'adverb'),
    entry('offline', 'adverb'),

    // Hyphenated / Domain Technical Names (`uor.mcp.domain`)
    entry('content-addressed', 'technicalName', 'uor.mcp.domain'),
    entry('sha256', 'technicalName', 'uor.mcp.domain'),
    entry('uor-addr', 'technicalName', 'uor.mcp.domain'),
    entry('in-toto', 'technicalName', 'uor.mcp.domain'),
    entry('dsse', 'technicalName', 'uor.mcp.domain'),
    entry('jcs', 'technicalName', 'uor.mcp.domain'),
    entry('nfc', 'technicalName', 'uor.mcp.domain'),
    entry('utf-8', 'technicalName', 'uor.mcp.domain'),
    entry('kappa-label', 'technicalName', 'uor.mcp.domain'),
    entry('layer-0', 'technicalName', 'uor.mcp.domain'),
    entry('ste1', 'technicalName', 'uor.mcp.domain'),
    entry('mcp', 'technicalName', 'uor.mcp.domain'),
    entry('json', 'technicalName', 'uor.mcp.domain'),
  ],
};

export async function compilePinnedLexicon(
  spec: PinnedLexiconSpec = CORE_STE1_LEXICON_SPEC
): Promise<PinnedLexiconBundle> {
  const nouns = new Set<string>();
  const verbs = new Set<string>();
  const adjectives = new Set<string>();
  const adverbs = new Set<string>();
  const functionWords = new Set<string>();
  const technicalNames = new Set<string>();

  for (const item of spec.entries) {
    const stem = item.stem.toLowerCase();
    switch (item.pos) {
      case 'noun':
        nouns.add(stem);
        break;
      case 'verb':
        verbs.add(stem);
        break;
      case 'adjective':
        adjectives.add(stem);
        break;
      case 'adverb':
        adverbs.add(stem);
        break;
      case 'functionWord':
        functionWords.add(stem);
        break;
      case 'technicalName':
        technicalNames.add(stem);
        break;
    }
  }

  const collisions: string[] = [];
  for (const n of nouns) {
    if (verbs.has(n)) {
      collisions.push(n);
    }
  }
  collisions.sort();

  const sortedEntries = [...spec.entries].sort((a, b) =>
    a.stem === b.stem ? a.pos.localeCompare(b.pos) : a.stem.localeCompare(b.stem)
  );
  const sortedBanned = [...spec.bannedContractVerbs].sort();

  const kappa_lexicon = await jcsKappa({
    id: spec.id,
    version: spec.version,
    entries: sortedEntries,
    bannedContractVerbs: sortedBanned,
  });

  return {
    id: spec.id,
    version: spec.version,
    kappa_lexicon,
    entries: sortedEntries,
    nouns,
    verbs,
    adjectives,
    adverbs,
    functionWords,
    technicalNames,
    bannedContractVerbs: new Set(sortedBanned.map((v) => v.toLowerCase())),
    posDisjoint: collisions.length === 0,
    nounVerbCollisions: collisions,
  };
}
