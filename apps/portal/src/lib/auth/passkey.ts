/**
 * WebAuthn/Passkey Authentication Utilities
 * Implements FIDO2 passkey registration and authentication
 */

import { backendApi } from '@/lib/api/backendApi';
import {
  base64UrlToBuffer,
  bufferToBase64Url,
  passkeyError,
  retryPasskeyRegistrationVerification,
} from './passkey-browser.helper';

/**
 * Check if WebAuthn is supported in the browser
 */
export function isWebAuthnSupported(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.PublicKeyCredential !== 'undefined' &&
      typeof navigator.credentials !== 'undefined' &&
      typeof navigator.credentials.create !== 'undefined'
    );
  } catch {
    return false;
  }
}

/**
 * Register a new passkey for the user
 */
export async function registerPasskey(
  userId: string,
  userName: string,
  userDisplayName: string,
): Promise<{ credentialId: string; success: boolean; error?: string }> {
  if (!isWebAuthnSupported()) {
    return {
      credentialId: '',
      success: false,
      error: 'WebAuthn is not supported in this browser',
    };
  }

  try {
    // Identity comes exclusively from the authenticated backend principal.
    // Retain the legacy arguments only for source compatibility with callers.
    void userId;
    void userName;
    // Get registration options from server
    const optionsData = (
      await backendApi.post('/auth/passkeys/registration/options', {
        name: userDisplayName,
      })
    ).data;

    if (!optionsData?.options || typeof optionsData.ceremonyId !== 'string') {
      return {
        credentialId: '',
        success: false,
        error: 'Failed to get registration options',
      };
    }

    const options = optionsData.options as CredentialCreationOptions;
    const ceremonyId = optionsData.ceremonyId as string;

    // Convert base64url challenge to ArrayBuffer
    if (options.publicKey && typeof options.publicKey.challenge === 'string') {
      options.publicKey.challenge = base64UrlToBuffer(
        options.publicKey.challenge,
      );
    }

    // Convert user.id to ArrayBuffer if it's a string
    if (
      options.publicKey?.user?.id &&
      typeof options.publicKey.user.id === 'string'
    ) {
      options.publicKey.user.id = base64UrlToBuffer(options.publicKey.user.id);
    }

    // Convert excludeCredentials IDs to ArrayBuffer (stored as base64url)
    if (options.publicKey?.excludeCredentials) {
      options.publicKey.excludeCredentials =
        options.publicKey.excludeCredentials.map((cred) => ({
          ...cred,
          id:
            typeof cred.id === 'string' ? base64UrlToBuffer(cred.id) : cred.id,
        }));
    }

    // Create credential
    const credential = (await navigator.credentials.create(
      options,
    )) as PublicKeyCredential | null;

    if (!credential) {
      return {
        credentialId: '',
        success: false,
        error: 'Failed to create passkey',
      };
    }

    // Convert ArrayBuffers to base64url for transmission
    const response = credential.response as AuthenticatorAttestationResponse;
    const credentialId = bufferToBase64Url(credential.rawId);
    const clientDataJSON = bufferToBase64Url(response.clientDataJSON);
    const attestationObject = bufferToBase64Url(response.attestationObject);

    // Send credential to server for verification and storage
    const verificationBody = {
      ceremonyId,
      credentialId,
      clientDataJSON,
      attestationObject,
      authenticatorAttachment: credential.authenticatorAttachment ?? undefined,
      clientExtensionResults: credential.getClientExtensionResults(),
      transports:
        typeof response.getTransports === 'function'
          ? response.getTransports()
          : undefined,
    };
    const verifyData =
      await retryPasskeyRegistrationVerification(verificationBody);

    if (!verifyData?.success) {
      return {
        credentialId: '',
        success: false,
        error: 'Failed to verify passkey',
      };
    }

    return { credentialId, success: true };
  } catch (error) {
    return {
      credentialId: '',
      success: false,
      error: passkeyError(error, 'Unknown error occurred'),
    };
  }
}

/**
 * Passkey sign-in is OFF in release 1 (O-05-1, FR-016). There is no success
 * path: no server ceremony is started and no provider session is created in
 * the browser (the former magic-link verifyOtp finish is removed, FR-011).
 */
export const PASSKEY_SIGN_IN_ENABLED = false;

export async function authenticateWithPasskey(
  _userId?: string,
): Promise<{ success: boolean; userId?: string; error?: string }> {
  return { success: false, error: 'This option is not available.' };
}
