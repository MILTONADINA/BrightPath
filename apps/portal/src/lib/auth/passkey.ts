/**
 * WebAuthn/Passkey Authentication Utilities
 * Implements FIDO2 passkey registration and authentication
 */

import { backendApi } from '@/lib/api/backendApi';
import { supabase } from '@/lib/auth/supabase-client';
import {
  base64UrlToBuffer,
  bufferToBase64Url,
  passkeyError,
  retryPasskeyRegistrationVerification,
} from './passkey-browser.helper';
import {
  isLegacyProviderAuthAllowed,
  PROVIDER_AUTH_DISABLED_MESSAGE,
} from '@/lib/web-session/provider-auth-gate';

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
 * Authenticate using a passkey
 */
export async function authenticateWithPasskey(
  userId?: string,
): Promise<{ success: boolean; userId?: string; error?: string }> {
  // Feature 42 FR-002: the assertion ends in a browser provider exchange
  // (verifyOtp). No NestJS passkey sign-in ceremony is specified, so outside
  // the non-production legacy mode passkey sign-in is disabled (deny by
  // default) before any WebAuthn or provider step.
  if (!isLegacyProviderAuthAllowed()) {
    return { success: false, error: PROVIDER_AUTH_DISABLED_MESSAGE };
  }
  if (!isWebAuthnSupported()) {
    return {
      success: false,
      error: 'WebAuthn is not supported in this browser',
    };
  }

  try {
    // Get authentication options from server
    const optionsData = (
      await backendApi.post(
        '/auth/passkeys/authentication/options',
        { userId },
        { skipAuthentication: true },
      )
    ).data;

    if (!optionsData?.options || typeof optionsData?.ceremonyId !== 'string') {
      return { success: false, error: 'Failed to get authentication options' };
    }

    const options = optionsData.options as CredentialRequestOptions;
    const ceremonyId = optionsData.ceremonyId as string;

    // Convert base64url challenge to ArrayBuffer
    if (options.publicKey && typeof options.publicKey.challenge === 'string') {
      options.publicKey.challenge = base64UrlToBuffer(
        options.publicKey.challenge,
      );
    }

    // Convert allowCredentials IDs to ArrayBuffer
    if (options.publicKey?.allowCredentials) {
      options.publicKey.allowCredentials =
        options.publicKey.allowCredentials.map((cred) => ({
          ...cred,
          id:
            typeof cred.id === 'string' ? base64UrlToBuffer(cred.id) : cred.id,
        }));
    }

    // Get credential
    const credential = (await navigator.credentials.get(
      options,
    )) as PublicKeyCredential | null;

    if (!credential) {
      return { success: false, error: 'Failed to authenticate with passkey' };
    }

    // Convert ArrayBuffers to base64url for transmission
    const response = credential.response as AuthenticatorAssertionResponse;
    const credentialId = bufferToBase64Url(credential.rawId);
    const clientDataJSON = bufferToBase64Url(response.clientDataJSON);
    const authenticatorData = bufferToBase64Url(response.authenticatorData);
    const signature = bufferToBase64Url(response.signature);
    const userHandle = response.userHandle
      ? bufferToBase64Url(response.userHandle)
      : undefined;

    // Verify credential with server
    const verifyData = (
      await backendApi.post(
        '/auth/passkeys/authentication/verify',
        {
          ceremonyId,
          credentialId,
          clientDataJSON,
          authenticatorData,
          signature,
          userHandle,
          authenticatorAttachment:
            credential.authenticatorAttachment ?? undefined,
          clientExtensionResults: credential.getClientExtensionResults(),
        },
        { skipAuthentication: true },
      )
    ).data;

    if (
      verifyData?.assertionVerified !== true ||
      typeof verifyData?.exchangeTokenHash !== 'string' ||
      verifyData?.exchangeType !== 'magiclink'
    ) {
      return { success: false, error: 'Failed to verify authentication' };
    }

    const { data: exchangeData, error: exchangeError } =
      await supabase.auth.verifyOtp({
        token_hash: verifyData.exchangeTokenHash,
        type: 'magiclink',
      });
    if (exchangeError || !exchangeData.session?.user?.id) {
      return {
        success: false,
        error:
          exchangeError?.message || 'Failed to establish authenticated session',
      };
    }

    return { success: true, userId: exchangeData.session.user.id };
  } catch (error) {
    return {
      success: false,
      error: passkeyError(error, 'Unknown error occurred'),
    };
  }
}
