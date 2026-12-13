import { isValidKappa, NULL_KAPPA } from './crypto.ts';
import {
  type AdmissionProfile,
  type BlindRefusal,
  type PinnedLexiconBundle,
  REFUSAL_RANKS,
  type Stage0bRefusalCode,
} from './types.ts';

const DEFAULT_BANNED_CONTRACT_VERBS = new Set([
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
]);

const PASSIVE_AUXILIARIES = new Set(['is', 'are', 'was', 'were', 'be', 'been', 'being']);

function inClosedLexicon(token: string, lex: PinnedLexiconBundle): boolean {
  if (/^[0-9]+(\.[0-9]+)?$/.test(token)) return true;
  return (
    lex.nouns.has(token) ||
    lex.verbs.has(token) ||
    lex.adjectives.has(token) ||
    lex.adverbs.has(token) ||
    lex.functionWords.has(token) ||
    lex.technicalNames.has(token)
  );
}

function hasPassiveConstruction(tokens: readonly string[], lex: PinnedLexiconBundle): boolean {
  for (let i = 0; i < tokens.length - 1; i++) {
    const aux = tokens[i];
    const next = tokens[i + 1];
    if (
      PASSIVE_AUXILIARIES.has(aux) &&
      (next.endsWith('ed') || next.endsWith('en')) &&
      !lex.adjectives.has(next)
    ) {
      return true;
    }
  }
  return false;
}

function maxConsecutiveNouns(tokens: readonly string[], lex: PinnedLexiconBundle): number {
  let current = 0;
  let max = 0;
  for (const t of tokens) {
    if (lex.nouns.has(t) || lex.technicalNames.has(t)) {
      current += 1;
      if (current > max) max = current;
    } else {
      current = 0;
    }
  }
  return max;
}

export interface Stage0bEvaluation {
  readonly admitted: boolean;
  readonly profile: AdmissionProfile;
  readonly kappa_lexicon: `sha256:${string}`;
  readonly refusal: BlindRefusal | null;
}

/**
 * Stage-0b STE1 Lexical Gate (Ranks 8–13).
 * Must execute strictly AFTER Stage-0a passes.
 * Guarantees compile-time payload blindness (`Redacted::Withheld`).
 */
export function evaluateStage0bText(
  descriptionNfc: string,
  profile: AdmissionProfile,
  lexicon: PinnedLexiconBundle | null
): Stage0bEvaluation {
  if (profile === 'UnicodeStrictV1') {
    return {
      admitted: true,
      profile,
      kappa_lexicon: lexicon?.kappa_lexicon ?? NULL_KAPPA,
      refusal: null,
    };
  }

  // Rank 8: UnpinnedLexicon
  if (!lexicon || !isValidKappa(lexicon.kappa_lexicon)) {
    return {
      admitted: false,
      profile,
      kappa_lexicon: NULL_KAPPA,
      refusal: {
        stage: 'Stage-0b',
        code: 'UnpinnedLexicon',
        rank: REFUSAL_RANKS.UnpinnedLexicon,
        diagnostic: 'Redacted::Withheld',
      },
    };
  }

  const triggered = new Set<Stage0bRefusalCode>();

  // Rank 9: UnresolvedEscapeHatch (`Kept as-is:` surviving into Layer 0)
  if (/kept\s+as-is\s*:/i.test(descriptionNfc)) {
    triggered.add('UnresolvedEscapeHatch');
  }

  // Rank 11: Glossary POS disjointness check (Noun ∩ Verb = ∅)
  if (!lexicon.posDisjoint || lexicon.nounVerbCollisions.length > 0) {
    triggered.add('PosViolation');
  }

  const clauses = descriptionNfc
    .split(/[.;\n]+/)
    .map((c) => c.trim())
    .filter((c) => c.length > 0);

  if (clauses.length === 0) {
    triggered.add('StructuralSteViolation');
  }

  for (const clause of clauses) {
    const rawTokens = clause
      .toLowerCase()
      .replace(/[,:()[\]"'`]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 0);

    if (rawTokens.length === 0) {
      triggered.add('StructuralSteViolation');
      continue;
    }

    for (const token of rawTokens) {
      if (
        DEFAULT_BANNED_CONTRACT_VERBS.has(token) ||
        lexicon.bannedContractVerbs.has(token)
      ) {
        triggered.add('BannedContractVerb');
      } else if (!inClosedLexicon(token, lexicon)) {
        triggered.add('UnknownLexeme');
      }
    }

    // Rank 11: > 3 consecutive nouns/technical-names
    if (maxConsecutiveNouns(rawTokens, lexicon) > 3) {
      triggered.add('PosViolation');
    }

    // Rank 13: Word limits (20 procedural / 25 descriptive) or passive voice
    const isProcedural = lexicon.verbs.has(rawTokens[0]);
    const wordLimit = isProcedural ? 20 : 25;
    if (
      rawTokens.length > wordLimit ||
      hasPassiveConstruction(rawTokens, lexicon)
    ) {
      triggered.add('StructuralSteViolation');
    }
  }

  if (triggered.size === 0) {
    return {
      admitted: true,
      profile,
      kappa_lexicon: lexicon.kappa_lexicon,
      refusal: null,
    };
  }

  const winningCode = Array.from(triggered).sort(
    (a, b) => REFUSAL_RANKS[a] - REFUSAL_RANKS[b]
  )[0];

  return {
    admitted: false,
    profile,
    kappa_lexicon: lexicon.kappa_lexicon,
    refusal: {
      stage: 'Stage-0b',
      code: winningCode,
      rank: REFUSAL_RANKS[winningCode],
      diagnostic: 'Redacted::Withheld',
    },
  };
}
