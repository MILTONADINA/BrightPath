/**
 * Feature 42 FR-014 (AC BP-BLUEPRINT-0381-R02-AC-001,
 * BP-BLUEPRINT-0419-FRESH006-AC-002): a local biometric result never creates
 * server elevation, and identity-opaque recovery never reveals whether an
 * account exists.
 *
 * - the step-up dialog offers only current password + TOTP, states the
 *   purpose and the 15-minute window, and reports elevation only after the
 *   NestJS `/elevate` ceremony answers 200 for the same purpose;
 * - a caller-supplied biometric flag is never forwarded;
 * - recovery start yields the same result for every address.
 */
import { createElement } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StepUpDialog } from '@/components/web-session/StepUpDialog';
import { elevateBffSession, type BffElevationInput } from './bff-elevation';
import { CEREMONY_COPY, enrollMfaFactor, startRecovery } from './bff-ceremonies-client';
import { clearCsrfProof, getCsrfProof, setCsrfProof } from './csrf-proof';
import { STATUS_THROTTLE_RETRIES } from './status-throttle-retry';

const CSRF = 'D'.repeat(43);
const FACTOR = '1b2c3d4e-5f60-4a7b-8c9d-0e1f2a3b4c5d';
const ROTATED_CSRF = 'R'.repeat(43);
const STATUS = {
  principal: {
    userId: FACTOR,
    tenantId: null,
    role: 'admin',
    mustChangePassword: false,
    assurance: 'aal2',
    mfaRequired: false,
    subjectReference: 'S'.repeat(43),
  },
  csrfToken: ROTATED_CSRF,
};

function elevateFetch(status: number, purpose = 'ROLE_GRANT') {
  return vi.fn(
    async (url: string, _init: RequestInit) =>
      ({
        status,
        json: async () =>
          url.endsWith('/status')
            ? STATUS
            : { purpose, expires_at: new Date(Date.now() + 900_000).toISOString() },
      }) as Response
  );
}

function renderDialog(onElevated: (expiresAt: string) => void) {
  return render(
    createElement(StepUpDialog, {
      open: true,
      purpose: 'ROLE_GRANT',
      factors: [{ ref: FACTOR, label: 'Phone' }],
      onClose: () => undefined,
      onElevated,
    })
  );
}

