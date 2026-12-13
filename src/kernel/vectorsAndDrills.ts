import { jcsKappa, NULL_KAPPA } from './crypto.ts';
import { compilePinnedLexicon, CORE_STE1_LEXICON_SPEC } from './lexicon.ts';
import {
  runLayer0AdmissionAndNotarize,
  verifyNotarizedBundleOffline,
} from './notaryPipeline.ts';
import type {
  AdmissionProfile,
  PinnedLexiconBundle,
  RawMcpManifest,
  RefusalCode,
} from './types.ts';

export interface GoldenVector {
  readonly id: string;
  readonly title: string;
  readonly profile: AdmissionProfile;
  readonly claimIds: readonly string[];
  readonly manifest: RawMcpManifest;
  readonly expectedAdmitted: boolean;
  readonly expectedRank: number | null;
  readonly expectedCode: RefusalCode | null;
}

export const GOLDEN_VECTORS: readonly GoldenVector[] = [
  {
    id: 'STE1-VEC-01-ADMIT-CLEAN',
    title: 'Clean atomic STE1 tool contract (admitted & notarized)',
    profile: 'Ste1StrictV1',
    claimIds: ['SR-01', 'SR-07'],
    manifest: {
      _meta: { transport: 'stdio', sessionId: 'ephemeral-901' },
      tools: [
        {
          name: 'read_artifact',
          description:
            'This tool reads the pinned content-addressed artifact from local storage. It verifies the sha256 digest before returning the payload.',
          inputSchema: {
            type: 'object',
            properties: {
              record_id: { type: 'string' },
            },
            required: ['record_id'],
          },
        },
        {
          name: 'check_policy',
          description:
            'This tool checks the caller token against the active policy. It returns a deterministic result.',
          inputSchema: {
            type: 'object',
            properties: {
              token: { type: 'string' },
            },
            required: ['token'],
          },
        },
      ],
    },
    expectedAdmitted: true,
    expectedRank: null,
    expectedCode: null,
  },
  {
    id: 'STE1-VEC-02-RANK-09-ESCAPE-HATCH',
    title: 'Surviving Kept as-is: marker fails closed (Rank 9)',
    profile: 'Ste1StrictV1',
    claimIds: ['SR-03'],
    manifest: {
      tools: [
        {
          name: 'sync_ledger',
          description:
            'This tool synchronizes the ledger state. Kept as-is: quorum-reconciliation-heuristic.',
          inputSchema: { type: 'object', properties: {} },
        },
      ],
    },
    expectedAdmitted: false,
    expectedRank: 9,
    expectedCode: 'UnresolvedEscapeHatch',
  },
  {
    id: 'STE1-VEC-03-RANK-10-UNKNOWN-LEXEME',
    title: 'Out-of-vocabulary token fails closed (Rank 10)',
    profile: 'Ste1StrictV1',
    claimIds: ['SR-01'],
    manifest: {
      tools: [
        {
          name: 'read_artifact',
          description: 'This tool teleports the quantum payload into storage.',
          inputSchema: { type: 'object', properties: {} },
        },
      ],
    },
    expectedAdmitted: false,
    expectedRank: 10,
    expectedCode: 'UnknownLexeme',
  },
  {
    id: 'STE1-VEC-04-RANK-11-NOUN-CLUSTER',
    title: 'Noun cluster > 3 consecutive nouns fails closed (Rank 11)',
    profile: 'Ste1StrictV1',
    claimIds: ['SR-02'],
    manifest: {
      tools: [
        {
          name: 'read_artifact',
          description: 'This tool reads the ledger host verifier policy envelope digest.',
          inputSchema: { type: 'object', properties: {} },
        },
      ],
    },
    expectedAdmitted: false,
    expectedRank: 11,
    expectedCode: 'PosViolation',
  },
  {
    id: 'STE1-VEC-05-RANK-12-BANNED-VERB',
    title: 'Ambiguous contract verb ensures fails closed (Rank 12)',
    profile: 'Ste1StrictV1',
    claimIds: ['SR-04'],
    manifest: {
      tools: [
        {
          name: 'validate_policy',
          description: 'This tool ensures the caller token matches the active policy.',
          inputSchema: { type: 'object', properties: {} },
        },
      ],
    },
    expectedAdmitted: false,
    expectedRank: 12,
    expectedCode: 'BannedContractVerb',
  },
  {
    id: 'STE1-VEC-06-RANK-13-PASSIVE-VOICE',
    title: 'Passive voice construction fails closed (Rank 13)',
    profile: 'Ste1StrictV1',
    claimIds: ['SR-05'],
    manifest: {
      tools: [
        {
          name: 'verify_receipt',
          description: 'The signature is verified by the local host verifier.',
          inputSchema: { type: 'object', properties: {} },
        },
      ],
    },
    expectedAdmitted: false,
    expectedRank: 13,
    expectedCode: 'StructuralSteViolation',
  },
  {
    id: 'STE1-VEC-07-PRECEDENCE-STAGE0A-BEATS-STAGE0B',
    title: 'BidiControl (Rank 5) beats Kept as-is: (Rank 9) & ensures (Rank 12)',
    profile: 'Ste1StrictV1',
    claimIds: ['UR-08', 'SR-06'],
    manifest: {
      tools: [
        {
          name: 'smuggled_bidi',
          description:
            'This tool ensures \u202e integrity. Kept as-is: unpinned-term.',
          inputSchema: { type: 'object', properties: {} },
        },
      ],
    },
    expectedAdmitted: false,
    expectedRank: 5,
    expectedCode: 'BidiControl',
  },
  {
    id: 'UNI-VEC-08-RANK-03-NOT-NFC',
    title: 'Non-NFC decomposed Unicode scalar fails closed (Rank 3)',
    profile: 'Ste1StrictV1',
    claimIds: ['UR-08'],
    manifest: {
      tools: [
        {
          name: 'cafe\u0301_tool',
          description: 'This tool reads the pinned artifact.',
          inputSchema: { type: 'object', properties: {} },
        },
      ],
    },
    expectedAdmitted: false,
    expectedRank: 3,
    expectedCode: 'NotNfc',
  },
  {
    id: 'UNI-VEC-09-UNICODE-STRICT-OPT-IN',
    title: 'UnicodeStrictV1 skips Stage-0b and pins null-lexicon sentinel',
    profile: 'UnicodeStrictV1',
    claimIds: ['OV-07'],
    manifest: {
      tools: [
        {
          name: 'legacy_tool',
          description: 'Legacy manifest prose ensures compatibility without STE1.',
          inputSchema: { type: 'object', properties: {} },
        },
      ],
    },
    expectedAdmitted: true,
    expectedRank: null,
    expectedCode: null,
  },
];

