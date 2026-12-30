import { ForbiddenException } from '@nestjs/common';
import { AlumniSelfConsentController } from './alumni-self-consent.controller';
import { AlumniStaffConsentController } from './alumni-staff-consent.controller';

const req = {
  user: { tenant_id: 't1', sub: 'u1' },
  authorizedRoles: ['admin'],
  organizationScope: 'sc',
} as never;
const actor = { tenantId: 't1', userId: 'u1', roles: ['admin'], scope: 'sc' };

describe('AlumniSelfConsentController', () => {
  const self = new Proxy({} as Record<string, jest.Mock>, {
    get: (t, k: string) => (t[k] ??= jest.fn().mockResolvedValue(k)),
  });
  const ctl = new AlumniSelfConsentController(self as never);

  it('forwards the token tenant + actor to every subject operation', async () => {
    await expect(ctl.profile(req)).resolves.toBe('ownProfile');
    expect(self.ownProfile).toHaveBeenCalledWith('t1', 'u1');
    await ctl.putGrant(
      { purpose: 'MENTORSHIP' } as never,
      { a: 1 } as never,
      req,
    );
    expect(self.putGrant).toHaveBeenCalledWith('t1', 'u1', 'MENTORSHIP', {
      a: 1,
    });
    await ctl.revokeGrant(
      { purpose: 'MENTORSHIP' } as never,
      { b: 1 } as never,
      req,
    );
    expect(self.revokeGrant).toHaveBeenCalledWith('t1', 'u1', 'MENTORSHIP', {
      b: 1,
    });
    await ctl.putVisibility(
      { field: 'EMAIL' } as never,
      { c: 1 } as never,
      req,
    );
    expect(self.putVisibility).toHaveBeenCalledWith('t1', 'u1', 'EMAIL', {
      c: 1,
    });
    await ctl.revokeVisibility(
      { field: 'EMAIL' } as never,
      { d: 1 } as never,
      req,
    );
    expect(self.revokeVisibility).toHaveBeenCalledWith('t1', 'u1', 'EMAIL', {
      d: 1,
    });
    await ctl.publish({ e: 1 } as never, req);
    expect(self.publish).toHaveBeenCalledWith('t1', 'u1', { e: 1 });
    await ctl.withdraw({ f: 1 } as never, req);
    expect(self.withdraw).toHaveBeenCalledWith('t1', 'u1', { f: 1 });
  });

  it('passes a null actor when the token has none', async () => {
    await ctl.profile({ user: { tenant_id: 't1' } } as never);
    expect(self.ownProfile).toHaveBeenLastCalledWith('t1', null);
  });

  it('fails closed without a tenant', () => {
    expect(() => ctl.profile({ user: {} } as never)).toThrow(
      ForbiddenException,
    );
  });
});

describe('AlumniStaffConsentController', () => {
  const staff = new Proxy({} as Record<string, jest.Mock>, {
    get: (t, k: string) => (t[k] ??= jest.fn().mockResolvedValue(k)),
  });
  const ctl = new AlumniStaffConsentController(staff as never);

  it('forwards the staff actor and alumnus id', async () => {
    await expect(ctl.grantStates('al-1', req)).resolves.toBe('grantStates');
    expect(staff.grantStates).toHaveBeenCalledWith(actor, 'al-1');
    await ctl.history('al-1', req);
    expect(staff.history).toHaveBeenCalledWith(actor, 'al-1');
    await ctl.awards('al-1', req);
    expect(staff.awards).toHaveBeenCalledWith(actor, 'al-1');
    await ctl.linkAward('al-1', { x: 1 } as never, req);
    expect(staff.linkAward).toHaveBeenCalledWith(actor, 'al-1', { x: 1 });
    await ctl.correctBiography('al-1', { t: 1 } as never, req);
    expect(staff.correctBiography).toHaveBeenCalledWith(actor, 'al-1', {
      t: 1,
    });
    await ctl.correctAchievements('al-1', { e: 1 } as never, req);
    expect(staff.correctAchievements).toHaveBeenCalledWith(actor, 'al-1', {
      e: 1,
    });
  });

  it.each([
    ['eligible', 'ELIGIBLE'],
    ['suspend', 'SUSPENDED'],
    ['correct', 'CORRECTED'],
  ])('maps the %s route to the %s state', async (transition, state) => {
    await ctl.transition(
      { id: 'al-1', transition } as never,
      { i: 1 } as never,
      req,
    );
    expect(staff.transition).toHaveBeenLastCalledWith(actor, 'al-1', state, {
      i: 1,
    });
  });

  it('fails closed without a tenant', () => {
    expect(() => ctl.history('al-1', { user: {} } as never)).toThrow(
      ForbiddenException,
    );
  });
});