function fillAndSubmit(code = '123456') {
  fireEvent.change(document.querySelector('#step-up-password')!, {
    target: { value: 'current-password' },
  });
  fireEvent.change(document.querySelector('#step-up-code')!, { target: { value: code } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
}

describe('FR-014 local biometric success never creates elevation', () => {
  let credentialsGet: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    setCsrfProof(CSRF);
    credentialsGet = vi.fn(async () => ({ type: 'public-key' }));
    Object.defineProperty(navigator, 'credentials', {
      value: { get: credentialsGet },
      configurable: true,
    });
  });
  afterEach(() => {
    cleanup();
    clearCsrfProof();
    vi.unstubAllGlobals();
  });

  it('a biometric flag from the caller is never sent to the server', async () => {
    const fetchMock = elevateFetch(200);
    const input = {
      purpose: 'ROLE_GRANT',
      password: 'pw',
      factorRef: FACTOR,
      code: '123456',
      biometric: true,
    };
    const outcome = await elevateBffSession(input as BffElevationInput, fetchMock);
    expect(outcome.kind).toBe('elevated');
    const sent = JSON.parse(String(fetchMock.mock.calls[0][1].body)) as Record<string, unknown>;
    expect(Object.keys(sent).sort()).toEqual(['code', 'factor_ref', 'password', 'purpose']);
  });

  it('a 200 for another purpose is not elevation', async () => {
    const outcome = await elevateBffSession(
      { purpose: 'ROLE_GRANT', password: 'pw', factorRef: FACTOR, code: '123456' },
      elevateFetch(200, 'TENANT_LIFECYCLE')
    );
    expect(outcome).toEqual({ kind: 'denied' });
  });

  it("step-up rotation continuity: the next ceremony uses the current handle's CSRF", async () => {
    let cookieRotated = false;
    const statuses: number[] = [];
    const fetcher = vi.fn(async (url: string, init: RequestInit) => {
      let status = 200;
      let response: unknown;
      if (url.endsWith('/elevate')) {
        cookieRotated = true;
        response = { purpose: 'FACTOR_CHANGE', expires_at: '2099-01-01T00:00:00.000Z' };
      } else if (url.endsWith('/status') && init.method === 'GET') {
        response = STATUS;
      } else {
        const expected = cookieRotated ? ROTATED_CSRF : CSRF;
        status = new Headers(init.headers).get('x-bp-csrf') === expected ? 200 : 403;
        response = {
          factor_ref: FACTOR,
          otpauth_uri: 'otpauth://totp/BrightPath?secret=JBSWY3DPEHPK3PXP',
          expires_at: '2099-01-01T00:00:00.000Z',
        };
      }
      statuses.push(status);
      return new Response(JSON.stringify(response), { status });
    });
    expect(
      await elevateBffSession(
        { purpose: 'FACTOR_CHANGE', password: 'pw', factorRef: FACTOR, code: '123456' },
        fetcher
      )
    ).toMatchObject({ kind: 'elevated', purpose: 'FACTOR_CHANGE' });
    const next = await enrollMfaFactor(FACTOR, fetcher);
    console.log(
      `STEPUP_CONTINUITY rotation=${cookieRotated} ok=${next.ok} statuses=${statuses.join(',')} csrfCurrent=${getCsrfProof() === ROTATED_CSRF}`
    );
    expect(next.ok).toBe(true);
    expect(getCsrfProof()).toBe(ROTATED_CSRF);
    expect(statuses).toEqual([200, 200, 200]);
    expect(fetcher.mock.calls.map(([url]) => url.split('/').pop())).toEqual([
      'elevate',
      'status',
      'enroll',
    ]);
    expect(fetcher.mock.calls[1][1]).toMatchObject({
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
      redirect: 'error',
    });
  });

  it.each([
    [0, 'unavailable'],
    [200, 'denied'],
    [401, 'denied'],
    [403, 'denied'],
    [429, 'rate_limited'],
    [503, 'unavailable'],
  ])('step-up cannot continue when post-rotation status is %s', async (status, kind) => {
    vi.useFakeTimers();
    try {
      const fetcher = vi.fn(async (url: string) => {
        if (url.endsWith('/elevate'))
          return new Response(
            JSON.stringify({ purpose: 'FACTOR_CHANGE', expires_at: '2099-01-01T00:00:00.000Z' })
          );
        if (status === 0) throw new TypeError('network');
        return new Response(JSON.stringify({ csrfToken: 'malformed' }), { status });
      });
      const elevating = elevateBffSession(
        { purpose: 'FACTOR_CHANGE', password: 'pw', factorRef: FACTOR, code: '123456' },
        fetcher
      );
      await vi.runAllTimersAsync();
      expect(await elevating).toEqual({ kind });
      expect(getCsrfProof()).toBeNull();
      // INV-SEC-197: a 429 re-read is retried within bounds before it is reported; other answers are final.
      const reads = status === 429 ? 1 + STATUS_THROTTLE_RETRIES : 1;
      expect(fetcher.mock.calls.map(([url]) => url.split('/').pop())).toEqual([
        'elevate',
        ...Array<string>(reads).fill('status'),
      ]);
      expect(await enrollMfaFactor(FACTOR, fetcher)).toEqual({ ok: false, failure: 'reauth' });
      expect(fetcher).toHaveBeenCalledTimes(1 + reads);
    } finally {
      vi.useRealTimers();
    }
  });

  it('step-up waits for the rotated proof before reporting elevation', async () => {
    let releaseStatus: (response: Response) => void = () => {
      throw new Error('status not started');
    };
    const pendingStatus = new Promise<Response>((resolve) => {
      releaseStatus = resolve;
    });
    const fetcher = vi.fn(async (url: string) =>
      url.endsWith('/status')
        ? pendingStatus
        : new Response(
            JSON.stringify({ purpose: 'FACTOR_CHANGE', expires_at: '2099-01-01T00:00:00.000Z' })
          )
    );
    let settled = false;
    const outcome = elevateBffSession(
      { purpose: 'FACTOR_CHANGE', password: 'pw', factorRef: FACTOR, code: '123456' },
      fetcher
    ).then((result) => {
      settled = true;
      return result;
    });
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
    expect(settled).toBe(false);
    expect(getCsrfProof()).toBeNull();
    releaseStatus(new Response(JSON.stringify(STATUS)));
    expect(await outcome).toMatchObject({ kind: 'elevated' });
    expect(getCsrfProof()).toBe(ROTATED_CSRF);
  });

  it('the dialog states the purpose and window and offers no biometric or fallback option', () => {
    renderDialog(() => undefined);
    expect(screen.getByText(CEREMONY_COPY.stepUp)).toBeTruthy();
    expect(CEREMONY_COPY.stepUp).toContain('15 minutes');
    expect(screen.getByText(/Change a person's role or access/)).toBeTruthy();
    const buttons = screen.getAllByRole('button').map((b) => b.textContent ?? '');
    for (const label of buttons)
      expect(label).not.toMatch(/biometric|fingerprint|face|passkey|sms|text me|email me/i);
    expect(credentialsGet).not.toHaveBeenCalled();
  });

  it('a denied ceremony never reports elevation, whatever the device says', async () => {
    vi.stubGlobal('fetch', elevateFetch(401));
    const onElevated = vi.fn();
    renderDialog(onElevated);
    fillAndSubmit();
    await screen.findByText('Your password or authenticator code could not be verified.');
    expect(onElevated).not.toHaveBeenCalled();
    expect(credentialsGet).not.toHaveBeenCalled();
    // The single-use code is cleared, never resubmitted.
    expect((document.querySelector('#step-up-code') as HTMLInputElement).value).toBe('');
  });

  it('throttled step-up is announced', async () => {
    vi.stubGlobal('fetch', elevateFetch(429));
    renderDialog(vi.fn());
    fillAndSubmit();
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(CEREMONY_COPY.throttled);
  });

  it("only the server's 200 for the same purpose elevates", async () => {
    const fetchMock = elevateFetch(200);
    vi.stubGlobal('fetch', fetchMock);
    const onElevated = vi.fn();
    renderDialog(onElevated);
    fillAndSubmit();
    await waitFor(() => expect(onElevated).toHaveBeenCalledTimes(1));
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/auth/web-session/elevate');
    expect(new Headers(fetchMock.mock.calls[0][1].headers).get('x-bp-csrf')).toBe(CSRF);
  });
});

describe('FR-014 identity-opaque recovery', () => {
  it('existing and unknown addresses produce the same result', async () => {
    const fetchMock = vi.fn(
      async () =>
        ({ status: 202, json: async () => ({ message: CEREMONY_COPY.identityOpaque }) }) as Response
    );
    const known = await startRecovery('known@example.test', fetchMock);
    const unknown = await startRecovery('nobody@example.test', fetchMock);
    expect(known).toEqual(unknown);
    expect(known).toEqual({ ok: true, value: null });
  });
});
