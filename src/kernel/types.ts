export type KappaLabel = `sha256:${string}`;

export type AdmissionProfile =
  | 'UnicodeStrictV1'
  | 'Ste1StrictV1'
  | 'Ste1RgiAwareV1';

export type Stage0aRefusalCode =
  | 'NotUtf8'
  | 'SurrogateScalar'
  | 'NoncharacterScalar'
  | 'NotNfc'
  | 'DefaultIgnorable'
  | 'BidiControl'
  | 'DisallowedVariationSelector'
  | 'ForbiddenControl';

export type Stage0bRefusalCode =
  | 'UnpinnedLexicon'
  | 'UnresolvedEscapeHatch'
  | 'UnknownLexeme'
  | 'PosViolation'
  | 'BannedContractVerb'
  | 'StructuralSteViolation';

export type RefusalCode = Stage0aRefusalCode | Stage0bRefusalCode;

export const REFUSAL_RANKS: Record<RefusalCode, number> = {
  NotUtf8: 0,
  SurrogateScalar: 1,
  NoncharacterScalar: 2,
  NotNfc: 3,
  DefaultIgnorable: 4,
  BidiControl: 5,
  DisallowedVariationSelector: 6,
  ForbiddenControl: 7,
  UnpinnedLexicon: 8,
  UnresolvedEscapeHatch: 9,
  UnknownLexeme: 10,
  PosViolation: 11,
  BannedContractVerb: 12,
  StructuralSteViolation: 13,
};

export type PosTag =
  | 'noun'
  | 'verb'
  | 'adjective'
  | 'adverb'
  | 'functionWord'
  | 'technicalName';

export interface LexemeEntry {
  readonly stem: string;
  readonly pos: PosTag;
  readonly pack: 'uor.ste1.core' | 'uor.mcp.domain';
}

export interface PinnedLexiconSpec {
  readonly id: string;
  readonly version: string;
  readonly entries: readonly LexemeEntry[];
  readonly bannedContractVerbs: readonly string[];
}

export interface PinnedLexiconBundle {
  readonly id: string;
  readonly version: string;
  readonly kappa_lexicon: KappaLabel;
  readonly entries: readonly LexemeEntry[];
  readonly nouns: ReadonlySet<string>;
  readonly verbs: ReadonlySet<string>;
  readonly adjectives: ReadonlySet<string>;
  readonly adverbs: ReadonlySet<string>;
  readonly functionWords: ReadonlySet<string>;
  readonly technicalNames: ReadonlySet<string>;
  readonly bannedContractVerbs: ReadonlySet<string>;
  readonly posDisjoint: boolean;
  readonly nounVerbCollisions: readonly string[];
}

/**
 * Compile-time blind refusal payload (EF-01..06, OB-01..04, SR-08).
 * Never carries raw tool descriptions, offending tokens, or scalar excerpts.
 */
export interface BlindRefusal {
  readonly stage: 'Stage-0a' | 'Stage-0b' | 'Stage-1';
  readonly code: RefusalCode;
  readonly rank: number;
  readonly diagnostic: 'Redacted::Withheld';
}

export interface HostEffectRecord {
  readonly id: string;
  readonly effect:
    | 'E1_AdmitSurface'
    | 'E2_RefuseStage0a'
    | 'E3_RefuseStage0b'
    | 'E4_ProjectEnvelope'
    | 'E5_MintDsseReceipt'
    | 'E6_VerifyOffline'
    | 'E7_EmitTelemetry';
  readonly profile: AdmissionProfile;
  readonly kappa_lexicon: KappaLabel;
  readonly kappa_manifest: KappaLabel;
  readonly reasonCode: RefusalCode | 'Admitted';
  readonly rank: number | null;
  readonly payload: 'Redacted::Withheld';
  readonly timestampUtc: string;
}

export interface RawMcpTool {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: Record<string, unknown>;
  readonly outputSchema?: Record<string, unknown>;
  readonly _meta?: unknown;
  readonly annotations?: unknown;
}

export interface RawMcpManifest {
  readonly tools: readonly RawMcpTool[];
  readonly _meta?: unknown;
  readonly transport?: unknown;
}

export interface CanonicalTool {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: Record<string, unknown>;
  readonly outputSchema?: Record<string, unknown>;
}

export interface SurfaceEnvelopeV2 {
  readonly uor_mcp_surface_v: 2;
  readonly admission_profile: AdmissionProfile;
  readonly lexicon_kappa: KappaLabel;
  readonly tools: readonly CanonicalTool[];
}

export interface FourLinkKappaChain {
  readonly kappa_lexicon: KappaLabel;
  readonly kappa_manifest: KappaLabel;
  readonly kappa_invocation: KappaLabel;
  readonly kappa_receipt: KappaLabel;
}

export interface InTotoSubject {
  readonly name: string;
  readonly digest: {
    readonly sha256: string;
  };
}

export interface InTotoStatementV1 {
  readonly _type: 'https://in-toto.io/Statement/v1';
  readonly subject: readonly InTotoSubject[];
  readonly predicateType: 'https://uor.foundation/notary/layer0-admission/v2';
  readonly predicate: {
    readonly uor_mcp_surface_v: 2;
    readonly admission_profile: AdmissionProfile;
    readonly lexicon_kappa: KappaLabel;
    readonly tool_count: number;
    readonly tool_names: readonly string[];
    readonly stage0a_status: 'Admitted';
    readonly stage0b_status: 'Admitted' | 'Bypassed_UnicodeStrictV1';
    readonly notarized_at: string;
  };
}

export interface DsseSignatureEntry {
  readonly keyid: string;
  readonly sig: string;
}

export interface DsseEnvelope {
  readonly payloadType: 'application/vnd.in-toto+json';
  readonly payload: string; // base64url or base64 encoded JSON
  readonly signatures: readonly DsseSignatureEntry[];
}

export interface C2spCheckpoint {
  readonly origin: string;
  readonly treeSize: number;
  readonly rootHash: KappaLabel;
  readonly timestampUtc: string;
}

export interface NotarizedLayer0Bundle {
  readonly envelope: SurfaceEnvelopeV2;
  readonly chain: FourLinkKappaChain;
  readonly statement: InTotoStatementV1;
  readonly dsse: DsseEnvelope;
  readonly checkpoint: C2spCheckpoint;
  readonly algorithm: 'Ed25519' | 'ECDSA-P256';
  readonly publicKeyJwk: JsonWebKey;
}

export interface AdmissionPipelineResult {
  readonly admitted: boolean;
  readonly profile: AdmissionProfile;
  readonly refusal?: BlindRefusal;
  readonly stage0aPassed: boolean;
  readonly stage0bPassed: boolean;
  readonly kappa_lexicon: KappaLabel;
  readonly kappa_manifest: KappaLabel;
  readonly toolCount: number;
  readonly envelope?: SurfaceEnvelopeV2;
  readonly hostEffects: readonly HostEffectRecord[];
  readonly bundle?: NotarizedLayer0Bundle;
}
