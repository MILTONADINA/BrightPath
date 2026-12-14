jest.mock('./ceremony-context.helper', () => ({
  resolveCeremonyContext: jest.fn(),
}));

import { NotFoundException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { BFF_PRIVATE_HEADERS, BffHttpPolicy } from '../bff-http-policy.helper';
import { BffSessionCrypto } from '../bff-session-crypto.helper';
import {
  recordMfaHandleRotation,
  mfaSessionGeneration,
} from './mfa-handle-rotation.helper';
import { resolveCeremonyContext } from './ceremony-context.helper';
import type { CeremonyContext } from './ceremony-context.helper';
import { BffMfaChallengeController } from './bff-mfa-challenge.controller';
import type { WebCeremonyMfaChallengeDto } from './dto/web-ceremony-mfa.dto';
import type { WebCeremoniesRuntime } from './web-ceremonies.runtime';

const ctx: CeremonyContext = {
  userId: 'u-1',
  tenantId: 't-1',
  role: 'admin',
  sessionId: 's-1',
  generation: 3,
  handleDigest: 'v1.digest',
};

function setup(mfa: { factors?: jest.Mock; challenge?: jest.Mock } = {}) {
  const runtime: WebCeremoniesRuntime = Object.assign(Object.create(null), {
    context: { tag: 'deps' },
    mfa: {
      factors: mfa.factors ?? jest.fn(),
      challenge: mfa.challenge ?? jest.fn().mockResolvedValue(undefined),
    },
  });
  const req: Request = Object.create(null);
  const res: Response = Object.assign(Object.create(null), {
    set: jest.fn(),
    setHeader: jest.fn(),
  });
  return {
    runtime,
    req,
    res,
    ctl: new BffMfaChallengeController(runtime),
  };
}

describe('BffMfaChallengeController', () => {
  beforeEach(() => {
    jest.mocked(resolveCeremonyContext).mockReset();
    jest.mocked(resolveCeremonyContext).mockResolvedValue(ctx);
  });

  it('is not routable when the ceremony runtime is not configured', async () => {
    const ctl = new BffMfaChallengeController(null);
    const req: Request = Object.create(null);
    const res: Response = Object.assign(Object.create(null), {
      set: jest.fn(),
    });
    const dto: WebCeremonyMfaChallengeDto = {
      factor_ref: 'f-1',
      code: '123456',
    };

    await expect(ctl.factors(req, res)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(ctl.challenge(dto, req, res)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(resolveCeremonyContext).not.toHaveBeenCalled();
  });

  it('lists the caller factors for the resolved session with private headers', async () => {
    const factors = [{ factor_ref: 'f-1' }, { factor_ref: 'f-2' }];
    const { runtime, req, res, ctl } = setup({
      factors: jest.fn().mockResolvedValue(factors),
    });

    await expect(ctl.factors(req, res)).resolves.toEqual(factors);
    expect(resolveCeremonyContext).toHaveBeenCalledWith(runtime.context, req);
    expect(runtime.mfa.factors).toHaveBeenCalledWith(ctx);
    expect(res.set).toHaveBeenCalledWith(BFF_PRIVATE_HEADERS);
  });

  it('verifies the TOTP challenge for the resolved session and answers VERIFIED', async () => {
    const { runtime, req, res, ctl } = setup();
    const dto: WebCeremonyMfaChallengeDto = {
      factor_ref: 'f-1',
      code: '123456',
    };

    await expect(ctl.challenge(dto, req, res)).resolves.toEqual({
      status: 'VERIFIED',
    });
    expect(resolveCeremonyContext).toHaveBeenCalledWith(runtime.context, req);
    expect(runtime.mfa.challenge).toHaveBeenCalledWith(ctx, 'f-1', '123456');
    expect(res.set).toHaveBeenCalledWith(BFF_PRIVATE_HEADERS);
  });

  it('answers no VERIFIED status and sets no headers when the challenge is refused', async () => {
    const refusal = new Error('refused');
    const { req, res, ctl } = setup({
      challenge: jest.fn().mockRejectedValue(refusal),
    });
    const dto: WebCeremonyMfaChallengeDto = {
      factor_ref: 'f-1',
      code: '000000',
    };

    await expect(ctl.challenge(dto, req, res)).rejects.toBe(refusal);
    expect(res.set).not.toHaveBeenCalled();
  });

  it('SEC-048 publishes a committed rotation only as the bounded HttpOnly cookie', async () => {
    const crypto = new BffSessionCrypto('v1', [
      {
        id: 'v1',
        handleKey: Buffer.alloc(32, 11),
        encryptionKey: Buffer.alloc(32, 12),
      },
    ]);
    const policy = new BffHttpPolicy(
      'https://portal.example.test',
      120,
      crypto,
    );
    const handle = crypto.createHandle().handle;
    const { runtime, req, res } = setup({
      challenge: jest.fn(async () => {
        recordMfaHandleRotation(ctx, {
          handle,
          generation: ctx.generation + 1,
          expiresAt: new Date(Date.now() + 60000),
        });
        expect(mfaSessionGeneration(ctx)).toBe(ctx.generation + 1);
      }),
    });
    const ctl = new BffMfaChallengeController({ ...runtime, policy });
    // INV-SEC-262: the rotating response carries the new handle's CSRF value.
    await expect(
      ctl.challenge({ factor_ref: 'f-1', code: '123456' }, req, res),
    ).resolves.toEqual({
      status: 'VERIFIED',
      csrfToken: policy.csrfToken(handle),
    });
    expect(res.setHeader).toHaveBeenCalledWith(
      'Set-Cookie',
      expect.stringContaining(
        `__Host-bp_session=${handle}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=`,
      ),
    );
    expect(mfaSessionGeneration(ctx)).toBe(ctx.generation);
  });

  it('does not reach the factor list when the session context is refused', async () => {
    const denied = new Error('denied');
    jest.mocked(resolveCeremonyContext).mockRejectedValue(denied);
    const { runtime, req, res, ctl } = setup();

    await expect(ctl.factors(req, res)).rejects.toBe(denied);
    expect(runtime.mfa.factors).not.toHaveBeenCalled();
    expect(res.set).not.toHaveBeenCalled();
  });
});
