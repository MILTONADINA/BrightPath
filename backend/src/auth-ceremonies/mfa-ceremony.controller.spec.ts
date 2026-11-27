jest.mock('./mfa-elevation.helper', () => ({
  elevationSessionOf: jest.fn().mockReturnValue('sess-1'),
}));

import { UnauthorizedException } from '@nestjs/common';
import { MfaCeremonyController } from './mfa-ceremony.controller';
import { elevationSessionOf } from './mfa-elevation.helper';

describe('MfaCeremonyController', () => {
  const mfa = {
    enrol: jest.fn().mockResolvedValue('enrolment'),
    listFactors: jest.fn().mockResolvedValue({ factors: [] }),
    challenge: jest.fn().mockResolvedValue('result'),
    replace: jest.fn().mockResolvedValue('replaced'),
    remove: jest.fn().mockResolvedValue('removed'),
  };
  const ctl = new MfaCeremonyController(mfa as never);
  const req = { user: { sub: 'u-1' } } as never;

  it('binds every ceremony to the authenticated subject, never the body', async () => {
    await expect(
      ctl.enrol(req, { factor_type: 'totp', friendly_name: 'phone' } as never),
    ).resolves.toBe('enrolment');
    expect(mfa.enrol).toHaveBeenCalledWith('u-1', 'totp', 'phone');
    await expect(ctl.factors(req)).resolves.toEqual({ factors: [] });
    expect(mfa.listFactors).toHaveBeenCalledWith('u-1');
    await expect(
      ctl.replace(req, {
        factor_id: 'f1',
        replacement_factor_id: 'f2',
      } as never),
    ).resolves.toBe('replaced');
    expect(mfa.replace).toHaveBeenCalledWith('u-1', 'f1', 'f2');
    await expect(ctl.remove(req, { factor_id: 'f1' } as never)).resolves.toBe(
      'removed',
    );
    expect(mfa.remove).toHaveBeenCalledWith('u-1', 'f1');
  });

  it('elevates only the current session resolved for the subject', async () => {
    await expect(
      ctl.challenge(req, { factor_id: 'f1', code: '123456' } as never),
    ).resolves.toBe('result');
    expect(elevationSessionOf).toHaveBeenCalledWith(req, 'u-1');
    expect(mfa.challenge).toHaveBeenCalledWith('u-1', 'f1', '123456', 'sess-1');
  });

  it('fails closed without an actor subject', () => {
    expect(() => ctl.factors({ user: {} } as never)).toThrow(
      UnauthorizedException,
    );
    expect(() =>
      ctl.challenge({ user: { sub: '' } } as never, {} as never),
    ).toThrow(UnauthorizedException);
    expect(mfa.challenge).toHaveBeenCalledTimes(1);
  });
});
