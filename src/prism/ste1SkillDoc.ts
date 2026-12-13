import type { PinnedLexiconBundle } from '../kernel/types.ts';

export interface Ste1RuleSpec {
  readonly rank: string;
  readonly code: string;
  readonly claimId: string;
  readonly title: string;
  readonly rule: string;
  readonly failExample: string;
  readonly fixExample: string;
}

export const STE1_RULE_CATALOG: readonly Ste1RuleSpec[] = [
  {
    rank: '0–7',
    code: 'Stage-0a Unicode 17.0.0',
    claimId: 'UR-08 / SR-06',
    title: 'UTF-8, NFC, and Control/Bidi Hygiene',
    rule: 'Rejects invalid UTF-8 bytes (0), surrogate scalars (1), noncharacters (2), non-NFC text (3), default-ignorables/ZWJ (4), bidi controls (5), disallowed variation selectors (6), and forbidden controls (7) before Stage-0b runs.',
    failExample: 'This tool reads e\\u0301 artifact.',
    fixExample: 'Normalize text to NFC first.',
  },
  {
    rank: '8',
    code: 'UnpinnedLexicon',
    claimId: 'SR-01 / SR-07',
    title: 'Cryptographically Pinned Glossary',
    rule: 'Every Ste1StrictV1 or Ste1RgiAwareV1 evaluation requires a valid sha256: kappa_lexicon digest matching the compiled closed lexicon.',
    failExample: 'kappa_lexicon = null / unpinned',
    fixExample: 'Compile and pin uor.ste1.core+mcp.layer0 before gate execution.',
  },
  {
    rank: '9',
    code: 'UnresolvedEscapeHatch',
    claimId: 'SR-03',
    title: 'Zero Unresolved Kept-As-Is Markers',
    rule: 'Any surviving "Kept as-is:" marker in Layer-0 input refuses immediately. Escape hatches belong to authoring drafts, never admitted manifests.',
    failExample: 'Kept as-is: legacy description.',
    fixExample: 'Rewrite the clause using pinned STE1 terms and remove "Kept as-is:".',
  },
  {
    rank: '10',
    code: 'UnknownLexeme',
    claimId: 'SR-01',
    title: 'Closed-Lexicon Token Discipline',
    rule: 'Every non-numeric word must appear in the pinned lexicon (Function Word, Verb, Noun, Adjective, Adverb, or Technical Name).',
    failExample: 'This tool orchestrates the pipeline.',
    fixExample: 'This tool checks the deterministic result.',
  },
  {
    rank: '11',
    code: 'PosViolation',
    claimId: 'SR-02',
    title: 'POS Disjointness & Max-3 Noun Cluster',
    rule: 'Noun and Verb stem sets must be 100% disjoint (Noun ∩ Verb = ∅), and no clause may stack more than 3 consecutive nouns/technical names.',
    failExample: 'Verify tool artifact digest payload.',
    fixExample: 'Verify the digest for the artifact payload.',
  },
  {
    rank: '12',
    code: 'BannedContractVerb',
    claimId: 'SR-04',
    title: 'No Ambiguous Modal or Contract Verbs',
    rule: 'Bans ambiguous modals and contract verbs: ensure, ensures, ensured, ensuring, should, may, might, could, would, ought.',
    failExample: 'This tool should ensure valid state.',
    fixExample: 'This tool verifies valid state.',
  },
  {
    rank: '13',
    code: 'StructuralSteViolation',
    claimId: 'SR-05',
    title: 'Clause Length Limits & Active Voice Only',
    rule: 'Procedural clauses (starting with an approved Verb) are capped at 20 words; descriptive clauses are capped at 25 words; passive voice (be-auxiliary + -ed/-en verb) is refused.',
    failExample: 'The digest is verified by the client.',
    fixExample: 'The client verifies the digest.',
  },
];

