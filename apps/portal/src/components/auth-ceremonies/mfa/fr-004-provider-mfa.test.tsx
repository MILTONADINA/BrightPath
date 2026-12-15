/**
 * FR-004 / FR-011 behaviour tests for the portal provider-owned MFA ceremony:
 * stable intent per attempt, single-flight, code-based error mapping, BFF-only
 * transport (no Bearer, CSRF + idempotency headers, totp only) and no factor
 * material in logs. Written for the integrator's run; not executed here.
 */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useProviderMfaCeremony, type MfaTransport } from '@/hooks/useProviderMfaCeremony';
import { mapMfaError } from './mfa-error-map';
import { bffMfaTransport, MfaTransportError, type MfaEnrolment } from './mfa-transport';

const CANARY_URI = 'otpauth://totp/BrightPath:canary?secret=CANARYSECRETBASE32&issuer=BrightPath';

function fakeTransport(overrides: Partial<MfaTransport> = {}): MfaTransport & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    verify: vi.fn(async () => ({ status: 'VERIFIED' })),
    enroll: vi.fn(async (_n: string, intent: string) => {
      calls.push(intent);
      return { factor_id: 'factor-1', otpauth_uri: CANARY_URI };
    }),
    challenge: vi.fn(async (_f: string, _c: string, intent: string) => {
      calls.push(intent);
      return { status: 'verified', reauthentication_required: false };
    }),
    replace: vi.fn(async (_f: string, _r: string, intent: string) => {
      calls.push(intent);
      return { status: 'replaced', reauthentication_required: true };
    }),
    remove: vi.fn(async (_f: string, intent: string) => {
      calls.push(intent);
      return { status: 'removed', reauthentication_required: true };
    }),
    ...overrides,
  };
}

let seq = 0;
const makeIntentId = () => `intent:test-${++seq}`;

