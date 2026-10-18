import type {
  VerifiedAuthenticationResponse,
  VerifiedRegistrationResponse,
  WebAuthnCredential,
} from '@simplewebauthn/server';
import {
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server';
import type {
  VerifyPasskeyAuthenticationDto,
  VerifyPasskeyRegistrationDto,
} from './dto/passkey.dto';
import type { PasskeyRelyingPartyConfig } from './passkey-config.helper';
import {
  authenticationResponse,
  base64UrlBytes,
  credentialIdFromBytes,
  registrationResponse,
} from './passkey-crypto.helper';

/**
 * Keep attacker-controlled WebAuthn encodings behind one total, fail-closed
 * boundary. The caller receives no parser distinction and therefore cannot
 * accidentally turn a rejected or malformed response into authority.
 */
export async function verifyBoundPasskeyRegistration(options: {
  input: VerifyPasskeyRegistrationDto;
  expectedChallenge: string;
  rp: PasskeyRelyingPartyConfig;
}): Promise<VerifiedRegistrationResponse['registrationInfo'] | null> {
  try {
    const verification = await verifyRegistrationResponse({
      response: registrationResponse(options.input),
      expectedChallenge: options.expectedChallenge,
      expectedOrigin: options.rp.origins,
      expectedRPID: options.rp.rpId,
      requireUserPresence: true,
      requireUserVerification: true,
      supportedAlgorithmIDs: [-7, -257],
    });
    if (
      !verification.verified ||
      !verification.registrationInfo.userVerified ||
      credentialIdFromBytes(
        base64UrlBytes(verification.registrationInfo.credential.id),
      ) !== options.input.credentialId
    ) {
      return null;
    }
    return verification.registrationInfo;
  } catch {
    return null;
  }
}

export async function verifyBoundPasskeyAuthentication(options: {
  input: VerifyPasskeyAuthenticationDto;
  expectedChallenge: string;
  rp: PasskeyRelyingPartyConfig;
  credential: WebAuthnCredential;
}): Promise<VerifiedAuthenticationResponse['authenticationInfo'] | null> {
  try {
    const verification = await verifyAuthenticationResponse({
      response: authenticationResponse(options.input),
      expectedChallenge: options.expectedChallenge,
      expectedOrigin: options.rp.origins,
      expectedRPID: options.rp.rpId,
      credential: options.credential,
      requireUserVerification: true,
      advancedFIDOConfig: { userVerification: 'required' },
    });
    if (
      !verification.verified ||
      !verification.authenticationInfo.userVerified
    ) {
      return null;
    }
    return verification.authenticationInfo;
  } catch {
    return null;
  }
}