export function buildSte1SkillMarkdown(
  lexicon: PinnedLexiconBundle,
  mcpUrl: string
): string {
  const byPos = (pos: 'verb' | 'noun' | 'adjective' | 'adverb' | 'functionWord' | 'technicalName') =>
    lexicon.entries
      .filter((e) => e.pos === pos)
      .map((e) => e.stem)
      .join(', ');

  const banned = Array.from(lexicon.bannedContractVerbs).join(', ');

  return `---
name: uor-ste1
description: Author, validate, and notarize deterministic Simplified Technical English (UOR-STE1) tool descriptions and Layer-0 MCP manifests using the pinned closed lexicon and Prism Console MCP server.
---

# UOR-STE1 Authoring & Validation Skill

Use this skill whenever writing or auditing MCP tool descriptions, security contracts, or Layer-0 manifests targeting UOR-STE1 and Prism Console (\`https://prism.uor.foundation/\`).

## Pinned Lexicon Anchor

- **Lexicon ID**: \`${lexicon.id}\`
- **Version**: \`${lexicon.version}\`
- **kappa_lexicon**: \`${lexicon.kappa_lexicon}\`
- **Noun/Verb Disjoint (SR-02)**: \`${lexicon.posDisjoint}\`

## Hard Rules (Fail-Closed Ranks 0–13)

1. **Unicode 17.0.0 NFC (Ranks 0–7)**: Emit valid UTF-8 in NFC normal form with zero bidi overrides, noncharacters, or invisible control scalars.
2. **Pinned Lexicon Required (Rank 8)**: Bind every evaluation to \`${lexicon.kappa_lexicon}\`.
3. **No \`Kept as-is:\` Escape Hatches (Rank 9)**: Never emit \`Kept as-is:\` markers into Layer-0 manifests.
4. **Closed Vocabulary Only (Rank 10)**: Use only numbers or approved stems from the pinned lexicon below.
5. **POS Disjointness & Noun Clusters (Rank 11)**: Never place more than 3 consecutive nouns/technical names in a row.
6. **Banned Contract Verbs (Rank 12)**: NEVER use: \`${banned}\`. Use concrete active verbs (\`verifies\`, \`requires\`, \`checks\`, \`rejects\`, \`returns\`) instead.
7. **Sentence Length & Active Voice (Rank 13)**:
   - Procedural clause (starts with an approved Verb): max **20 words**.
   - Descriptive clause (starts with Noun/Determiner): max **25 words**.
   - Always use **active voice** (never \`is verified\`, \`are stored\`, \`be checked\`).
8. **Blind Telemetry (SR-08)**: Refusals emit closed reason codes + \`Redacted::Withheld\`.

## Approved Pinned Lexicon (${lexicon.entries.length} Stems)

- **Function Words**: ${byPos('functionWord')}
- **Verbs**: ${byPos('verb')}
- **Nouns**: ${byPos('noun')}
- **Adjectives**: ${byPos('adjective')}
- **Adverbs**: ${byPos('adverb')}
- **Technical Names**: ${byPos('technicalName')}

## Using the UOR-STE1 MCP Server (\`mcp.streamable-http.v1\`)

Connect your AI harness to \`${mcpUrl}\` (discovery: \`/.well-known/uor-prism-page.json\`) and invoke:

1. \`validate_ste1_clause\` — Check draft tool description prose against Ranks 0–13 and receive exact clause word-count, noun-run, passive-voice, and unknown-lexeme diagnostics before notarizing.
2. \`get_ste1_lexicon_and_rules\` — Fetch the canonical pinned lexicon stems, banned verbs, and rule catalog.
3. \`admit_layer0_manifest\` — Normalize a clean \`tools/list\` manifest into \`SurfaceEnvelopeV2\` and mint a 4-link Ed25519 DSSE receipt.
4. \`verify_layer0_receipt\` — Offline-verify a \`NotarizedLayer0Bundle\` against \`kappa_lexicon\`.
`;
}

export function buildPrismSte1PolicyArtifact(
  lexicon: PinnedLexiconBundle,
  mcpUrl: string
) {
  return {
    type: 'uor.ste1.prism-integration.v1',
    namespace: 'uor/ste1',
    uri: 'uor://uor/ste1',
    hostTarget: 'https://prism.uor.foundation/',
    lexicon: {
      id: lexicon.id,
      version: lexicon.version,
      kappa_lexicon: lexicon.kappa_lexicon,
      posDisjoint: lexicon.posDisjoint,
      entryCount: lexicon.entries.length,
      bannedContractVerbs: Array.from(lexicon.bannedContractVerbs),
    },
    admissionDefaults: {
      profile: 'Ste1StrictV1',
      proceduralMaxWords: 20,
      descriptiveMaxWords: 25,
      maxConsecutiveNouns: 3,
      activeVoiceRequired: true,
      redactionSentinel: 'Redacted::Withheld',
    },
    mcpBinding: {
      transportStandard: 'mcp.streamable-http.v1',
      endpoint: mcpUrl,
      tools: [
        'validate_ste1_clause',
        'get_ste1_lexicon_and_rules',
        'admit_layer0_manifest',
      ],
      resources: ['uor://uor/ste1', 'uor://uor/ste1/skill', 'uor://uor/layer0-notary/lexicon'],
    },
  };
}