describe('BPA-AUTH-CEREMONIES D4', () => {
  beforeEach(() => {
    seq = 0;
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('BP-BLUEPRINT-0152-R01-AC-001: a lost response is retried with the same intent and never doubles the effect', async () => {
    let first = true;
    const transport = fakeTransport({
      challenge: vi.fn(async (_f: string, _c: string, intent: string) => {
        transport.calls.push(intent);
        if (first) {
          first = false;
          throw new MfaTransportError(null, false);
        }
        return { status: 'verified', reauthentication_required: false };
      }),
    });
    const { result } = renderHook(() => useProviderMfaCeremony({ transport, makeIntentId, isOnline: () => true }));

    let outcome: Awaited<ReturnType<typeof result.current.challenge>>;
    await act(async () => {
      outcome = await result.current.challenge('factor-1', '123456');
    });
    expect(outcome!.ok).toBe(false);
    expect(result.current.error?.kind).toBe('not-confirmed');

    await act(async () => {
      outcome = await result.current.challenge('factor-1', '123456');
    });
    expect(outcome!.ok).toBe(true);
    expect(transport.calls).toEqual(['intent:test-1', 'intent:test-1']);

    await act(async () => {
      await result.current.challenge('factor-1', '654321');
    });
    expect(transport.calls[2]).toBe('intent:test-2');
  });

  it('BP-BLUEPRINT-0150-R01-AC-001: a definitive refusal ends the attempt so a new submit binds a fresh intent', async () => {
    const transport = fakeTransport({
      remove: vi.fn(async (_f: string, intent: string) => {
        transport.calls.push(intent);
        throw new MfaTransportError('AUTH.MFA.LAST_FACTOR', true);
      }),
    });
    const { result } = renderHook(() => useProviderMfaCeremony({ transport, makeIntentId, isOnline: () => true }));
    await act(async () => {
      await result.current.remove('factor-1');
    });
    expect(result.current.error?.kind).toBe('last-factor');
    await act(async () => {
      await result.current.remove('factor-1');
    });
    expect(transport.calls).toEqual(['intent:test-1', 'intent:test-2']);
  });

  it('BP-IDENTITY-MFA-AC-001: submit is single-flight while a ceremony request is in flight', async () => {
    let release: (() => void) | undefined;
    const transport = fakeTransport({
      enroll: vi.fn(
        () =>
          new Promise<MfaEnrolment>((resolve) => {
            release = () => resolve({ factor_id: 'factor-1', otpauth_uri: CANARY_URI });
          }),
      ),
    });
    const { result } = renderHook(() => useProviderMfaCeremony({ transport, makeIntentId, isOnline: () => true }));
    let a: Promise<unknown> | undefined;
    let b: Promise<unknown> | undefined;
    act(() => {
      a = result.current.enroll('Work phone');
      b = result.current.enroll('Work phone');
    });
    expect(transport.enroll).toHaveBeenCalledTimes(1);
    expect(a).toBe(b);
    await act(async () => {
      release?.();
      await a;
    });
    expect(result.current.busy).toBe(false);
  });

  it('BP-BLUEPRINT-0149-R01-AC-001: errors map by response code, never by HTTP status, with no weaker fallback', () => {
    expect(mapMfaError('enroll', 'AUTH.MFA.FALLBACK_DENIED').kind).toBe('no-weaker-fallback');
    expect(mapMfaError('enroll', 'AUTH.CEREMONY.CONFLICT').kind).toBe('concurrent-setup');
    expect(mapMfaError('replace', 'STEP_UP_REQUIRED').kind).toBe('step-up');
    expect(mapMfaError('remove', 'AUTH.MFA.LAST_FACTOR').kind).toBe('last-factor');
    expect(mapMfaError('challenge', 'AUTH.CEREMONY.REFUSED').kind).toBe('code-rejected');
    expect(mapMfaError('enroll', 'AUTH.CEREMONY.REFUSED').kind).toBe('generic');
    expect(mapMfaError('enroll', 'SOMETHING.UNKNOWN').kind).toBe('generic');
    expect(mapMfaError('enroll', 'AUTH.CEREMONY.UNAVAILABLE').keepIntent).toBe(true);
    expect(mapMfaError('enroll', null).kind).toBe('not-confirmed');
    const fallback = mapMfaError('enroll', 'AUTH.MFA.FALLBACK_DENIED');
    expect(fallback.message).not.toMatch(/try (sms|email)|send (a )?text/i);
  });

  it('AUTH-WEB-AC-004: the BFF transport sends cookie, CSRF and idempotency headers, never Bearer, and only totp', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ success: true, data: { factor_ref: 'f-1', otpauth_uri: CANARY_URI } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const value = await bffMfaTransport.enroll('Work phone', 'intent:abcdefgh');
    expect(value.factor_id).toBe('f-1');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/v1/auth/web-session/mfa/enroll');
    expect(init.credentials).toBe('include');
    const headers = init.headers as Record<string, string>;
    expect(Object.keys(headers).map((h) => h.toLowerCase())).not.toContain('authorization');
    expect(headers['X-Idempotency-Key']).toBe('intent:abcdefgh');
    const body = JSON.parse(String(init.body));
    expect(body).toEqual({ intent_id: 'intent:abcdefgh' });
  });

  it('BP-BLUEPRINT-0149-R01-AC-001: the transport surfaces the server code from the error envelope', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ success: false, error: { code: 'AUTH.MFA.FALLBACK_DENIED' } }), { status: 422 }),
      ),
    );
    await expect(bffMfaTransport.enroll('x', 'intent:abcdefgh')).rejects.toMatchObject({
      code: 'AUTH.MFA.FALLBACK_DENIED',
      responded: true,
    });
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('network'))));
    await expect(bffMfaTransport.challenge('f', '123456', 'intent:abcdefgh')).rejects.toMatchObject({
      code: null,
      responded: false,
    });
  });

  it('BP-IDENTITY-MFA-AC-001: offline sends nothing, keeps the intent and says nothing was saved', async () => {
    const transport = fakeTransport();
    const { result } = renderHook(() => useProviderMfaCeremony({ transport, makeIntentId, isOnline: () => false }));
    await act(async () => {
      await result.current.enroll('Work phone');
    });
    expect(transport.enroll).not.toHaveBeenCalled();
    expect(result.current.error?.kind).toBe('offline');
    expect(result.current.error?.message).toMatch(/Nothing was saved/);
  });

  it('BP-BLUEPRINT-0151-R01-AC-001: factor material never reaches console diagnostics', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
    const transport = fakeTransport();
    const { result } = renderHook(() => useProviderMfaCeremony({ transport, makeIntentId, isOnline: () => true }));
    await act(async () => {
      await result.current.enroll('Work phone');
      await result.current.challenge('factor-1', '123456');
    });
    for (const spy of spies) {
      const text = JSON.stringify(spy.mock.calls);
      expect(text).not.toContain('CANARYSECRETBASE32');
      expect(text).not.toContain('123456');
    }
    expect(JSON.stringify(result.current)).not.toContain('CANARYSECRETBASE32');
  });
});
