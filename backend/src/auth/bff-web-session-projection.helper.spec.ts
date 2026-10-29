import { UnauthorizedException } from '@nestjs/common';
import { projectWebSession } from './bff-web-session-projection.helper';
import { double } from '../../test/support/test-double';

const userId = '20000000-0000-4000-8000-000000000001';
const tenantId = '30000000-0000-4000-8000-000000000001';
const principal = {
  sub: userId,
  userId,
  email: 'teacher@school.example',
  role: 'authenticated',
  tenant_id: tenantId,
  mustChangePassword: false,
  sessionId: 'provider-session-canary',
  iat: 1_800_000_000,
  exp: 1_800_003_600,
  amr: [{ method: 'password' }],
  appMetadata: { provider: 'email', secret: 'app-metadata-canary' },
  userMetadata: { note: 'user-metadata-canary' },
  actorSub: undefined,
  impersonationSessionId: undefined,
};
const confirmedAt = new Date('2026-09-01T08:00:00.000Z');
const input = () => ({
  principal,
  binding: { scope: 'tenant' as const, tenantId },
  emailConfirmedAt: confirmedAt as Date | null,
  idleExpiresAt: new Date('2027-01-15T10:15:00.000Z'),
  absoluteExpiresAt: new Date('2027-01-15T22:00:00.000Z'),
  csrfToken: 'c'.repeat(43),
});

describe('BFF safe web session projection', () => {
  it('emits only the allowlisted principal fields and lifetimes', () => {
    const body = projectWebSession(input());
    expect(body).toEqual({
      principal: {
        userId,
        email: 'teacher@school.example',
        tenantId,
        scope: 'tenant',
        mustChangePassword: false,
        emailConfirmedAt: '2026-09-01T08:00:00.000Z',
      },
      csrfToken: 'c'.repeat(43),
      accessExpiresAt: new Date(1_800_003_600 * 1000).toISOString(),
      idleExpiresAt: '2027-01-15T10:15:00.000Z',
      expiresAt: '2027-01-15T22:00:00.000Z',
    });
    const serialized = JSON.stringify(body);
    for (const canary of [
      'provider-session-canary',
      'app-metadata-canary',
      'user-metadata-canary',
      'amr',
      'iat',
      'role',
    ])
      expect(serialized).not.toContain(canary);
  });

  it('projects an identity-scoped pretenant principal without inventing a tenant', () => {
    const body = projectWebSession({
      ...input(),
      principal: {
        ...principal,
        tenant_id: null,
        email: double<string>(undefined),
        mustChangePassword: double<boolean>(undefined),
      },
      binding: { scope: 'identity', tenantId: null },
      emailConfirmedAt: null,
    });
    expect(body.principal).toEqual({
      userId,
      email: null,
      tenantId: null,
      scope: 'identity',
      mustChangePassword: false,
      emailConfirmedAt: null,
    });
  });

  it.each([
    { tenant_id: '30000000-0000-4000-8000-000000000002' },
    { exp: undefined },
    { userId: undefined },
  ])('refuses an inconsistent principal %#', (override) => {
    expect(() =>
      projectWebSession({
        ...input(),
        principal: { ...principal, ...override } as typeof principal,
      }),
    ).toThrow(UnauthorizedException);
  });

  it('refuses non-finite instants rather than serializing Invalid Date', () => {
    expect(() =>
      projectWebSession({ ...input(), idleExpiresAt: new Date(NaN) }),
    ).toThrow(UnauthorizedException);
    expect(() =>
      projectWebSession({ ...input(), emailConfirmedAt: new Date(NaN) }),
    ).toThrow(UnauthorizedException);
  });
});
