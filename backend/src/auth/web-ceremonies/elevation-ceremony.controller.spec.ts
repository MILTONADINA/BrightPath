jest.mock('./ceremony-context.helper', () => ({
  resolveCeremonyContext: jest.fn(),
}));

import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { BFF_PRIVATE_HEADERS } from '../bff-http-policy.helper';
import { resolveCeremonyContext } from './ceremony-context.helper';
import { ElevationCeremonyController } from './elevation-ceremony.controller';

describe('ElevationCeremonyController', () => {
  const ctx = { userId: 'u-1' };
  const dto = {
    purpose: 'SECURITY_SETTINGS',
    password: 'pw',
    factor_ref: 'f',
    code: '123456',
  } as never;

  it('elevates the resolved session for the purpose and returns the expiry', async () => {
    (resolveCeremonyContext as jest.Mock).mockResolvedValueOnce(ctx);
    const elevate = jest
      .fn()
      .mockResolvedValue({ expiresAt: new Date('2026-01-01T00:05:00Z') });
    const runtime = { context: { d: 1 }, elevation: { elevate } };
    const res = { set: jest.fn() };
    const ctl = new ElevationCeremonyController(runtime as never);
    await expect(
      ctl.elevate(dto, { r: 1 } as never, res as never),
    ).resolves.toEqual({
      purpose: 'SECURITY_SETTINGS',
      expires_at: '2026-01-01T00:05:00.000Z',
    });
    expect(resolveCeremonyContext).toHaveBeenCalledWith({ d: 1 }, { r: 1 });
    expect(elevate).toHaveBeenCalledWith(ctx, 'SECURITY_SETTINGS', {
      password: 'pw',
      factorRef: 'f',
      code: '123456',
    });
    expect(res.set).toHaveBeenCalledWith(BFF_PRIVATE_HEADERS);
  });

  it('denies without a runtime or a valid session context', async () => {
    await expect(
      new ElevationCeremonyController(null).elevate(
        dto,
        {} as never,
        {} as never,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    (resolveCeremonyContext as jest.Mock).mockRejectedValueOnce(
      new UnauthorizedException(),
    );
    const elevate = jest.fn();
    const ctl = new ElevationCeremonyController({
      context: {},
      elevation: { elevate },
    } as never);
    await expect(
      ctl.elevate(dto, {} as never, { set: jest.fn() } as never),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(elevate).not.toHaveBeenCalled();
  });
});
