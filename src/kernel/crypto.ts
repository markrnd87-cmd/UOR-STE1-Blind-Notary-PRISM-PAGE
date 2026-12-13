import type { DsseEnvelope, KappaLabel } from './types.ts';

export const NULL_KAPPA: KappaLabel =
  'sha256:0000000000000000000000000000000000000000000000000000000000000000';

export const KAPPA_REGEX = /^sha256:[0-9a-f]{64}$/;

export function isValidKappa(value: string): value is KappaLabel {
  return KAPPA_REGEX.test(value);
}

/**
 * Deterministic RFC 8785 JSON Canonicalization Scheme (JCS).
 * Recursively sorts object keys lexicographically by UTF-16 code unit
 * and serializes primitives without whitespace.
 */
export function jcsCanonicalize(value: unknown): string {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new Error('Non-finite numbers are not valid in RFC 8785 JCS');
    }
    return Object.is(value, -0) ? '0' : JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    const items = value.map((item) =>
      item === undefined || typeof item === 'function' || typeof item === 'symbol'
        ? 'null'
        : jcsCanonicalize(item)
    );
    return `[${items.join(',')}]`;
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj)
      .filter((k) => {
        const v = obj[k];
        return v !== undefined && typeof v !== 'function' && typeof v !== 'symbol';
      })
      .sort();
    const entries = keys.map((k) => `${JSON.stringify(k)}:${jcsCanonicalize(obj[k])}`);
    return `{${entries.join(',')}}`;
  }
  throw new Error(`Unsupported JCS type: ${typeof value}`);
}

export function utf8Encode(input: string): Uint8Array {
  return new TextEncoder().encode(input);
}

export function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function sha256Kappa(data: string | Uint8Array): Promise<KappaLabel> {
  const bytes = typeof data === 'string' ? utf8Encode(data) : data;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', copy.buffer);
  return `sha256:${bytesToHex(new Uint8Array(digest))}`;
}

export async function sha256Hex(data: string | Uint8Array): Promise<string> {
  const kappa = await sha256Kappa(data);
  return kappa.slice(7);
}

export async function jcsKappa(value: unknown): Promise<KappaLabel> {
  return sha256Kappa(jcsCanonicalize(value));
}

/**
 * DSSE v1 Pre-Authentication Encoding (PAE):
 * "DSSEv1" + SP + LEN(type) + SP + type + SP + LEN(body) + SP + body
 */
export function dssePae(payloadType: string, payloadBytes: Uint8Array): Uint8Array {
  const typeBytes = utf8Encode(payloadType);
  const prefix = utf8Encode(
    `DSSEv1 ${typeBytes.length} ${payloadType} ${payloadBytes.length} `
  );
  const out = new Uint8Array(prefix.length + payloadBytes.length);
  out.set(prefix, 0);
  out.set(payloadBytes, prefix.length);
  return out;
}

export interface EphemeralNotaryKeypair {
  readonly algorithm: 'Ed25519' | 'ECDSA-P256';
  readonly keyid: string;
  readonly privateKey: CryptoKey;
  readonly publicKey: CryptoKey;
  readonly publicKeyJwk: JsonWebKey;
}

export async function generateNotaryKeypair(): Promise<EphemeralNotaryKeypair> {
  const subtle = globalThis.crypto.subtle;
  try {
    const kp = (await subtle.generateKey('Ed25519', true, ['sign', 'verify'])) as CryptoKeyPair;
    const jwk = await subtle.exportKey('jwk', kp.publicKey);
    const keyid = await sha256Kappa(jcsCanonicalize(jwk));
    return {
      algorithm: 'Ed25519',
      keyid,
      privateKey: kp.privateKey,
      publicKey: kp.publicKey,
      publicKeyJwk: jwk,
    };
  } catch {
    const kp = await subtle.generateKey(
      { name: 'ECDSA', namedCurve: 'P-256' },
      true,
      ['sign', 'verify']
    );
    const jwk = await subtle.exportKey('jwk', kp.publicKey);
    const keyid = await sha256Kappa(jcsCanonicalize(jwk));
    return {
      algorithm: 'ECDSA-P256',
      keyid,
      privateKey: kp.privateKey,
      publicKey: kp.publicKey,
      publicKeyJwk: jwk,
    };
  }
}

export async function signDssePayload(
  payloadType: 'application/vnd.in-toto+json',
  payloadJson: string,
  keypair: EphemeralNotaryKeypair
): Promise<DsseEnvelope> {
  const payloadBytes = utf8Encode(payloadJson);
  const paeBytes = dssePae(payloadType, payloadBytes);
  const paeCopy = new Uint8Array(paeBytes.byteLength);
  paeCopy.set(paeBytes);

  const subtle = globalThis.crypto.subtle;
  const sigBuffer =
    keypair.algorithm === 'Ed25519'
      ? await subtle.sign('Ed25519', keypair.privateKey, paeCopy.buffer)
      : await subtle.sign(
          { name: 'ECDSA', hash: 'SHA-256' },
          keypair.privateKey,
          paeCopy.buffer
        );

  return {
    payloadType,
    payload: bytesToBase64(payloadBytes),
    signatures: [
      {
        keyid: keypair.keyid,
        sig: bytesToBase64(new Uint8Array(sigBuffer)),
      },
    ],
  };
}

export async function verifyDsseEnvelope(
  dsse: DsseEnvelope,
  algorithm: 'Ed25519' | 'ECDSA-P256',
  publicKeyJwk: JsonWebKey
): Promise<boolean> {
  if (!dsse.signatures || dsse.signatures.length === 0) return false;
  const subtle = globalThis.crypto.subtle;
  const expectedKeyid = await sha256Kappa(jcsCanonicalize(publicKeyJwk));
  const entry = dsse.signatures[0];
  if (entry.keyid !== expectedKeyid) return false;

  const payloadBytes = base64ToBytes(dsse.payload);
  const paeBytes = dssePae(dsse.payloadType, payloadBytes);
  const paeCopy = new Uint8Array(paeBytes.byteLength);
  paeCopy.set(paeBytes);

  const sigBytes = base64ToBytes(entry.sig);
  const sigCopy = new Uint8Array(sigBytes.byteLength);
  sigCopy.set(sigBytes);

  if (algorithm === 'Ed25519') {
    const pubKey = await subtle.importKey('jwk', publicKeyJwk, 'Ed25519', false, ['verify']);
    return subtle.verify('Ed25519', pubKey, sigCopy.buffer, paeCopy.buffer);
  }
  const pubKey = await subtle.importKey(
    'jwk',
    publicKeyJwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['verify']
  );
  return subtle.verify(
    { name: 'ECDSA', hash: 'SHA-256' },
    pubKey,
    sigCopy.buffer,
    paeCopy.buffer
  );
}
