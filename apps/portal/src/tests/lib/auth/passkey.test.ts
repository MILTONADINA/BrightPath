/**
 * Tests for passkey.ts
 *
 * Mocks supabase functions.invoke and navigator.credentials to test
 * isWebAuthnSupported, registerPasskey, and authenticateWithPasskey.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    functions: {
      invoke: vi.fn(),
    },
    auth: {
      verifyOtp: vi.fn(),
    },
  },
}));

import { supabase } from '@/lib/auth/supabase-client';
import {
  isWebAuthnSupported,
  registerPasskey,
  authenticateWithPasskey,
} from '@/lib/auth/passkey';

const mockInvoke = vi.mocked(supabase.functions.invoke);
const mockVerifyOtp = vi.mocked(supabase.auth.verifyOtp);

// Helper to make a minimal ArrayBuffer-like
const makeBuffer = () => new ArrayBuffer(16);

describe('Passkey', () => {
  beforeEach(() => {
    mockInvoke.mockReset();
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

      mockInvoke.mockResolvedValue({ data: null, error: new Error('Function error') as any });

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

      const challengeBuffer = makeBuffer();
      // base64url encode a challenge
      const b64Challenge = btoa('test-challenge').replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
      const b64UserId = btoa('user-1').replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');

      mockInvoke.mockResolvedValue({
        data: {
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
        error: null,
      });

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

      const b64Challenge = btoa('challenge').replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
      const b64UserId = btoa('user-1').replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');

      // First invoke: registration options
      // Second invoke: verification
      mockInvoke
        .mockResolvedValueOnce({
          data: {
            options: {
              publicKey: {
                challenge: b64Challenge,
                user: { id: b64UserId, name: 'alice', displayName: 'Alice' },
                rp: { name: 'Test', id: 'localhost' },
                pubKeyCredParams: [],
              },
            },
          },
          error: null,
        })
        .mockResolvedValueOnce({ data: null, error: new Error('Verification failed') as any })
        .mockResolvedValueOnce({ data: null, error: new Error('Verification failed') as any });

      const mockCredential = {
        rawId: makeBuffer(),
        response: {
          clientDataJSON: makeBuffer(),
          attestationObject: makeBuffer(),
        },
        type: 'public-key',
      };
      Object.defineProperty(navigator, 'credentials', {
        value: { create: vi.fn().mockResolvedValue(mockCredential), get: vi.fn() },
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
      const b64Challenge = btoa('challenge').replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
      const b64UserId = btoa('user-1').replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
      mockInvoke
        .mockResolvedValueOnce({
          data: {
            options: {
              publicKey: {
                challenge: b64Challenge,
                user: { id: b64UserId, name: 'alice', displayName: 'Alice' },
                rp: { name: 'Test', id: 'localhost' },
                pubKeyCredParams: [],
              },
            },
          },
          error: null,
        })
        .mockResolvedValueOnce({ data: null, error: new Error('response lost') as any })
        .mockResolvedValueOnce({ data: { success: true, recovered: true }, error: null });
      const mockCredential = {
        rawId: makeBuffer(),
        response: {
          clientDataJSON: makeBuffer(),
          attestationObject: makeBuffer(),
        },
        type: 'public-key',
      };
      Object.defineProperty(navigator, 'credentials', {
        value: { create: vi.fn().mockResolvedValue(mockCredential), get: vi.fn() },
        configurable: true,
        writable: true,
      });

      const result = await registerPasskey('user-1', 'alice', 'Alice Wanjiku');
      expect(result.success).toBe(true);
      expect(mockInvoke.mock.calls[1][1]?.body).toEqual(
        mockInvoke.mock.calls[2][1]?.body,
      );
    });

    it('converts excludeCredentials[].id from base64url to ArrayBuffer before create', async () => {
      Object.defineProperty(window, 'PublicKeyCredential', {
        value: class {},
        configurable: true,
        writable: true,
      });

      const b64Challenge = btoa('challenge').replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
      const b64UserId = btoa('user-1').replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
      const b64ExcludeId = btoa('existing-cred').replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');

      mockInvoke.mockResolvedValueOnce({
        data: {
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
        error: null,
      });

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

      mockInvoke.mockResolvedValue({ data: null, error: new Error('No options') as any });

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

      const b64Challenge = btoa('challenge').replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
      mockInvoke.mockResolvedValue({
        data: {
          ceremonyId: 'ceremony-null-credential',
          options: {
            publicKey: {
              challenge: b64Challenge,
              allowCredentials: [],
            },
          },
        },
        error: null,
      });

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

      const b64Challenge = btoa('challenge').replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
      mockInvoke
        .mockResolvedValueOnce({
          data: {
            ceremonyId: 'ceremony-success',
            options: { publicKey: { challenge: b64Challenge, allowCredentials: [] } },
          },
          error: null,
        })
        .mockResolvedValueOnce({
          data: {
            assertionVerified: true,
            exchangeTokenHash: 'one-use-token-hash',
            exchangeType: 'magiclink',
          },
          error: null,
        });
      mockVerifyOtp.mockResolvedValue({
        data: {
          user: { id: 'user-verified' } as any,
          session: { user: { id: 'user-verified' } } as any,
        },
        error: null,
      });

      const mockCredential = {
        rawId: makeBuffer(),
        response: {
          clientDataJSON: makeBuffer(),
          authenticatorData: makeBuffer(),
          signature: makeBuffer(),
          userHandle: null,
        },
        type: 'public-key',
      };
      Object.defineProperty(navigator, 'credentials', {
        value: { create: vi.fn(), get: vi.fn().mockResolvedValue(mockCredential) },
        configurable: true,
        writable: true,
      });

      const result = await authenticateWithPasskey('user-1');
      expect(result.success).toBe(true);
      expect(result.userId).toBe('user-verified');
      expect(mockInvoke.mock.calls[1][1]?.body).toMatchObject({
        ceremonyId: 'ceremony-success',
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
      mockInvoke
        .mockResolvedValueOnce({
          data: {
            ceremonyId: 'ceremony-failed-exchange',
            options: { publicKey: { challenge: 'Y2hhbGxlbmdl', allowCredentials: [] } },
          },
          error: null,
        })
        .mockResolvedValueOnce({
          data: {
            assertionVerified: true,
            exchangeTokenHash: 'one-use-token-hash',
            exchangeType: 'magiclink',
          },
          error: null,
        });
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
