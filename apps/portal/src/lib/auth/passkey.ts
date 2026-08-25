/**
 * WebAuthn/Passkey Authentication Utilities
 * Implements FIDO2 passkey registration and authentication
 */

import { supabase } from "@/lib/auth/supabase-client";

// Helper functions for robust Base64 URL encoding/decoding
function bufferToBase64Url(buffer: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
}

function base64UrlToBuffer(base64url: string): ArrayBuffer {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const binStr = atob(base64);
  const bin = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bin[i] = binStr.charCodeAt(i);
  }
  return bin.buffer;
}

export interface PasskeyRegistrationOptions {
  challenge: string;
  rp: {
    name: string;
    id: string;
  };
  user: {
    id: string;
    name: string;
    displayName: string;
  };
  pubKeyCredParams: Array<{
    type: "public-key";
    alg: number;
  }>;
  authenticatorSelection?: {
    authenticatorAttachment?: "platform" | "cross-platform";
    userVerification?: "required" | "preferred" | "discouraged";
    requireResidentKey?: boolean;
  };
  timeout?: number;
  attestation?: "none" | "indirect" | "direct";
}

export interface PasskeyCredential {
  id: string;
  rawId: ArrayBuffer;
  response: {
    clientDataJSON: ArrayBuffer;
    attestationObject: ArrayBuffer;
  };
  type: "public-key";
}

async function retryPasskeyRegistrationVerification(
  body: Record<string, unknown>,
) {
  const first = await supabase.functions.invoke("webauthn-verify", { body });
  if (!first.error) return first;
  // The first response may have been lost after the credential committed. Keep
  // the exact attestation request and let the server's durable receipt recover
  // it; never ask the authenticator to create a different credential here.
  return await supabase.functions.invoke("webauthn-verify", { body });
}

/**
 * Check if WebAuthn is supported in the browser
 */
export function isWebAuthnSupported(): boolean {
  try {
    return typeof window !== "undefined" &&
      typeof window.PublicKeyCredential !== "undefined" &&
      typeof navigator.credentials !== "undefined" &&
      typeof navigator.credentials.create !== "undefined";
  } catch {
    return false;
  }
}

/**
 * Register a new passkey for the user
 */
export async function registerPasskey(userId: string, userName: string, userDisplayName: string): Promise<{ credentialId: string; success: boolean; error?: string }> {
  if (!isWebAuthnSupported()) {
    return { credentialId: "", success: false, error: "WebAuthn is not supported in this browser" };
  }

  try {
    // Get registration options from server
    const { data: optionsData, error: optionsError } = await supabase.functions.invoke("webauthn-register", {
      body: {
        userId,
        userName,
        userDisplayName,
      },
    });

    if (optionsError || !optionsData?.options) {
      return { credentialId: "", success: false, error: optionsError?.message || "Failed to get registration options" };
    }

    const options = optionsData.options as CredentialCreationOptions;

    // Convert base64url challenge to ArrayBuffer
    if (options.publicKey && typeof options.publicKey.challenge === "string") {
      options.publicKey.challenge = base64UrlToBuffer(options.publicKey.challenge);
    }

    // Convert user.id to ArrayBuffer if it's a string
    if (options.publicKey?.user?.id && typeof options.publicKey.user.id === "string") {
      options.publicKey.user.id = base64UrlToBuffer(options.publicKey.user.id);
    }

    // Convert excludeCredentials IDs to ArrayBuffer (stored as base64url)
    if (options.publicKey?.excludeCredentials) {
      options.publicKey.excludeCredentials = options.publicKey.excludeCredentials.map(cred => ({
        ...cred,
        id: typeof cred.id === "string"
          ? base64UrlToBuffer(cred.id)
          : cred.id,
      }));
    }

    // Create credential
    const credential = (await navigator.credentials.create(options)) as PublicKeyCredential | null;

    if (!credential) {
      return { credentialId: "", success: false, error: "Failed to create passkey" };
    }

    // Convert ArrayBuffers to base64url for transmission
    const response = credential.response as AuthenticatorAttestationResponse;
    const credentialId = bufferToBase64Url(credential.rawId);
    const clientDataJSON = bufferToBase64Url(response.clientDataJSON);
    const attestationObject = bufferToBase64Url(response.attestationObject);

    // Send credential to server for verification and storage
    const verificationBody = {
      userId,
      credentialId,
      clientDataJSON,
      attestationObject,
      rawId: credentialId,
    };
    const { data: verifyData, error: verifyError } =
      await retryPasskeyRegistrationVerification(verificationBody);

    if (verifyError || !verifyData?.success) {
      return { credentialId: "", success: false, error: verifyError?.message || "Failed to verify passkey" };
    }

    return { credentialId, success: true };
  } catch (error) {
    return {
      credentialId: "",
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred"
    };
  }
}

/**
 * Authenticate using a passkey
 */
export async function authenticateWithPasskey(userId?: string): Promise<{ success: boolean; userId?: string; error?: string }> {
  if (!isWebAuthnSupported()) {
    return { success: false, error: "WebAuthn is not supported in this browser" };
  }

  try {
    // Get authentication options from server
    const { data: optionsData, error: optionsError } = await supabase.functions.invoke("webauthn-authenticate", {
      body: { userId },
    });

    if (
      optionsError || !optionsData?.options ||
      typeof optionsData?.ceremonyId !== "string"
    ) {
      return { success: false, error: optionsError?.message || "Failed to get authentication options" };
    }

    const options = optionsData.options as CredentialRequestOptions;
    const ceremonyId = optionsData.ceremonyId as string;

    // Convert base64url challenge to ArrayBuffer
    if (options.publicKey && typeof options.publicKey.challenge === "string") {
      options.publicKey.challenge = base64UrlToBuffer(options.publicKey.challenge);
    }

    // Convert allowCredentials IDs to ArrayBuffer
    if (options.publicKey?.allowCredentials) {
      options.publicKey.allowCredentials = options.publicKey.allowCredentials.map(cred => ({
        ...cred,
        id: typeof cred.id === "string"
          ? base64UrlToBuffer(cred.id)
          : cred.id,
      }));
    }

    // Get credential
    const credential = (await navigator.credentials.get(options)) as PublicKeyCredential | null;

    if (!credential) {
      return { success: false, error: "Failed to authenticate with passkey" };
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
    const { data: verifyData, error: verifyError } = await supabase.functions.invoke("webauthn-verify-auth", {
      body: {
        ceremonyId,
        credentialId,
        clientDataJSON,
        authenticatorData,
        signature,
        userHandle,
      },
    });

    if (
      verifyError || verifyData?.assertionVerified !== true ||
      typeof verifyData?.exchangeTokenHash !== "string" ||
      verifyData?.exchangeType !== "magiclink"
    ) {
      return { success: false, error: verifyError?.message || "Failed to verify authentication" };
    }

    const { data: exchangeData, error: exchangeError } =
      await supabase.auth.verifyOtp({
        token_hash: verifyData.exchangeTokenHash,
        type: "magiclink",
      });
    if (exchangeError || !exchangeData.session?.user?.id) {
      return {
        success: false,
        error: exchangeError?.message || "Failed to establish authenticated session",
      };
    }

    return { success: true, userId: exchangeData.session.user.id };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred"
    };
  }
}
