jest.mock('./ceremony-context.helper', () => ({
  resolveCeremonyContext: jest.fn(),
}));

import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { BFF_PRIVATE_HEADERS } from '../bff-http-policy.helper';
import { resolveCeremonyContext } from './ceremony-context.helper';
import { ElevationCeremonyController } from './elevation-ceremony.controller';
import express from 'express';
import { releaseControlCeremonies } from './release-control.spec-helper';
import type { WebCeremonyElevateDto } from './dto/web-ceremony-mfa.dto';
import { elevationRequired } from './ceremony-errors.helper';

describe('ElevationCeremonyController', () => {
  const ctx = { userId: 'u-1' };
  const dto: WebCeremonyElevateDto = {
    purpose: 'ROLE_GRANT',
    password: 'pw',
    factor_ref: 'f',
    code: '123456',
  };

  it('elevates the resolved session for the purpose and returns the expiry', async () => {
    (resolveCeremonyContext as jest.Mock).mockResolvedValueOnce(ctx);
    const runtime = releaseControlCeremonies();
    const elevate = jest
      .spyOn(runtime.elevation, 'elevate')
      .mockResolvedValue({ expiresAt: new Date('2026-01-01T00:05:00Z') });
    const req = Object.assign(express().request, { r: 1 });
    const res = express().response;
    jest.spyOn(res, 'set').mockReturnValue(res);
    const ctl = new ElevationCeremonyController(runtime);
    await expect(ctl.elevate(dto, req, res)).resolves.toEqual({
      purpose: 'ROLE_GRANT',
      expires_at: '2026-01-01T00:05:00.000Z',
    });
    expect(resolveCeremonyContext).toHaveBeenCalledWith(runtime.context, req);
    expect(elevate).toHaveBeenCalledWith(
      ctx,
      'ROLE_GRANT',
      { password: 'pw', factorRef: 'f', code: '123456' },
      null,
    );
    expect(res.set).toHaveBeenCalledWith(BFF_PRIVATE_HEADERS);
  });

  it('ruling R1: passes the bound operation of a release-control step-up through', async () => {
    (resolveCeremonyContext as jest.Mock).mockResolvedValueOnce(ctx);
    const runtime = releaseControlCeremonies();
    const elevate = jest
      .spyOn(runtime.elevation, 'elevate')
      .mockResolvedValue({ expiresAt: new Date('2026-01-01T00:05:00Z') });
    const ctl = new ElevationCeremonyController(runtime);
    const key = `sha256:${'a'.repeat(64)}`;
    const digest = `sha256:${'b'.repeat(64)}`;
    await ctl.elevate(
      {
        purpose: 'PLATFORM_RELEASE_CONTROL',
        password: 'pw',
        factor_ref: 'f',
        code: '123456',
        idempotency_key: key,
        evidence_digest: digest,
      },
      express().request,
      Object.assign(express().response, { set: jest.fn() }),
    );
    expect(elevate).toHaveBeenCalledWith(
      ctx,
      'PLATFORM_RELEASE_CONTROL',
      { password: 'pw', factorRef: 'f', code: '123456' },
      { idempotencyKey: key, evidenceDigest: digest },
    );
  });

  it('refuses an explicit operation whose purpose or evidence does not match', async () => {
    const runtime = releaseControlCeremonies();
    const elevate = jest.spyOn(runtime.elevation, 'elevate');
    const ctl = new ElevationCeremonyController(runtime);
    await expect(
      ctl.elevate(
        {
          ...dto,
          bound_operation: 'control-plane:release-authority.admit-artifact',
        },
        express().request,
        express().response,
      ),
    ).rejects.toEqual(elevationRequired());
    expect(elevate).not.toHaveBeenCalled();
  });

  it('denies without a runtime or a valid session context', async () => {
    await expect(
      new ElevationCeremonyController(null).elevate(
        dto,
        express().request,
        express().response,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    (resolveCeremonyContext as jest.Mock).mockRejectedValueOnce(
      new UnauthorizedException(),
    );
    const runtime = releaseControlCeremonies();
    const elevate = jest.spyOn(runtime.elevation, 'elevate');
    const ctl = new ElevationCeremonyController(runtime);
    await expect(
      ctl.elevate(dto, express().request, express().response),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(elevate).not.toHaveBeenCalled();
  });
});