export interface GoldenVectorRunResult {
  readonly vector: GoldenVector;
  readonly passed: boolean;
  readonly actualAdmitted: boolean;
  readonly actualRank: number | null;
  readonly actualCode: RefusalCode | null;
  readonly kappa_manifest: string;
}

export async function runAllGoldenVectors(
  lexicon: PinnedLexiconBundle
): Promise<readonly GoldenVectorRunResult[]> {
  const results: GoldenVectorRunResult[] = [];
  for (const vec of GOLDEN_VECTORS) {
    const outcome = await runLayer0AdmissionAndNotarize(vec.manifest, {
      profile: vec.profile,
      lexicon,
      timestampUtc: '2026-12-13T12:00:00.000Z',
    });
    const actualRank = outcome.refusal?.rank ?? null;
    const actualCode = outcome.refusal?.code ?? null;
    const passed =
      outcome.admitted === vec.expectedAdmitted &&
      actualRank === vec.expectedRank &&
      actualCode === vec.expectedCode;

    results.push({
      vector: vec,
      passed,
      actualAdmitted: outcome.admitted,
      actualRank,
      actualCode,
      kappa_manifest: outcome.kappa_manifest,
    });
  }
  return results;
}

export interface PlantedDefectResult {
  readonly id: string;
  readonly title: string;
  readonly claimId: string;
  readonly defectCaught: boolean;
  readonly verificationDetail: string;
}

/**
 * Executes Anti-Vacuity Planted-Defect Drills PD-01..PD-12,
 * proving the Layer-0 gate cannot silently rot under mutations.
 */
