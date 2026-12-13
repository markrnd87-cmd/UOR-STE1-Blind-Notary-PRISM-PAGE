import {
  base64ToBytes,
  type EphemeralNotaryKeypair,
  generateNotaryKeypair,
  jcsCanonicalize,
  jcsKappa,
  NULL_KAPPA,
  signDssePayload,
  utf8Encode,
  verifyDsseEnvelope,
} from './crypto.ts';
import { evaluateStage0bText } from './steGate.ts';
import type {
  AdmissionPipelineResult,
  AdmissionProfile,
  BlindRefusal,
  CanonicalTool,
  FourLinkKappaChain,
  HostEffectRecord,
  InTotoStatementV1,
  KappaLabel,
  NotarizedLayer0Bundle,
  PinnedLexiconBundle,
  RawMcpManifest,
  SurfaceEnvelopeV2,
} from './types.ts';
import { evaluateStage0aText, validateUtf8Bytes } from './unicodeGate.ts';

function compareUtf8Bytes(a: string, b: string): number {
  const bytesA = utf8Encode(a);
  const bytesB = utf8Encode(b);
  const minLen = Math.min(bytesA.length, bytesB.length);
  for (let i = 0; i < minLen; i++) {
    if (bytesA[i] !== bytesB[i]) return bytesA[i] - bytesB[i];
  }
  return bytesA.length - bytesB.length;
}

function makeEffect(
  index: number,
  effect: HostEffectRecord['effect'],
  profile: AdmissionProfile,
  kappa_lexicon: KappaLabel,
  kappa_manifest: KappaLabel,
  reasonCode: HostEffectRecord['reasonCode'],
  rank: number | null,
  timestampUtc: string
): HostEffectRecord {
  return {
    id: `eff-${index.toString().padStart(2, '0')}`,
    effect,
    profile,
    kappa_lexicon,
    kappa_manifest,
    reasonCode,
    rank,
    payload: 'Redacted::Withheld',
    timestampUtc,
  };
}

export interface PipelineOptions {
  readonly profile: AdmissionProfile;
  readonly lexicon: PinnedLexiconBundle | null;
  readonly keypair?: EphemeralNotaryKeypair;
  readonly rawUtf8Bytes?: Uint8Array;
  readonly treeSize?: number;
  readonly timestampUtc?: string;
}

/**
 * Unified Layer-0 Operation:
 * Stage-0a (Unicode 17.0.0) -> Stage-0b (STE1) -> Stage-1/2 (SurfaceEnvelopeV2) -> Stage-3 (4-Link DSSE Receipt).
 * Fails closed at the lowest refusal rank and never leaks raw prose into HostEffect records.
 */
