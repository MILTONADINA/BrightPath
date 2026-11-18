import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import {
  parseTvetUnitKey,
  tvetCompetencyRequest,
} from './tvet-competency-controller.helper';

const req = (over: Record<string, unknown> = {}) =>
  ({
    user: { tenant_id: 't1', sub: 'u1' },
    authorizedRoles: ['principal'],
    userRoles: ['teacher'],
    authorizedRoleRows: [{ role: 'principal', organization_id: 'org1' }],
    ...over,
  }) as never;

describe('tvetCompetencyRequest', () => {
  it('prefers the guard-authorized roles and derives the school scope from authorized rows', () => {
    const out = tvetCompetencyRequest(req());
    expect(out.tenantId).toBe('t1');
    expect(out.actor.userId).toBe('u1');
    expect(out.actor.roles).toEqual(['principal']);
    expect(out.actor.scope).toEqual({
      tenantWide: false,
      organizationIds: ['org1'],
    });
  });

  it('falls back to userRoles, then to none, and fails closed without guard rows', () => {
    expect(
      tvetCompetencyRequest(req({ authorizedRoles: undefined })).actor.roles,
    ).toEqual(['teacher']);
    const bare = tvetCompetencyRequest(
      req({
        authorizedRoles: undefined,
        userRoles: undefined,
        authorizedRoleRows: undefined,
      }),
    );
    expect(bare.actor.roles).toEqual([]);
    expect(bare.actor.scope).toEqual({
      tenantWide: false,
      organizationIds: [],
    });
  });

  it('refuses a request without a tenant or an actor', () => {
    expect(() => tvetCompetencyRequest(req({ user: { sub: 'u1' } }))).toThrow(
      ForbiddenException,
    );
    expect(() =>
      tvetCompetencyRequest(req({ user: { tenant_id: 't1' } })),
    ).toThrow(UnauthorizedException);
    expect(() => tvetCompetencyRequest(req({ user: undefined }))).toThrow(
      ForbiddenException,
    );
  });
});

describe('parseTvetUnitKey', () => {
  it('accepts stable catalogue keys', () => {
    expect(parseTvetUnitKey('ELEC-101.a_b')).toBe('ELEC-101.a_b');
  });
  it.each(['', '-lead', 'has space', 'a/b', 'x'.repeat(101), '../etc'])(
    'rejects %j',
    (key) => {
      expect(() => parseTvetUnitKey(key)).toThrow('Invalid unit key');
    },
  );
});
