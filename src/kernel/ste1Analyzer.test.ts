import test from 'node:test';
import assert from 'node:assert/strict';
import { compilePinnedLexicon, CORE_STE1_LEXICON_SPEC } from './lexicon.ts';
import { analyzeSte1Text } from './ste1Analyzer.ts';

test('STE1 analyzer admits clean active-voice clause within word bounds', async () => {
  const lexicon = await compilePinnedLexicon(CORE_STE1_LEXICON_SPEC);
  const res = analyzeSte1Text(
    'This tool reads the pinned artifact from local storage. It verifies the sha256 digest before returning the payload.',
    'Ste1StrictV1',
    lexicon
  );
  assert.equal(res.admitted, true);
  assert.equal(res.clauses.length, 2);
  assert.deepEqual(res.unknownTokens, []);
  assert.deepEqual(res.bannedVerbsFound, []);
});

test('STE1 analyzer flags banned contract verbs, passive voice, and noun clusters deterministically', async () => {
  const lexicon = await compilePinnedLexicon(CORE_STE1_LEXICON_SPEC);

  const banned = analyzeSte1Text(
    'This tool should verify the digest.',
    'Ste1StrictV1',
    lexicon
  );
  assert.equal(banned.admitted, false);
  assert.equal(banned.stage0b.refusal?.rank, 12);
  assert.deepEqual(banned.bannedVerbsFound, ['should']);

  const passive = analyzeSte1Text(
    'The digest is verified.',
    'Ste1StrictV1',
    lexicon
  );
  assert.equal(passive.admitted, false);
  assert.equal(passive.stage0b.refusal?.rank, 13);
  assert.equal(passive.clauses[0]?.passiveDetected, true);

  const cluster = analyzeSte1Text(
    'Read tool artifact digest payload.',
    'Ste1StrictV1',
    lexicon
  );
  assert.equal(cluster.admitted, false);
  assert.equal(cluster.stage0b.refusal?.rank, 11);
  assert.equal(cluster.clauses[0]?.exceedsNounRun, true);
});