export async function runLayer0AdmissionAndNotarize(
  manifest: RawMcpManifest,
  options: PipelineOptions
): Promise<AdmissionPipelineResult> {
  const { profile, lexicon } = options;
  const timestampUtc = options.timestampUtc ?? new Date().toISOString();
  const lexiconKappa: KappaLabel =
    profile === 'UnicodeStrictV1'
      ? NULL_KAPPA
      : lexicon?.kappa_lexicon ?? NULL_KAPPA;

  const hostEffects: HostEffectRecord[] = [];

  // Optional raw-byte UTF-8 check (Rank 0: NotUtf8)
  if (options.rawUtf8Bytes) {
    const byteRefusal = validateUtf8Bytes(options.rawUtf8Bytes);
    if (byteRefusal) {
      hostEffects.push(
        makeEffect(
          1,
          'E2_RefuseStage0a',
          profile,
          lexiconKappa,
          NULL_KAPPA,
          byteRefusal.code,
          byteRefusal.rank,
          timestampUtc
        )
      );
      hostEffects.push(
        makeEffect(
          2,
          'E7_EmitTelemetry',
          profile,
          lexiconKappa,
          NULL_KAPPA,
          byteRefusal.code,
          byteRefusal.rank,
          timestampUtc
        )
      );
      return {
        admitted: false,
        profile,
        refusal: byteRefusal,
        stage0aPassed: false,
        stage0bPassed: false,
        kappa_lexicon: lexiconKappa,
        kappa_manifest: NULL_KAPPA,
        toolCount: manifest.tools.length,
        hostEffects,
      };
    }
  }

  // Stage-0a across ALL tools before Stage-0b (UR-08 + SR-06)
  let lowestStage0a: BlindRefusal | null = null;
  for (const tool of manifest.tools) {
    const schemaStr = JSON.stringify(tool.inputSchema ?? {});
    const candidates = [
      evaluateStage0aText(tool.name, profile),
      evaluateStage0aText(tool.description, profile),
      evaluateStage0aText(schemaStr, profile),
    ];
    for (const r of candidates) {
      if (r && (!lowestStage0a || r.rank < lowestStage0a.rank)) {
        lowestStage0a = r;
      }
    }
  }

  if (lowestStage0a) {
    hostEffects.push(
      makeEffect(
        1,
        'E2_RefuseStage0a',
        profile,
        lexiconKappa,
        NULL_KAPPA,
        lowestStage0a.code,
        lowestStage0a.rank,
        timestampUtc
      ),
      makeEffect(
        2,
        'E7_EmitTelemetry',
        profile,
        lexiconKappa,
        NULL_KAPPA,
        lowestStage0a.code,
        lowestStage0a.rank,
        timestampUtc
      )
    );
    return {
      admitted: false,
      profile,
      refusal: lowestStage0a,
      stage0aPassed: false,
      stage0bPassed: false,
      kappa_lexicon: lexiconKappa,
      kappa_manifest: NULL_KAPPA,
      toolCount: manifest.tools.length,
      hostEffects,
    };
  }

  // Stage-0b STE1 Lexical Gate across ALL tools (Ranks 8–13)
  let lowestStage0b: BlindRefusal | null = null;
  if (profile !== 'UnicodeStrictV1') {
    for (const tool of manifest.tools) {
      const evalResult = evaluateStage0bText(tool.description, profile, lexicon);
      if (evalResult.refusal) {
        if (!lowestStage0b || evalResult.refusal.rank < lowestStage0b.rank) {
          lowestStage0b = evalResult.refusal;
        }
      }
    }
    // Also enforce pinned lexicon check even if tools[] is empty
    if (manifest.tools.length === 0) {
      const emptyCheck = evaluateStage0bText('this tool reads state', profile, lexicon);
      if (emptyCheck.refusal) {
        lowestStage0b = emptyCheck.refusal;
      }
    }
  }

  if (lowestStage0b) {
    hostEffects.push(
      makeEffect(
        1,
        'E3_RefuseStage0b',
        profile,
        lexiconKappa,
        NULL_KAPPA,
        lowestStage0b.code,
        lowestStage0b.rank,
        timestampUtc
      ),
      makeEffect(
        2,
        'E7_EmitTelemetry',
        profile,
        lexiconKappa,
        NULL_KAPPA,
        lowestStage0b.code,
        lowestStage0b.rank,
        timestampUtc
      )
    );
    return {
      admitted: false,
      profile,
      refusal: lowestStage0b,
      stage0aPassed: true,
      stage0bPassed: false,
      kappa_lexicon: lexiconKappa,
      kappa_manifest: NULL_KAPPA,
      toolCount: manifest.tools.length,
      hostEffects,
    };
  }

  // Stage-1/2: Strip transport metadata, sort by NFC UTF-8 name, embed lexicon_kappa
  const canonicalTools: CanonicalTool[] = [...manifest.tools]
    .map((t) => {
      const base: CanonicalTool = {
        name: t.name.normalize('NFC'),
        description: t.description.normalize('NFC'),
        inputSchema: t.inputSchema ?? { type: 'object', properties: {} },
        ...(t.outputSchema ? { outputSchema: t.outputSchema } : {}),
      };
      return base;
    })
    .sort((a, b) => compareUtf8Bytes(a.name, b.name));

  const envelope: SurfaceEnvelopeV2 = {
    uor_mcp_surface_v: 2,
    admission_profile: profile,
    lexicon_kappa: lexiconKappa,
    tools: canonicalTools,
  };

  const kappa_manifest = await jcsKappa(envelope);

  hostEffects.push(
    makeEffect(
      1,
      'E1_AdmitSurface',
      profile,
      lexiconKappa,
      kappa_manifest,
      'Admitted',
      null,
      timestampUtc
    ),
    makeEffect(
      2,
      'E4_ProjectEnvelope',
      profile,
      lexiconKappa,
      kappa_manifest,
      'Admitted',
      null,
      timestampUtc
    )
  );

  // Stage-3: 4-Link Causal Kappa-Chain & DSSE PAE Blind Attestation
  const statement: InTotoStatementV1 = {
    _type: 'https://in-toto.io/Statement/v1',
    subject: [
      {
        name: 'uor:mcp:surface_envelope_v2',
        digest: { sha256: kappa_manifest.slice(7) },
      },
      {
        name: 'uor:ste1:lexicon_bundle',
        digest: { sha256: lexiconKappa.slice(7) },
      },
    ],
    predicateType: 'https://uor.foundation/notary/layer0-admission/v2',
    predicate: {
      uor_mcp_surface_v: 2,
      admission_profile: profile,
      lexicon_kappa: lexiconKappa,
      tool_count: canonicalTools.length,
      tool_names: canonicalTools.map((t) => t.name),
      stage0a_status: 'Admitted',
      stage0b_status:
        profile === 'UnicodeStrictV1' ? 'Bypassed_UnicodeStrictV1' : 'Admitted',
      notarized_at: timestampUtc,
    },
  };

  const kappa_invocation = await jcsKappa(statement);
  const keypair = options.keypair ?? (await generateNotaryKeypair());
  const dsse = await signDssePayload(
    'application/vnd.in-toto+json',
    jcsCanonicalize(statement),
    keypair
  );
  const kappa_receipt = await jcsKappa(dsse);

  const chain: FourLinkKappaChain = {
    kappa_lexicon: lexiconKappa,
    kappa_manifest,
    kappa_invocation,
    kappa_receipt,
  };

  const bundle: NotarizedLayer0Bundle = {
    envelope,
    chain,
    statement,
    dsse,
    checkpoint: {
      origin: 'uor.foundation/layer0/blind-notary/v2',
      treeSize: options.treeSize ?? 1,
      rootHash: kappa_receipt,
      timestampUtc,
    },
    algorithm: keypair.algorithm,
    publicKeyJwk: keypair.publicKeyJwk,
  };

  hostEffects.push(
    makeEffect(
      3,
      'E5_MintDsseReceipt',
      profile,
      lexiconKappa,
      kappa_manifest,
      'Admitted',
      null,
      timestampUtc
    ),
    makeEffect(
      4,
      'E7_EmitTelemetry',
      profile,
      lexiconKappa,
      kappa_manifest,
      'Admitted',
      null,
      timestampUtc
    )
  );

  return {
    admitted: true,
    profile,
    stage0aPassed: true,
    stage0bPassed: true,
    kappa_lexicon: lexiconKappa,
    kappa_manifest,
    toolCount: canonicalTools.length,
    envelope,
    hostEffects,
    bundle,
  };
}

