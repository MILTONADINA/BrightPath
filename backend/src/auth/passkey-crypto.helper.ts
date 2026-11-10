import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type {
  AuthenticationResponseJSON,
  RegistrationResponseJSON,
  Uint8Array_,
} from '@simplewebauthn/server';
import {
  decodeAttestationObject,
  isoBase64URL,
  parseAuthenticatorData,
} from '@simplewebauthn/server/helpers';
import type {
  VerifyPasskeyAuthenticationDto,
  VerifyPasskeyRegistrationDto,
} from './dto/passkey.dto';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import { validatedSecret } from '../config/validated-secrets';

export function registrationResponse(
  input: VerifyPasskeyRegistrationDto,
): RegistrationResponseJSON {
  return {
    id: input.credentialId,
    rawId: input.credentialId,
    type: 'public-key',
    authenticatorAttachment: input.authenticatorAttachment,
    clientExtensionResults: input.clientExtensionResults ?? {},
    response: {
      clientDataJSON: input.clientDataJSON,
      attestationObject: input.attestationObject,
      transports: input.transports,
    },
  };
}

export function authenticationResponse(
  input: VerifyPasskeyAuthenticationDto,
): AuthenticationResponseJSON {
  return {
    id: input.credentialId,
    rawId: input.credentialId,
    type: 'public-key',
    authenticatorAttachment: input.authenticatorAttachment,
    clientExtensionResults: input.clientExtensionResults ?? {},
    response: {
      clientDataJSON: input.clientDataJSON,
      authenticatorData: input.authenticatorData,
      signature: input.signature,
      userHandle: input.userHandle,
    },
  };
}

export function passkeyOperationDigest(
  kind: 'registration' | 'authentication',
  input: VerifyPasskeyRegistrationDto | VerifyPasskeyAuthenticationDto,
): string {
  return idempotencyFingerprint(`brightpath-passkey-${kind}-v1`, input);
}

export function sensitiveIdentifierDigest(
  namespace: string,
  value: string,
): string {
  // FR-020: read through the validated configuration, never process.env.
  const secret = readValidatedSecret('Passkey identifier key is unavailable');
  return createHmac('sha256', secret)
    .update(namespace)
    .update('\0')
    .update(value)
    .digest('hex');
}

export function base64UrlBytes(value: string): Uint8Array_ {
  return isoBase64URL.toBuffer(value);
}

export function bytesBase64Url(value: Uint8Array_): string {
  return isoBase64URL.fromBuffer(value);
}

/** Decode both canonical COSE keys and credentials written by the old Edge path. */
export function storedCredentialPublicKey(row: {
  public_key: string;
  public_key_format: string;
}): Uint8Array_ {
  const bytes = base64UrlBytes(row.public_key);
  if (row.public_key_format === 'cose_v1') return bytes;
  if (row.public_key_format !== 'legacy_attestation') {
    throw new Error('Unsupported stored passkey key format');
  }
  const attestation = decodeAttestationObject(bytes);
  const parsed = parseAuthenticatorData(attestation.get('authData'));
  if (!parsed.credentialPublicKey) {
    throw new Error('Legacy passkey has no credential public key');
  }
  return parsed.credentialPublicKey;
}

export function safeEqualBase64Url(left: string, right: string): boolean {
  try {
    const leftBytes = Buffer.from(base64UrlBytes(left));
    const rightBytes = Buffer.from(base64UrlBytes(right));
    return (
      leftBytes.length === rightBytes.length &&
      timingSafeEqual(leftBytes, rightBytes)
    );
  } catch {
    return false;
  }
}

export function credentialIdFromBytes(value: Uint8Array_): string {
  return bytesBase64Url(value);
}

export function stableCredentialLabel(value?: string): string {
  const normalized = [...(value?.trim() ?? '')]
    .filter((character) => {
      const codePoint = character.codePointAt(0) ?? 0;
      return codePoint > 31 && codePoint !== 127;
    })
    .join('');
  return normalized ? normalized.slice(0, 100) : 'Passkey';
}

export function opaqueUserHandle(): string {
  return bytesBase64Url(globalThis.crypto.getRandomValues(new Uint8Array(32)));
}

export function passkeyAuditFingerprint(credentialId: string): string {
  return createHash('sha256').update(credentialId).digest('hex').slice(0, 16);
}

/** Validated ENCRYPTION_KEY; the error names the use, never the value. */
function readValidatedSecret(message: string): string {
  try {
    return validatedSecret('ENCRYPTION_KEY');
  } catch {
    throw new Error(message);
  }
}
