/**
 * WebAuthn/Passkey Authentication Utilities
 * Implements FIDO2 passkey registration and authentication
 */

import { supabase } from "@/integrations/supabase/client.ts";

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

/**
 * Check if WebAuthn is supported in the browser
 */
export function isWebAuthnSupported(): boolean {
  return typeof window !== "undefined" && 
         typeof window.PublicKeyCredential !== "undefined" &&
         typeof navigator.credentials !== "undefined" &&
         typeof navigator.credentials.create !== "undefined";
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

    // Convert base64 challenge to ArrayBuffer
    if (options.publicKey && typeof options.publicKey.challenge === "string") {
      options.publicKey.challenge = Uint8Array.from(atob(options.publicKey.challenge), c => c.charCodeAt(0)).buffer;
    }

    // Convert user.id to ArrayBuffer if it's a string
    if (options.publicKey?.user?.id && typeof options.publicKey.user.id === "string") {
      options.publicKey.user.id = Uint8Array.from(atob(options.publicKey.user.id), c => c.charCodeAt(0)).buffer;
    }

    // Create credential
    const credential = (await navigator.credentials.create(options)) as PublicKeyCredential | null;

    if (!credential) {
      return { credentialId: "", success: false, error: "Failed to create passkey" };
    }

    // Convert ArrayBuffers to base64 for transmission
    const response = credential.response as AuthenticatorAttestationResponse;
    const credentialId = btoa(String.fromCharCode(...new Uint8Array(credential.rawId)));
    const clientDataJSON = btoa(String.fromCharCode(...new Uint8Array(response.clientDataJSON)));
    const attestationObject = btoa(String.fromCharCode(...new Uint8Array(response.attestationObject)));

    // Send credential to server for verification and storage
    const { data: verifyData, error: verifyError } = await supabase.functions.invoke("webauthn-verify", {
      body: {
        userId,
        credentialId,
        clientDataJSON,
        attestationObject,
        rawId: credentialId,
      },
    });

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

    if (optionsError || !optionsData?.options) {
      return { success: false, error: optionsError?.message || "Failed to get authentication options" };
    }

    const options = optionsData.options as CredentialRequestOptions;

    // Convert base64 challenge to ArrayBuffer
    if (options.publicKey && typeof options.publicKey.challenge === "string") {
      options.publicKey.challenge = Uint8Array.from(atob(options.publicKey.challenge), c => c.charCodeAt(0)).buffer;
    }

    // Convert allowCredentials IDs to ArrayBuffer
    if (options.publicKey?.allowCredentials) {
      options.publicKey.allowCredentials = options.publicKey.allowCredentials.map(cred => ({
        ...cred,
        id: typeof cred.id === "string" 
          ? Uint8Array.from(atob(cred.id), c => c.charCodeAt(0)).buffer
          : cred.id,
      }));
    }

    // Get credential
    const credential = (await navigator.credentials.get(options)) as PublicKeyCredential | null;

    if (!credential) {
      return { success: false, error: "Failed to authenticate with passkey" };
    }

    // Convert ArrayBuffers to base64 for transmission
    const response = credential.response as AuthenticatorAssertionResponse;
    const credentialId = btoa(String.fromCharCode(...new Uint8Array(credential.rawId)));
    const clientDataJSON = btoa(String.fromCharCode(...new Uint8Array(response.clientDataJSON)));
    const authenticatorData = btoa(String.fromCharCode(...new Uint8Array(response.authenticatorData)));
    const signature = btoa(String.fromCharCode(...new Uint8Array(response.signature)));
    const userHandle = response.userHandle 
      ? btoa(String.fromCharCode(...new Uint8Array(response.userHandle)))
      : undefined;

    // Verify credential with server
    const { data: verifyData, error: verifyError } = await supabase.functions.invoke("webauthn-verify-auth", {
      body: {
        credentialId,
        clientDataJSON,
        authenticatorData,
        signature,
        userHandle,
      },
    });

    if (verifyError || !verifyData?.success) {
      return { success: false, error: verifyError?.message || "Failed to verify authentication" };
    }

    return { success: true, userId: verifyData.userId };
  } catch (error) {
    return { 
      success: false, 
      error: error instanceof Error ? error.message : "Unknown error occurred" 
    };
  }
}

