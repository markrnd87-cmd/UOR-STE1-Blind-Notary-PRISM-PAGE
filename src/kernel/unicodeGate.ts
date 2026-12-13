import {
  type AdmissionProfile,
  type BlindRefusal,
  REFUSAL_RANKS,
  type Stage0aRefusalCode,
} from './types.ts';

function isSurrogateCodeUnit(unit: number): boolean {
  return unit >= 0xd800 && unit <= 0xdfff;
}

function isNoncharacterScalar(cp: number): boolean {
  if (cp >= 0xfdd0 && cp <= 0xfdef) return true;
  const low16 = cp & 0xffff;
  return low16 === 0xfffe || low16 === 0xffff;
}

function isBidiControl(cp: number): boolean {
  return (
    cp === 0x061c ||
    cp === 0x200e ||
    cp === 0x200f ||
    (cp >= 0x202a && cp <= 0x202e) ||
    (cp >= 0x2066 && cp <= 0x2069)
  );
}

function isDefaultIgnorableScalar(cp: number): boolean {
  return (
    cp === 0x00ad ||
    cp === 0x034f ||
    cp === 0x115f ||
    cp === 0x1160 ||
    cp === 0x17b4 ||
    cp === 0x17b5 ||
    (cp >= 0x180b && cp <= 0x180f) ||
    cp === 0x200b ||
    cp === 0x200c ||
    cp === 0x200d ||
    (cp >= 0x2060 && cp <= 0x2064) ||
    cp === 0x3164 ||
    cp === 0xfeff ||
    cp === 0xffa0
  );
}

function isVariationSelector(cp: number): boolean {
  return (cp >= 0xfe00 && cp <= 0xfe0f) || (cp >= 0xe0100 && cp <= 0xe01ef);
}

function isEmojiBaseScalar(cp: number): boolean {
  return (
    (cp >= 0x2600 && cp <= 0x27bf) ||
    (cp >= 0x1f300 && cp <= 0x1faff) ||
    cp === 0x200d
  );
}

function isForbiddenControl(cp: number): boolean {
  // Allow standard LF (0x0A), CR (0x0D), and TAB (0x09) inside multi-line descriptions
  if (cp === 0x09 || cp === 0x0a || cp === 0x0d) return false;
  if (cp >= 0x00 && cp <= 0x1f) return true;
  if (cp >= 0x7f && cp <= 0x9f) return true;
  return false;
}

/**
 * Evaluate raw UTF-8 bytes prior to decoding (Rank 0: NotUtf8).
 */
export function validateUtf8Bytes(bytes: Uint8Array): BlindRefusal | null {
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    decoder.decode(bytes);
    return null;
  } catch {
    return {
      stage: 'Stage-0a',
      code: 'NotUtf8',
      rank: REFUSAL_RANKS.NotUtf8,
      diagnostic: 'Redacted::Withheld',
    };
  }
}

/**
 * Stage-0a Unicode 17.0.0 Gate (Ranks 0–7).
 * Deterministic total refusal precedence: always returns the lowest rank triggered.
 */
export function evaluateStage0aText(
  input: string,
  profile: AdmissionProfile
): BlindRefusal | null {
  const triggered = new Set<Stage0aRefusalCode>();

  // Check UTF-16 code units first for unpaired surrogates (Rank 1)
  for (let i = 0; i < input.length; i++) {
    const unit = input.charCodeAt(i);
    if (unit >= 0xd800 && unit <= 0xdbff) {
      const next = i + 1 < input.length ? input.charCodeAt(i + 1) : 0;
      if (next >= 0xdc00 && next <= 0xdfff) {
        i += 1;
      } else {
        triggered.add('SurrogateScalar');
      }
    } else if (isSurrogateCodeUnit(unit)) {
      triggered.add('SurrogateScalar');
    }
  }

  // Scalar pass across full Unicode code points
  const scalars: number[] = [];
  for (const ch of input) {
    const cp = ch.codePointAt(0);
    if (cp !== undefined) scalars.push(cp);
  }

  for (let idx = 0; idx < scalars.length; idx++) {
    const cp = scalars[idx];
    if (isNoncharacterScalar(cp)) {
      triggered.add('NoncharacterScalar');
    }
    if (isBidiControl(cp)) {
      triggered.add('BidiControl');
    }
    if (isForbiddenControl(cp)) {
      triggered.add('ForbiddenControl');
    }
    if (isDefaultIgnorableScalar(cp)) {
      // Under Ste1RgiAwareV1, allow ZWJ (U+200D) only when joining emoji scalars
      if (
        profile === 'Ste1RgiAwareV1' &&
        cp === 0x200d &&
        idx > 0 &&
        idx + 1 < scalars.length &&
        isEmojiBaseScalar(scalars[idx - 1]) &&
        isEmojiBaseScalar(scalars[idx + 1])
      ) {
        // RGI joiner allowed
      } else {
        triggered.add('DefaultIgnorable');
      }
    }
    if (isVariationSelector(cp)) {
      if (
        profile === 'Ste1RgiAwareV1' &&
        cp === 0xfe0f &&
        idx > 0 &&
        isEmojiBaseScalar(scalars[idx - 1])
      ) {
        // RGI emoji presentation selector allowed
      } else {
        triggered.add('DisallowedVariationSelector');
      }
    }
  }

  // Rank 3: NFC normalization check (only meaningful when no unpaired surrogates exist)
  if (!triggered.has('SurrogateScalar') && input !== input.normalize('NFC')) {
    triggered.add('NotNfc');
  }

  if (triggered.size === 0) return null;

  const winningCode = Array.from(triggered).sort(
    (a, b) => REFUSAL_RANKS[a] - REFUSAL_RANKS[b]
  )[0];

  return {
    stage: 'Stage-0a',
    code: winningCode,
    rank: REFUSAL_RANKS[winningCode],
    diagnostic: 'Redacted::Withheld',
  };
}
