/**
 * ADR-007 strict wire primitives: canonical bytes, content addresses, closed
 * object shapes and Ed25519 verification against boot-policy public keys.
 * Pure; no private key material is ever read here.
 */
import { createHash, createPublicKey, verify, type KeyObject } from 'crypto';
import type { DeploymentTarget } from './release-authority.types';

export const SHA256_DIGEST = /^sha256:[0-9a-f]{64}$/;
export const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/;

export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    return `{${Object.keys(obj)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
}

export function sha256Digest(bytes: string | Buffer): string {
  return `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
}

export function isPlainObject(
  value: unknown,
): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Exact key set: a missing OR an unknown field is a finding. */
export function closedShapeFindings(
  value: unknown,
  keys: readonly string[],
  where: string,
): string[] {
  if (!isPlainObject(value)) return [`${where}:NOT_AN_OBJECT`];
  const findings: string[] = [];
  for (const key of keys)
    if (!Object.hasOwn(value, key))
      findings.push(`${where}:MISSING_FIELD:${key}`);
  for (const key of Object.keys(value)) {
    if (!keys.includes(key)) findings.push(`${where}:UNKNOWN_FIELD:${key}`);
  }
  return findings;
}

export function isIdentifier(value: unknown): value is string {
  return typeof value === 'string' && IDENTIFIER.test(value);
}

export function isDigest(value: unknown): value is string {
  return typeof value === 'string' && SHA256_DIGEST.test(value);
}

export function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === 'string');
}

export function deploymentTargetFindings(
  value: unknown,
  where: string,
): string[] {
  if (!isPlainObject(value)) return [`${where}:NOT_AN_OBJECT`];
  const keys =
    value.kind === 'VERCEL'
      ? ['kind', 'project_id', 'environment']
      : value.kind === 'SELF_HOSTED'
        ? ['kind', 'instance_id', 'environment']
        : null;
  if (!keys) return [`${where}:UNKNOWN_TARGET_KIND`];
  const findings = closedShapeFindings(value, keys, where);
  for (const key of keys.slice(1)) {
    if (!isIdentifier(value[key]))
      findings.push(`${where}:BAD_IDENTIFIER:${key}`);
  }
  return findings;
}

export function sameTarget(a: DeploymentTarget, b: DeploymentTarget): boolean {
  return canonicalJson(a) === canonicalJson(b);
}

/** Parses base64 DER SPKI as an Ed25519 PUBLIC key; anything else is null. */
export function ed25519PublicKey(base64Der: unknown): KeyObject | null {
  if (typeof base64Der !== 'string' || base64Der.length === 0) return null;
  try {
    const key = createPublicKey({
      key: Buffer.from(base64Der, 'base64'),
      format: 'der',
      type: 'spki',
    });
    return key.asymmetricKeyType === 'ed25519' ? key : null;
  } catch {
    return null;
  }
}

/** Domain-separated signing payload: the schema line, then canonical body bytes. */
export function signingPayload(schema: string, body: unknown): Buffer {
  return Buffer.from(`${schema}\n${canonicalJson(body)}`, 'utf8');
}

export function verifyEd25519(
  key: KeyObject,
  payload: Buffer,
  signatureB64: unknown,
): boolean {
  if (typeof signatureB64 !== 'string') return false;
  try {
    return verify(null, payload, key, Buffer.from(signatureB64, 'base64'));
  } catch {
    return false;
  }
}

/**
 * True when any JSON object in `text` repeats a key. JSON.parse silently keeps
 * the last duplicate, so a signer and a verifier could read different values;
 * raw manifest and policy bytes with duplicate keys are refused.
 */
export function hasDuplicateJsonKeys(text: string): boolean {
  const frames: { object: boolean; keys: Set<string>; expectKey: boolean }[] =
    [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    const top = frames[frames.length - 1];
    if (ch === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"') j += text[j] === '\\' ? 2 : 1;
      if (top?.object && top.expectKey) {
        let key: string;
        try {
          key = JSON.parse(text.slice(i, j + 1)) as string;
        } catch {
          return true;
        }
        if (top.keys.has(key)) return true;
        top.keys.add(key);
        top.expectKey = false;
      }
      i = j + 1;
      continue;
    }
    if (ch === '{' || ch === '[')
      frames.push({
        object: ch === '{',
        keys: new Set(),
        expectKey: ch === '{',
      });
    else if (ch === '}' || ch === ']') frames.pop();
    else if (ch === ',' && top?.object) top.expectKey = true;
    i += 1;
  }
  return false;
}