export interface OfflineVerificationCheck {
  readonly id: string;
  readonly label: string;
  readonly passed: boolean;
  readonly detail: string;
}

export interface OfflineVerificationResult {
  readonly verified: boolean;
  readonly checks: readonly OfflineVerificationCheck[];
  readonly failureReason?: string;
}

/**
 * 100% Offline Verifier (Step 3 of merged plan):
 * Verifies DSSE PAE signature, 4-link causal kappa-chain, lexicon pin match,
 * and (when rawManifest is supplied) re-runs Stage-0a & Stage-0b locally.
 */
export async function verifyNotarizedBundleOffline(
  bundle: NotarizedLayer0Bundle,
  pinnedLexicon: PinnedLexiconBundle | null,
  rawManifest?: RawMcpManifest
): Promise<OfflineVerificationResult> {
  const checks: OfflineVerificationCheck[] = [];

  // 1. DSSE signature verification
  let sigValid = false;
  try {
    sigValid = await verifyDsseEnvelope(
      bundle.dsse,
      bundle.algorithm,
      bundle.publicKeyJwk
    );
  } catch {
    sigValid = false;
  }
  checks.push({
    id: 'CHK-DSSE-SIG',
    label: `DSSE v1 PAE signature (${bundle.algorithm})`,
    passed: sigValid,
    detail: sigValid
      ? `Verified against keyid ${bundle.dsse.signatures[0]?.keyid.slice(0, 22)}...`
      : 'Cryptographic signature verification failed',
  });

  // 2. Decode DSSE payload and verify in-toto v1 statement digest (Link 3)
  let decodedStatement: InTotoStatementV1 | null = null;
  try {
    const payloadText = new TextDecoder().decode(base64ToBytes(bundle.dsse.payload));
    decodedStatement = JSON.parse(payloadText) as InTotoStatementV1;
  } catch {
    decodedStatement = null;
  }
  const computedInvocation = decodedStatement
    ? await jcsKappa(decodedStatement)
    : NULL_KAPPA;
  const link3Valid =
    decodedStatement !== null &&
    decodedStatement._type === 'https://in-toto.io/Statement/v1' &&
    decodedStatement.predicate?.uor_mcp_surface_v === 2 &&
    computedInvocation === bundle.chain.kappa_invocation;
  checks.push({
    id: 'CHK-LINK3-INVOCATION',
    label: 'Link 3: in-toto v1 statement JCS digest',
    passed: link3Valid,
    detail: link3Valid
      ? bundle.chain.kappa_invocation
      : 'Statement payload does not match kappa_invocation',
  });

  // 3. Link 4: Receipt & C2SP Checkpoint rootHash
  const computedReceipt = await jcsKappa(bundle.dsse);
  const link4Valid =
    computedReceipt === bundle.chain.kappa_receipt &&
    bundle.checkpoint.rootHash === bundle.chain.kappa_receipt;
  checks.push({
    id: 'CHK-LINK4-RECEIPT',
    label: 'Link 4: DSSE receipt & C2SP checkpoint root',
    passed: link4Valid,
    detail: link4Valid
      ? bundle.chain.kappa_receipt
      : 'Checkpoint rootHash diverged from DSSE receipt digest',
  });

  // 4. Link 2: SurfaceEnvelope v2 JCS digest
  const computedManifest = await jcsKappa(bundle.envelope);
  const subjectManifestHex = decodedStatement?.subject?.find(
    (s) => s.name === 'uor:mcp:surface_envelope_v2'
  )?.digest?.sha256;
  const link2Valid =
    bundle.envelope.uor_mcp_surface_v === 2 &&
    computedManifest === bundle.chain.kappa_manifest &&
    subjectManifestHex === computedManifest.slice(7);
  checks.push({
    id: 'CHK-LINK2-MANIFEST',
    label: 'Link 2: SurfaceEnvelope v2 JCS commitment',
    passed: link2Valid,
    detail: link2Valid
      ? bundle.chain.kappa_manifest
      : 'Envelope JCS digest mismatch against in-toto subject',
  });

  // 5. Link 1: Lexicon pin binding
  const expectedLexKappa =
    bundle.envelope.admission_profile === 'UnicodeStrictV1'
      ? NULL_KAPPA
      : pinnedLexicon?.kappa_lexicon ?? NULL_KAPPA;
  const subjectLexHex = decodedStatement?.subject?.find(
    (s) => s.name === 'uor:ste1:lexicon_bundle'
  )?.digest?.sha256;
  const link1Valid =
    bundle.envelope.lexicon_kappa === bundle.chain.kappa_lexicon &&
    bundle.envelope.lexicon_kappa === expectedLexKappa &&
    decodedStatement?.predicate?.lexicon_kappa === expectedLexKappa &&
    subjectLexHex === expectedLexKappa.slice(7);
  checks.push({
    id: 'CHK-LINK1-LEXICON',
    label: 'Link 1: Pinned lexicon_kappa lockfile binding',
    passed: link1Valid,
    detail: link1Valid
      ? expectedLexKappa
      : `Lexicon mismatch (expected ${expectedLexKappa.slice(0, 22)}...)`,
  });

  // 6. Optional raw manifest re-admission (Stage-0a + Stage-0b offline replay)
  if (rawManifest) {
    const replay = await runLayer0AdmissionAndNotarize(rawManifest, {
      profile: bundle.envelope.admission_profile,
      lexicon: pinnedLexicon,
      timestampUtc: bundle.checkpoint.timestampUtc,
    });
    const replayValid =
      replay.admitted && replay.kappa_manifest === bundle.chain.kappa_manifest;
    checks.push({
      id: 'CHK-OFFLINE-READMISSION',
      label: 'Offline Stage-0a + Stage-0b replay on raw manifest',
      passed: replayValid,
      detail: replayValid
        ? 'Raw manifest passed Stage-0a/0b and projected identical kappa_manifest'
        : replay.refusal
          ? `Refused at ${replay.refusal.stage} Rank ${replay.refusal.rank} (${replay.refusal.code})`
          : 'Re-projected kappa_manifest diverged from notarized receipt',
    });
  }

  const verified = checks.every((c) => c.passed);
  const firstFailed = checks.find((c) => !c.passed);

  return {
    verified,
    checks,
    failureReason: firstFailed?.detail,
  };
}