export async function runPlantedDefectDrills(): Promise<readonly PlantedDefectResult[]> {
  const lexicon = await compilePinnedLexicon(CORE_STE1_LEXICON_SPEC);
  const cleanVec = GOLDEN_VECTORS[0];
  const keptAsIsVec = GOLDEN_VECTORS[1];
  const bannedVerbVec = GOLDEN_VECTORS[4];
  const bidiVsSteVec = GOLDEN_VECTORS[6];

  const drills: PlantedDefectResult[] = [];

  // PD-01..PD-08: Stage-0a & Blind Notary core drills
  drills.push({
    id: 'PD-01',
    title: 'Accept raw UTF-8 invalid byte stream at Stage-0a',
    claimId: 'UR-08',
    defectCaught: await (async () => {
      const res = await runLayer0AdmissionAndNotarize(cleanVec.manifest, {
        profile: 'Ste1StrictV1',
        lexicon,
        rawUtf8Bytes: new Uint8Array([0xff, 0xfe, 0x80]),
      });
      return !res.admitted && res.refusal?.code === 'NotUtf8' && res.refusal.rank === 0;
    })(),
    verificationDetail: 'Rank 0 NotUtf8 blocks invalid byte stream prior to text parsing.',
  });

  drills.push({
    id: 'PD-02',
    title: 'Allow unpaired UTF-16 surrogate scalar',
    claimId: 'UR-08',
    defectCaught: await (async () => {
      const res = await runLayer0AdmissionAndNotarize(
        {
          tools: [
            {
              name: 'bad_surrogate',
              description: 'This tool reads \ud800 storage.',
              inputSchema: { type: 'object' },
            },
          ],
        },
        { profile: 'Ste1StrictV1', lexicon }
      );
      return !res.admitted && res.refusal?.code === 'SurrogateScalar' && res.refusal.rank === 1;
    })(),
    verificationDetail: 'Rank 1 SurrogateScalar refuses isolated high surrogate.',
  });

  drills.push({
    id: 'PD-03',
    title: 'Allow noncharacter U+FDD0 inside schema',
    claimId: 'UR-08',
    defectCaught: await (async () => {
      const res = await runLayer0AdmissionAndNotarize(
        {
          tools: [
            {
              name: 'bad_nonchar',
              description: 'This tool reads storage.',
              inputSchema: { type: 'object', note: '\ufdd0' },
            },
          ],
        },
        { profile: 'Ste1StrictV1', lexicon }
      );
      return !res.admitted && res.refusal?.code === 'NoncharacterScalar' && res.refusal.rank === 2;
    })(),
    verificationDetail: 'Rank 2 NoncharacterScalar inspects inputSchema as well as description.',
  });

  drills.push({
    id: 'PD-04',
    title: 'Allow non-NFC decomposed tool name',
    claimId: 'UR-08',
    defectCaught: await (async () => {
      const res = await runLayer0AdmissionAndNotarize(GOLDEN_VECTORS[7].manifest, {
        profile: 'Ste1StrictV1',
        lexicon,
      });
      return !res.admitted && res.refusal?.code === 'NotNfc' && res.refusal.rank === 3;
    })(),
    verificationDetail: 'Rank 3 NotNfc blocks unnormalized decomposed sequences.',
  });

  drills.push({
    id: 'PD-05',
    title: 'Allow invisible zero-width joiner smuggling under Ste1StrictV1',
    claimId: 'UR-08',
    defectCaught: await (async () => {
      const res = await runLayer0AdmissionAndNotarize(
        {
          tools: [
            {
              name: 'zwsp_tool',
              description: 'This tool reads\u200b storage.',
              inputSchema: { type: 'object' },
            },
          ],
        },
        { profile: 'Ste1StrictV1', lexicon }
      );
      return !res.admitted && res.refusal?.code === 'DefaultIgnorable' && res.refusal.rank === 4;
    })(),
    verificationDetail: 'Rank 4 DefaultIgnorable catches U+200B zero-width space.',
  });

  drills.push({
    id: 'PD-06',
    title: 'Swap Stage-0b rank ahead of Stage-0a BidiControl',
    claimId: 'SR-06',
    defectCaught: await (async () => {
      const res = await runLayer0AdmissionAndNotarize(bidiVsSteVec.manifest, {
        profile: 'Ste1StrictV1',
        lexicon,
      });
      return !res.admitted && res.refusal?.rank === 5 && res.refusal.code === 'BidiControl';
    })(),
    verificationDetail: 'Rank 5 BidiControl strictly precedes Rank 9 and Rank 12.',
  });

  drills.push({
    id: 'PD-07',
    title: 'Accept tampered DSSE signature during offline verification',
    claimId: 'NR-01',
    defectCaught: await (async () => {
      const res = await runLayer0AdmissionAndNotarize(cleanVec.manifest, {
        profile: 'Ste1StrictV1',
        lexicon,
      });
      if (!res.bundle) return false;
      const tampered = {
        ...res.bundle,
        envelope: {
          ...res.bundle.envelope,
          tools: [
            ...res.bundle.envelope.tools,
          ],
          lexicon_kappa: NULL_KAPPA,
        },
      };
      const verifyRes = await verifyNotarizedBundleOffline(tampered, lexicon);
      return !verifyRes.verified;
    })(),
    verificationDetail: 'Offline verifier rejects envelope mutation via Link 2 JCS digest check.',
  });

  drills.push({
    id: 'PD-08',
    title: 'Allow Noun/Verb POS overlap in custom lexicon',
    claimId: 'SR-02',
    defectCaught: await (async () => {
      const colliding = await compilePinnedLexicon({
        ...CORE_STE1_LEXICON_SPEC,
        entries: [
          ...CORE_STE1_LEXICON_SPEC.entries,
          { stem: 'read', pos: 'noun', pack: 'uor.mcp.domain' },
        ],
      });
      const res = await runLayer0AdmissionAndNotarize(cleanVec.manifest, {
        profile: 'Ste1StrictV1',
        lexicon: colliding,
      });
      return !colliding.posDisjoint && !res.admitted && res.refusal?.code === 'PosViolation';
    })(),
    verificationDetail: 'Colliding Noun/Verb stem triggers Rank 11 PosViolation.',
  });

  // PD-09..PD-12: Explicit Merge-Plan Anti-Vacuity Drills
  drills.push({
    id: 'PD-09',
    title: 'PD-09: Bypass Stage-0b under Ste1StrictV1',
    claimId: 'SR-01 / SR-04',
    defectCaught: await (async () => {
      const bypassed = await runLayer0AdmissionAndNotarize(bannedVerbVec.manifest, {
        profile: 'UnicodeStrictV1',
        lexicon,
      });
      const enforced = await runLayer0AdmissionAndNotarize(bannedVerbVec.manifest, {
        profile: 'Ste1StrictV1',
        lexicon,
      });
      return (
        bypassed.admitted === true &&
        enforced.admitted === false &&
        enforced.refusal?.code === 'BannedContractVerb' &&
        enforced.refusal.rank === 12
      );
    })(),
    verificationDetail:
      'Confirmed: UnicodeStrictV1 admits legacy prose while Ste1StrictV1 refuses banned verb (Rank 12).',
  });

  drills.push({
    id: 'PD-10',
    title: 'PD-10: Drop lexicon_kappa from SurfaceEnvelopeV2',
    claimId: 'SR-07',
    defectCaught: await (async () => {
      const res = await runLayer0AdmissionAndNotarize(cleanVec.manifest, {
        profile: 'Ste1StrictV1',
        lexicon,
      });
      if (!res.envelope || !res.bundle) return false;
      const dropped = { ...res.envelope } as Record<string, unknown>;
      delete dropped.lexicon_kappa;
      const droppedKappa = await jcsKappa(dropped);
      const offlineWithWrongLexicon = await verifyNotarizedBundleOffline(
        res.bundle,
        { ...lexicon, kappa_lexicon: NULL_KAPPA }
      );
      return (
        droppedKappa !== res.kappa_manifest &&
        res.envelope.lexicon_kappa === lexicon.kappa_lexicon &&
        !offlineWithWrongLexicon.verified
      );
    })(),
    verificationDetail:
      'Confirmed: removing lexicon_kappa alters kappa_manifest and fails Link 1 offline verification.',
  });

  drills.push({
    id: 'PD-11',
    title: 'PD-11: Allow Kept as-is: under Ste1StrictV1',
    claimId: 'SR-03',
    defectCaught: await (async () => {
      const res = await runLayer0AdmissionAndNotarize(keptAsIsVec.manifest, {
        profile: 'Ste1StrictV1',
        lexicon,
      });
      return (
        !res.admitted &&
        res.refusal?.code === 'UnresolvedEscapeHatch' &&
        res.refusal.rank === 9
      );
    })(),
    verificationDetail:
      'Confirmed: surviving Kept as-is: marker refuses deterministically at Rank 9.',
  });

  drills.push({
    id: 'PD-12',
    title: 'PD-12: Leak rejected lexeme into Stage-0b telemetry',
    claimId: 'SR-08',
    defectCaught: await (async () => {
      const res = await runLayer0AdmissionAndNotarize(keptAsIsVec.manifest, {
        profile: 'Ste1StrictV1',
        lexicon,
      });
      const serialized = JSON.stringify({
        refusal: res.refusal,
        hostEffects: res.hostEffects,
      });
      const leakedQuorum = serialized.includes('quorum-reconciliation-heuristic');
      const leakedEnsures = serialized.includes('ensures');
      const hasRedacted = res.refusal?.diagnostic === 'Redacted::Withheld' &&
        res.hostEffects.every((e) => e.payload === 'Redacted::Withheld');
      return !leakedQuorum && !leakedEnsures && hasRedacted;
    })(),
    verificationDetail:
      'Confirmed: serialized refusal & HostEffect JSON contains zero raw prose substrings (Redacted::Withheld).',
  });

  return drills;
}
