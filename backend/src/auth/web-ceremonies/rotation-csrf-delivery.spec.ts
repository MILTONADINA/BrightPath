/**
 * INV-SEC-262: a BFF route that rotates the session handle answers the CSRF
 * value bound to the new handle in its own response body.
 *
 * Found by the uncounted hosted-runbook trial on b484ebfad9 (section 11): the
 * release-control step-up rotated the handle, the runbook client kept the CSRF
 * value bound to the old one, and admit-artifact was refused 403 "Web session
 * request refused". The portal re-derives the value from GET /status after a
 * rotation, but a release-restricted runtime refuses /status until a manifest
 * is admitted, so the rotating response is the only admitted carrier.
 *
 * The post-rotation value is taken ONLY from the route's response body and the
 * rotated handle ONLY from its Set-Cookie header; the real BffHttpPolicy then
 * judges the next unsafe request exactly as BffIntakeGate does. Nothing here
 * mints the value the client is expected to send.
 */
jest.mock('./ceremony-context.helper', () => ({
  resolveCeremonyContext: jest.fn(),
}));

import { ForbiddenException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { BffHttpPolicy } from '../bff-http-policy.helper';
import { BffSessionCrypto } from '../bff-session-crypto.helper';
import { resolveCeremonyContext } from './ceremony-context.helper';
import type { CeremonyContext } from './ceremony-context.helper';
import { recordMfaHandleRotation } from './mfa-handle-rotation.helper';
import { ElevationCeremonyController } from './elevation-ceremony.controller';
import { BffMfaChallengeController } from './bff-mfa-challenge.controller';
import { WebSessionMfaCeremonyController } from './mfa-ceremony.controller';
import type { WebCeremoniesRuntime } from './web-ceremonies.runtime';

const ORIGIN = 'https://portal.example.test';
const crypto = new BffSessionCrypto('v1', [
  {
    id: 'v1',
    handleKey: Buffer.alloc(32, 21),
    encryptionKey: Buffer.alloc(32, 22),
  },
]);
const policy = new BffHttpPolicy(ORIGIN, 120, crypto);

function context(): CeremonyContext {
  return {
    userId: '01923e2b-959d-4f50-83e3-27c8dbe3cd2f',
    tenantId: null,
    role: 'authenticated',
    sessionId: '7f0c1d9e-3b5a-4c2d-9e8f-1a2b3c4d5e6f',
    generation: 4,
    handleDigest: 'v1.digest',
  };
}

/** A same-origin unsafe follow-up request, as the runbook driver and portal send it. */
function unsafeRequest(handle: string, csrf: unknown) {
  const headers: Record<string, string> = {
    cookie: `__Host-bp_session=${handle}`,
    origin: ORIGIN,
    'sec-fetch-site': 'same-origin',
    'sec-fetch-mode': 'cors',
    'sec-fetch-dest': 'empty',
    'content-type': 'application/json',
  };
  if (typeof csrf === 'string') headers['x-bp-csrf'] = csrf;
  const rawHeaders = Object.entries(headers).flat();
  return { method: 'POST', headers, rawHeaders } as unknown as Request;
}

/** Reads the rotated handle back from the response's Set-Cookie header only. */
function rotatedHandle(res: { setHeader: jest.Mock }): string {
  const calls = res.setHeader.mock.calls.filter(
    ([name]) => name === 'Set-Cookie',
  );
  expect(calls).toHaveLength(1);
  const match = /^__Host-bp_session=([^;]+);/.exec(String(calls[0][1]));
  expect(match).not.toBeNull();
  return (match as RegExpExecArray)[1];
}

function response() {
  return Object.assign(Object.create(null), {
    set: jest.fn(),
    setHeader: jest.fn(),
  }) as Response & { setHeader: jest.Mock };
}

type Route = {
  name: string;
  call: (
    ctx: CeremonyContext,
    rotate: () => void,
    res: Response,
  ) => Promise<Record<string, unknown>>;
};

const routes: Route[] = [
  {
    name: 'POST /auth/web-session/elevate',
    call: async (ctx, rotate, res) => {
      const runtime = {
        policy,
        context: {},
        elevation: {
          elevate: jest.fn(async () => {
            rotate();
            return { expiresAt: new Date(Date.now() + 900_000) };
          }),
        },
      } as unknown as WebCeremoniesRuntime;
      jest.mocked(resolveCeremonyContext).mockResolvedValue(ctx);
      return (await new ElevationCeremonyController(runtime).elevate(
        {
          purpose: 'PLATFORM_RELEASE_CONTROL',
          password: 'unused-by-this-fake',
          factor_ref: 'f-1',
          code: '123456',
        } as never,
        {} as Request,
        res,
      )) as unknown as Record<string, unknown>;
    },
  },
  {
    name: 'POST /auth/web-session/mfa/challenge',
    call: async (ctx, rotate, res) => {
      const runtime = {
        policy,
        context: {},
        mfa: { challenge: jest.fn(async () => rotate()) },
      } as unknown as WebCeremoniesRuntime;
      jest.mocked(resolveCeremonyContext).mockResolvedValue(ctx);
      return (await new BffMfaChallengeController(runtime).challenge(
        { factor_ref: 'f-1', code: '123456' },
        {} as Request,
        res,
      )) as unknown as Record<string, unknown>;
    },
  },
  {
    name: 'POST /auth/web-session/mfa/verify',
    call: async (ctx, rotate, res) => {
      const runtime = {
        policy,
        context: {},
        mfa: {
          verify: jest.fn(async () => {
            rotate();
            return { status: 'VERIFIED', sessionsRevoked: false };
          }),
        },
      } as unknown as WebCeremoniesRuntime;
      jest.mocked(resolveCeremonyContext).mockResolvedValue(ctx);
      return (await new WebSessionMfaCeremonyController(runtime).verify(
        { factor_ref: 'f-1', code: '123456' },
        {} as Request,
        res,
      )) as unknown as Record<string, unknown>;
    },
  },
];

describe('INV-SEC-262 rotated-handle CSRF delivery', () => {
  beforeEach(() => jest.mocked(resolveCeremonyContext).mockReset());

  it.each(routes)(
    '$name: the next unsafe request passes with the body value and the old value is refused',
    async (route) => {
      const before = crypto.createHandle().handle;
      // What login/status answered for the pre-rotation session.
      const held = policy.csrfToken(before);
      expect(() =>
        policy.assertRequest(unsafeRequest(before, held), before),
      ).not.toThrow();

      const ctx = context();
      const res = response();
      const body = await route.call(
        ctx,
        () =>
          recordMfaHandleRotation(ctx, {
            handle: crypto.createHandle().handle,
            generation: ctx.generation + 1,
            expiresAt: new Date(Date.now() + 60_000),
          }),
        res,
      );
      const after = rotatedHandle(res);
      expect(after).not.toBe(before);

      // The value the client held is refused with the generic intake denial
      // seen in the trial (no release-control code, no audit fact).
      expect(() =>
        policy.assertRequest(unsafeRequest(after, held), after),
      ).toThrow(new ForbiddenException('Web session request refused'));
      // The value answered by the rotating route itself is accepted.
      expect(typeof body.csrfToken).toBe('string');
      expect(() =>
        policy.assertRequest(unsafeRequest(after, body.csrfToken), after),
      ).not.toThrow();
    },
  );

  it.each(routes)(
    '$name: a call that rotated nothing answers no CSRF value and sets no cookie',
    async (route) => {
      const res = response();
      const body = await route.call(context(), () => undefined, res);
      expect(body).not.toHaveProperty('csrfToken');
      expect(res.setHeader).not.toHaveBeenCalledWith(
        'Set-Cookie',
        expect.anything(),
      );
    },
  );

  it('a verify that revoked every session clears the cookie and answers no CSRF value', async () => {
    const ctx = context();
    const res = response();
    jest.mocked(resolveCeremonyContext).mockResolvedValue(ctx);
    const runtime = {
      policy,
      context: {},
      mfa: {
        verify: jest.fn(async () => {
          recordMfaHandleRotation(ctx, {
            handle: crypto.createHandle().handle,
            generation: ctx.generation + 1,
            expiresAt: new Date(Date.now() + 60_000),
          });
          return { status: 'REPLACED', sessionsRevoked: true };
        }),
      },
    } as unknown as WebCeremoniesRuntime;
    const body = await new WebSessionMfaCeremonyController(runtime).verify(
      { factor_ref: 'f-1', code: '123456' },
      {} as Request,
      res,
    );
    expect(body).toEqual({ status: 'REPLACED', sessions_revoked: true });
    expect(res.setHeader).toHaveBeenCalledWith(
      'Set-Cookie',
      policy.clearCookie(),
    );
  });

  it('never publishes a rotated cookie when its CSRF value cannot be derived', async () => {
    const ctx = context();
    const res = response();
    recordMfaHandleRotation(ctx, {
      handle: 'not-a-server-handle',
      generation: ctx.generation + 1,
      expiresAt: new Date(Date.now() + 60_000),
    });
    const { writeMfaHandleCookie } =
      await import('./mfa-handle-rotation.helper');
    expect(() => writeMfaHandleCookie(ctx, policy, res)).toThrow(
      ForbiddenException,
    );
    expect(res.setHeader).not.toHaveBeenCalled();
  });
});
