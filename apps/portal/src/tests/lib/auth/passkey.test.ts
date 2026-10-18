/**
 * Tests for passkey.ts
 *
 * Mocks the canonical Nest transport and navigator.credentials to test
 * isWebAuthnSupported, registerPasskey, and authenticateWithPasskey.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: {
      verifyOtp: vi.fn(),
    },
  },
}));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { post: vi.fn() },
}));

import { supabase } from '@/lib/auth/supabase-client';
import { backendApi } from '@/lib/api/backendApi';
import {
  isWebAuthnSupported,
  registerPasskey,
  authenticateWithPasskey,
} from '@/lib/auth/passkey';

const mockPost = vi.mocked(backendApi.post);
const mockVerifyOtp = vi.mocked(supabase.auth.verifyOtp);

// Helper to make a minimal ArrayBuffer-like
const makeBuffer = () => new ArrayBuffer(16);

describe('Passkey', () => {
  beforeEach(() => {
    mockPost.mockReset();
    mockVerifyOtp.mockReset();
  });

  // ============================================================================
  // isWebAuthnSupported
  // ============================================================================

  describe('isWebAuthnSupported', () => {
    it('returns true when PublicKeyCredential and navigator.credentials.create exist', () => {
      // jsdom doesn't support WebAuthn — simulate it
      Object.defineProperty(window, 'PublicKeyCredential', {
        value: class PublicKeyCredential {},
        configurable: true,
        writable: true,
      });
      Object.defineProperty(navigator, 'credentials', {
        value: { create: vi.fn(), get: vi.fn() },
        configurable: true,
        writable: true,
      });
      expect(isWebAuthnSupported()).toBe(true);
    });

    it('returns false when PublicKeyCredential is undefined', () => {
      Object.defineProperty(window, 'PublicKeyCredential', {
        value: undefined,
        configurable: true,
        writable: true,
      });
      expect(isWebAuthnSupported()).toBe(false);
    });
  });

  // ============================================================================
  // registerPasskey
  // ============================================================================

  describe('registerPasskey', () => {
    it('returns error when WebAuthn is not supported', async () => {
      Object.defineProperty(window, 'PublicKeyCredential', {
        value: undefined,
        configurable: true,
        writable: true,
      });

      const result = await registerPasskey('user-1', 'alice', 'Alice Wanjiku');
      expect(result.success).toBe(false);
      expect(result.error).toBe('WebAuthn is not supported in this browser');
      expect(result.credentialId).toBe('');
    });

    it('returns error when server fails to return registration options', async () => {
      Object.defineProperty(window, 'PublicKeyCredential', {
        value: class {},
        configurable: true,
        writable: true,
      });
      Object.defineProperty(navigator, 'credentials', {
        value: { create: vi.fn(), get: vi.fn() },
        configurable: true,
        writable: true,
      });

      mockPost.mockRejectedValue(new Error('Function error'));

      const result = await registerPasskey('user-1', 'alice', 'Alice Wanjiku');
      expect(result.success).toBe(false);
      expect(result.error).toContain('Function error');
    });

    it('returns error when navigator.credentials.create returns null', async () => {
      Object.defineProperty(window, 'PublicKeyCredential', {
        value: class {},
        configurable: true,
        writable: true,
      });

      // base64url encode a challenge
      const b64Challenge = btoa('test-challenge')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');
      const b64UserId = btoa('user-1')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');

      mockPost.mockResolvedValue({
        data: {
          ceremonyId: 'registration-null-credential',
          options: {
            publicKey: {
              challenge: b64Challenge,
              user: { id: b64UserId, name: 'alice', displayName: 'Alice' },
              rp: { name: 'Test', id: 'localhost' },
              pubKeyCredParams: [],
              authenticatorSelection: {},
            },
          },
        },
      } as any);

      Object.defineProperty(navigator, 'credentials', {
        value: { create: vi.fn().mockResolvedValue(null), get: vi.fn() },
        configurable: true,
        writable: true,
      });

      const result = await registerPasskey('user-1', 'alice', 'Alice Wanjiku');
      expect(result.success).toBe(false);
      expect(result.error).toBe('Failed to create passkey');
    });

    it('returns error when verification fails', async () => {
      Object.defineProperty(window, 'PublicKeyCredential', {
        value: class {},
        configurable: true,
        writable: true,
      });

      const b64Challenge = btoa('challenge')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');
      const b64UserId = btoa('user-1')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');

      // First request: registration options; next two: exact verify retry.
      mockPost
        .mockResolvedValueOnce({
          data: {
            ceremonyId: 'registration-verification-failure',
            options: {
              publicKey: {
                challenge: b64Challenge,
                user: { id: b64UserId, name: 'alice', displayName: 'Alice' },
                rp: { name: 'Test', id: 'localhost' },
                pubKeyCredParams: [],
              },
            },
          },
        } as any)
        .mockRejectedValueOnce(new Error('Verification failed'))
        .mockRejectedValueOnce(new Error('Verification failed'));

      const mockCredential = {
        rawId: makeBuffer(),
        authenticatorAttachment: 'platform',
        getClientExtensionResults: vi.fn().mockReturnValue({}),
        response: {
          clientDataJSON: makeBuffer(),
          attestationObject: makeBuffer(),
        },
        type: 'public-key',
      };
      Object.defineProperty(navigator, 'credentials', {
        value: {
          create: vi.fn().mockResolvedValue(mockCredential),
          get: vi.fn(),
        },
        configurable: true,
        writable: true,
      });

      const result = await registerPasskey('user-1', 'alice', 'Alice Wanjiku');
      expect(result.success).toBe(false);
    });

    it('retries the identical registration verification after an ambiguous response', async () => {
      Object.defineProperty(window, 'PublicKeyCredential', {
        value: class {},
        configurable: true,
        writable: true,
      });
      const b64Challenge = btoa('challenge')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');
      const b64UserId = btoa('user-1')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');
      mockPost
        .mockResolvedValueOnce({
          data: {
            ceremonyId: 'registration-response-loss',
            options: {
              publicKey: {
                challenge: b64Challenge,
                user: { id: b64UserId, name: 'alice', displayName: 'Alice' },
                rp: { name: 'Test', id: 'localhost' },
                pubKeyCredParams: [],
              },
            },
          },
        } as any)
        .mockRejectedValueOnce(new Error('response lost'))
        .mockResolvedValueOnce({
          data: { success: true, recovered: true },
        } as any);
      const mockCredential = {
        rawId: makeBuffer(),
        authenticatorAttachment: 'platform',
        getClientExtensionResults: vi.fn().mockReturnValue({}),
        response: {
          clientDataJSON: makeBuffer(),
          attestationObject: makeBuffer(),
        },
        type: 'public-key',
      };
      Object.defineProperty(navigator, 'credentials', {
        value: {
          create: vi.fn().mockResolvedValue(mockCredential),
          get: vi.fn(),
        },
        configurable: true,
        writable: true,
      });

      const result = await registerPasskey('user-1', 'alice', 'Alice Wanjiku');
      expect(result.success).toBe(true);
      expect(mockPost.mock.calls.map(([path]) => path)).toEqual([
        '/auth/passkeys/registration/options',
        '/auth/passkeys/registration/verify',
        '/auth/passkeys/registration/verify',
      ]);
      expect(mockPost.mock.calls[0][1]).toEqual({ name: 'Alice Wanjiku' });
      expect(mockPost.mock.calls[1][1]).toMatchObject({
        ceremonyId: 'registration-response-loss',
      });
      expect(mockPost.mock.calls[1][1]).not.toHaveProperty('userId');
      expect(mockPost.mock.calls[1][1]).toEqual(mockPost.mock.calls[2][1]);
    });

    it('converts excludeCredentials[].id from base64url to ArrayBuffer before create', async () => {
      Object.defineProperty(window, 'PublicKeyCredential', {
        value: class {},
        configurable: true,
        writable: true,
      });

      const b64Challenge = btoa('challenge')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');
      const b64UserId = btoa('user-1')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');
      const b64ExcludeId = btoa('existing-cred')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');

      mockPost.mockResolvedValueOnce({
        data: {
          ceremonyId: 'registration-exclude-credential',
          options: {
            publicKey: {
              challenge: b64Challenge,
              user: { id: b64UserId, name: 'alice', displayName: 'Alice' },
              rp: { name: 'Test', id: 'localhost' },
              pubKeyCredParams: [],
              excludeCredentials: [{ type: 'public-key', id: b64ExcludeId }],
            },
          },
        },
      } as any);

      const createMock = vi.fn().mockResolvedValue(null);
      Object.defineProperty(navigator, 'credentials', {
        value: { create: createMock, get: vi.fn() },
        configurable: true,
        writable: true,
      });

      await registerPasskey('user-1', 'alice', 'Alice Wanjiku');

      const passedOptions = createMock.mock.calls[0][0];
      const passedId = passedOptions.publicKey.excludeCredentials[0].id;
      expect(passedId).toBeInstanceOf(ArrayBuffer);
      expect((passedId as ArrayBuffer).byteLength).toBe('existing-cred'.length);
    });
  });

  // ============================================================================
  // authenticateWithPasskey
  // ============================================================================

  describe('authenticateWithPasskey', () => {
    it('returns error when WebAuthn is not supported', async () => {
      Object.defineProperty(window, 'PublicKeyCredential', {
        value: undefined,
        configurable: true,
        writable: true,
      });

      const result = await authenticateWithPasskey();
      expect(result.success).toBe(false);
      expect(result.error).toBe('WebAuthn is not supported in this browser');
    });

    it('returns error when server fails to provide auth options', async () => {
      Object.defineProperty(window, 'PublicKeyCredential', {
        value: class {},
        configurable: true,
        writable: true,
      });
      Object.defineProperty(navigator, 'credentials', {
        value: { create: vi.fn(), get: vi.fn() },
        configurable: true,
        writable: true,
      });

      mockPost.mockRejectedValue(new Error('No options'));

      const result = await authenticateWithPasskey('user-1');
      expect(result.success).toBe(false);
      expect(result.error).toContain('No options');
    });

    it('returns error when navigator.credentials.get returns null', async () => {
      Object.defineProperty(window, 'PublicKeyCredential', {
        value: class {},
        configurable: true,
        writable: true,
      });

      const b64Challenge = btoa('challenge')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');
      mockPost.mockResolvedValue({
        data: {
          ceremonyId: 'ceremony-null-credential',
          options: {
            publicKey: {
              challenge: b64Challenge,
              allowCredentials: [],
            },
          },
        },
      } as any);

      Object.defineProperty(navigator, 'credentials', {
        value: { create: vi.fn(), get: vi.fn().mockResolvedValue(null) },
        configurable: true,
        writable: true,
      });

      const result = await authenticateWithPasskey('user-1');
      expect(result.success).toBe(false);
      expect(result.error).toBe('Failed to authenticate with passkey');
    });

    it('returns success with userId when verification passes', async () => {
      Object.defineProperty(window, 'PublicKeyCredential', {
        value: class {},
        configurable: true,
        writable: true,
      });

      const b64Challenge = btoa('challenge')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');
      mockPost
        .mockResolvedValueOnce({
          data: {
            ceremonyId: 'ceremony-success',
            options: {
              publicKey: { challenge: b64Challenge, allowCredentials: [] },
            },
          },
        } as any)
        .mockResolvedValueOnce({
          data: {
            assertionVerified: true,
            exchangeTokenHash: 'one-use-token-hash',
            exchangeType: 'magiclink',
          },
        } as any);
      mockVerifyOtp.mockResolvedValue({
        data: {
          user: { id: 'user-verified' } as any,
          session: { user: { id: 'user-verified' } } as any,
        },
        error: null,
      });

      const mockCredential = {
        rawId: makeBuffer(),
        authenticatorAttachment: 'platform',
        getClientExtensionResults: vi.fn().mockReturnValue({}),
        response: {
          clientDataJSON: makeBuffer(),
          authenticatorData: makeBuffer(),
          signature: makeBuffer(),
          userHandle: null,
        },
        type: 'public-key',
      };
      Object.defineProperty(navigator, 'credentials', {
        value: {
          create: vi.fn(),
          get: vi.fn().mockResolvedValue(mockCredential),
        },
        configurable: true,
        writable: true,
      });

      const result = await authenticateWithPasskey('user-1');
      expect(result.success).toBe(true);
      expect(result.userId).toBe('user-verified');
      expect(mockPost.mock.calls.map(([path]) => path)).toEqual([
        '/auth/passkeys/authentication/options',
        '/auth/passkeys/authentication/verify',
      ]);
      expect(mockPost.mock.calls[1][1]).toMatchObject({
        ceremonyId: 'ceremony-success',
      });
      expect(mockPost.mock.calls[0][2]).toMatchObject({
        skipAuthentication: true,
      });
      expect(mockPost.mock.calls[1][2]).toMatchObject({
        skipAuthentication: true,
      });
      expect(mockVerifyOtp).toHaveBeenCalledWith({
        token_hash: 'one-use-token-hash',
        type: 'magiclink',
      });
    });

    it('does not report authentication success when exchange redemption fails', async () => {
      Object.defineProperty(window, 'PublicKeyCredential', {
        value: class {},
        configurable: true,
        writable: true,
      });
      Object.defineProperty(navigator, 'credentials', {
        value: {
          create: vi.fn(),
          get: vi.fn().mockResolvedValue({
            rawId: makeBuffer(),
            authenticatorAttachment: 'platform',
            getClientExtensionResults: vi.fn().mockReturnValue({}),
            response: {
              clientDataJSON: makeBuffer(),
              authenticatorData: makeBuffer(),
              signature: makeBuffer(),
              userHandle: null,
            },
            type: 'public-key',
          }),
        },
        configurable: true,
        writable: true,
      });
      mockPost
        .mockResolvedValueOnce({
          data: {
            ceremonyId: 'ceremony-failed-exchange',
            options: {
              publicKey: { challenge: 'Y2hhbGxlbmdl', allowCredentials: [] },
            },
          },
        } as any)
        .mockResolvedValueOnce({
          data: {
            assertionVerified: true,
            exchangeTokenHash: 'one-use-token-hash',
            exchangeType: 'magiclink',
          },
        } as any);
      mockVerifyOtp.mockResolvedValue({
        data: { user: null, session: null },
        error: new Error('exchange rejected') as any,
      });

      const result = await authenticateWithPasskey('user-1');
      expect(result.success).toBe(false);
      expect(result.error).toContain('exchange rejected');
    });
  });
});
