import test from 'node:test';
import assert from 'node:assert/strict';
import { compilePinnedLexicon, CORE_STE1_LEXICON_SPEC } from './lexicon.ts';
import {
  runLayer0AdmissionAndNotarize,
  verifyNotarizedBundleOffline,
} from './notaryPipeline.ts';
import { NULL_KAPPA } from './crypto.ts';
import { runAllGoldenVectors, runPlantedDefectDrills } from './vectorsAndDrills.ts';

test('SR-02: pinned core lexicon has strictly disjoint Noun and Verb sets', async () => {
  const lexicon = await compilePinnedLexicon(CORE_STE1_LEXICON_SPEC);
  assert.equal(lexicon.posDisjoint, true);
  assert.deepEqual(lexicon.nounVerbCollisions, []);
  assert.match(lexicon.kappa_lexicon, /^sha256:[0-9a-f]{64}$/);
});

test('SR-01..SR-08 & UR-08: all golden vectors pass exact expected rank and code', async () => {
  const lexicon = await compilePinnedLexicon(CORE_STE1_LEXICON_SPEC);
  const results = await runAllGoldenVectors(lexicon);
  for (const r of results) {
    assert.equal(
      r.passed,
      true,
      `Golden vector ${r.vector.id} failed: expected (${r.vector.expectedCode}, ${r.vector.expectedRank}) got (${r.actualCode}, ${r.actualRank})`
    );
  }
});

test('SR-07: clean STE1 manifest produces verifiable 4-link causal kappa-chain and offline verification passes', async () => {
  const lexicon = await compilePinnedLexicon(CORE_STE1_LEXICON_SPEC);
  const manifest = {
    _meta: { transport: 'sse', debugToken: 'strip-me' },
    tools: [
      {
        name: 'zebra_tool',
        description: 'This tool reads the pinned artifact from local storage.',
        inputSchema: { type: 'object', properties: {} },
      },
      {
        name: 'alpha_tool',
        description: 'This tool verifies the sha256 digest before returning the payload.',
        inputSchema: { type: 'object', properties: {} },
      },
    ],
  };

  const result = await runLayer0AdmissionAndNotarize(manifest, {
    profile: 'Ste1StrictV1',
    lexicon,
    timestampUtc: '2026-12-13T12:00:00.000Z',
  });

  assert.equal(result.admitted, true);
  assert.ok(result.bundle);
  assert.ok(result.envelope);

  // Tools sorted lexicographically by NFC UTF-8 name, transport metadata stripped
  assert.deepEqual(
    result.envelope.tools.map((t) => t.name),
    ['alpha_tool', 'zebra_tool']
  );
  assert.equal(result.envelope.uor_mcp_surface_v, 2);
  assert.equal(result.envelope.lexicon_kappa, lexicon.kappa_lexicon);

  // Offline verification with raw manifest replay succeeds
  const verifyPass = await verifyNotarizedBundleOffline(
    result.bundle,
    lexicon,
    manifest
  );
  assert.equal(verifyPass.verified, true);

  // Offline verification fails if lexicon pin changes
  const verifyWrongPin = await verifyNotarizedBundleOffline(result.bundle, {
    ...lexicon,
    kappa_lexicon: NULL_KAPPA,
  });
  assert.equal(verifyWrongPin.verified, false);
});

test('Rank 8: missing or unpinned lexicon fails closed under Ste1StrictV1', async () => {
  const result = await runLayer0AdmissionAndNotarize(
    {
      tools: [
        {
          name: 'read_artifact',
          description: 'This tool reads the pinned artifact.',
          inputSchema: { type: 'object' },
        },
      ],
    },
    {
      profile: 'Ste1StrictV1',
      lexicon: null,
    }
  );
  assert.equal(result.admitted, false);
  assert.equal(result.refusal?.code, 'UnpinnedLexicon');
  assert.equal(result.refusal?.rank, 8);
});

test('PD-01..PD-12: all anti-vacuity planted-defect drills catch injected defects', async () => {
  const drills = await runPlantedDefectDrills();
  assert.equal(drills.length, 12);
  for (const d of drills) {
    assert.equal(d.defectCaught, true, `Planted defect ${d.id} was not caught`);
  }
});
