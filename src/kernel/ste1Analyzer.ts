import { evaluateStage0bText, type Stage0bEvaluation } from './steGate.ts';
import type {
  AdmissionProfile,
  BlindRefusal,
  PinnedLexiconBundle,
  PosTag,
} from './types.ts';
import { evaluateStage0aText } from './unicodeGate.ts';

export type TokenCategory =
  | PosTag
  | 'number'
  | 'bannedContractVerb'
  | 'unknownLexeme';

export interface AnalyzedToken {
  readonly token: string;
  readonly category: TokenCategory;
}

export interface AnalyzedClause {
  readonly index: number;
  readonly text: string;
  readonly isProcedural: boolean;
  readonly wordCount: number;
  readonly wordLimit: number;
  readonly exceedsWordLimit: boolean;
  readonly maxNounRun: number;
  readonly exceedsNounRun: boolean;
  readonly passiveDetected: boolean;
  readonly hasEscapeHatch: boolean;
  readonly tokens: readonly AnalyzedToken[];
}

export interface Ste1Stage0aSummary {
  readonly admitted: boolean;
  readonly refusal: BlindRefusal | null;
}

export interface Ste1TextAnalysis {
  readonly profile: AdmissionProfile;
  readonly stage0a: Ste1Stage0aSummary;
  readonly stage0b: Stage0bEvaluation;
  readonly admitted: boolean;
  readonly clauses: readonly AnalyzedClause[];
  readonly unknownTokens: readonly string[];
  readonly bannedVerbsFound: readonly string[];
}

const PASSIVE_AUXILIARIES = new Set([
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
]);

function classifyToken(token: string, lex: PinnedLexiconBundle): TokenCategory {
  if (lex.bannedContractVerbs.has(token)) {
    return 'bannedContractVerb';
  }
  if (/^[0-9]+(\.[0-9]+)?$/.test(token)) {
    return 'number';
  }
  if (lex.technicalNames.has(token)) return 'technicalName';
  if (lex.verbs.has(token)) return 'verb';
  if (lex.nouns.has(token)) return 'noun';
  if (lex.adjectives.has(token)) return 'adjective';
  if (lex.adverbs.has(token)) return 'adverb';
  if (lex.functionWords.has(token)) return 'functionWord';
  return 'unknownLexeme';
}

export function analyzeSte1Text(
  inputText: string,
  profile: AdmissionProfile,
  lexicon: PinnedLexiconBundle
): Ste1TextAnalysis {
  const stage0aRefusal = evaluateStage0aText(inputText, profile);
  const stage0a: Ste1Stage0aSummary = {
    admitted: stage0aRefusal === null,
    refusal: stage0aRefusal,
  };

  const nfcText = inputText.normalize('NFC');
  const stage0b = evaluateStage0bText(nfcText, profile, lexicon);

  const rawClauses: string[] = nfcText
    .split(/[.;\n]+/)
    .map((c: string) => c.trim())
    .filter((c: string) => c.length > 0);

  const unknownSet = new Set<string>();
  const bannedSet = new Set<string>();

  const clauses: AnalyzedClause[] = rawClauses.map(
    (clauseText: string, idx: number) => {
      const rawTokens: string[] = clauseText
        .toLowerCase()
        .replace(/[,:()[\]"'`]/g, ' ')
        .split(/\s+/)
        .filter((t: string) => t.length > 0);

      const tokens: AnalyzedToken[] = rawTokens.map((t: string) => {
        const category = classifyToken(t, lexicon);
        if (category === 'unknownLexeme') unknownSet.add(t);
        if (category === 'bannedContractVerb') bannedSet.add(t);
        return { token: t, category };
      });

      const isProcedural =
        rawTokens.length > 0 && lexicon.verbs.has(rawTokens[0]);
      const wordLimit = isProcedural ? 20 : 25;

      let currentNounRun = 0;
      let maxNounRun = 0;
      for (const t of rawTokens) {
        if (lexicon.nouns.has(t) || lexicon.technicalNames.has(t)) {
          currentNounRun += 1;
          if (currentNounRun > maxNounRun) maxNounRun = currentNounRun;
        } else {
          currentNounRun = 0;
        }
      }

      let passiveDetected = false;
      for (let i = 0; i < rawTokens.length - 1; i++) {
        const aux = rawTokens[i];
        const next = rawTokens[i + 1];
        if (
          PASSIVE_AUXILIARIES.has(aux) &&
          (next.endsWith('ed') || next.endsWith('en')) &&
          !lexicon.adjectives.has(next)
        ) {
          passiveDetected = true;
          break;
        }
      }

      return {
        index: idx + 1,
        text: clauseText,
        isProcedural,
        wordCount: rawTokens.length,
        wordLimit,
        exceedsWordLimit: rawTokens.length > wordLimit,
        maxNounRun,
        exceedsNounRun: maxNounRun > 3,
        passiveDetected,
        hasEscapeHatch: /kept\s+as-is\s*:/i.test(clauseText),
        tokens,
      };
    }
  );

  return {
    profile,
    stage0a,
    stage0b,
    admitted: stage0a.admitted && stage0b.admitted,
    clauses,
    unknownTokens: Array.from(unknownSet),
    bannedVerbsFound: Array.from(bannedSet),
  };
}
