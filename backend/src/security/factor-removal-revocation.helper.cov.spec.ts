import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  disableFactorsAndEndAssurance,
  endAssuranceAfterPasswordChange,
  endIdentityAssuranceInTransaction,
  endTenantAssuranceInTransaction,
  removeFactorByIdAndEndAssurance,
} from './factor-removal-revocation.helper';
import { revokeAllUserSessions } from '../auth/session-tracking.helper';
import { SessionElevationStore } from '../auth/web-credentials/session-elevation.store';
import { disableMfaEnrollments } from './security-mfa-applied-schema-write.helper';

const endAssurance = jest.fn();
jest.mock('../auth/session-tracking.helper', () => ({
  revokeAllUserSessions: jest.fn(),
}));
jest.mock('../auth/web-credentials/session-elevation.store', () => ({
  SessionElevationStore: jest
    .fn()
    .mockImplementation(() => ({ endAssuranceOnFactorChange: endAssurance })),
}));
jest.mock('./security-mfa-applied-schema-write.helper', () => ({
  disableMfaEnrollments: jest.fn(),
}));

const NOW = new Date('2026-06-01T00:00:00Z');
function tx(over: Record<string, unknown> = {}) {
  return {
    profiles: { findUnique: jest.fn(), findFirst: jest.fn() },
    user_mfa: { findUnique: jest.fn(), delete: jest.fn() },
    ...over,
  };
}
const prismaOf = (t: unknown) =>
  ({ $transaction: (fn: (x: unknown) => unknown) => fn(t) }) as never;

beforeEach(() => jest.clearAllMocks());

describe('assurance end', () => {
  it('identity-level end fences the tenant elevations then every session of the identity', async () => {
    const t = tx();
    await endIdentityAssuranceInTransaction(
      t as never,
      { userId: 'u1', tenantId: 't1' },
      NOW,
    );
    expect(endAssurance).toHaveBeenCalledWith(
      { tenantId: 't1', userId: 'u1' },
      NOW.getTime(),
    );
    expect(revokeAllUserSessions).toHaveBeenCalledWith(t, 'u1', {
      now: NOW,
      transactionClient: true,
      custodyActor: 'SERVER_POLICY',
    });
  });

  it('a tenantless principal ends its platform-scope (tenant null) elevations and all sessions', async () => {
    await endIdentityAssuranceInTransaction(
      tx() as never,
      { userId: 'u1', tenantId: null },
      NOW,
    );
    expect(SessionElevationStore).toHaveBeenCalledTimes(1);
    expect(revokeAllUserSessions).toHaveBeenCalledTimes(1);
  });

  it('tenant-level end touches only that tenant and no other session', async () => {
    await endTenantAssuranceInTransaction(
      tx() as never,
      { userId: 'u1', tenantId: 't1' },
      NOW,
    );
    expect(endAssurance).toHaveBeenCalledWith(
      { tenantId: 't1', userId: 'u1' },
      NOW.getTime(),
    );
    expect(revokeAllUserSessions).not.toHaveBeenCalled();
  });
});

describe('disableFactorsAndEndAssurance', () => {
  it('requires a user', async () => {
    await expect(
      disableFactorsAndEndAssurance(prismaOf(tx()), ''),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('ends assurance only when a factor actually changed', async () => {
    const t = tx();
    t.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    (disableMfaEnrollments as jest.Mock)
      .mockResolvedValueOnce({ count: 2 })
      .mockResolvedValueOnce({ count: 0 });
    await expect(
      disableFactorsAndEndAssurance(prismaOf(t), 'u1'),
    ).resolves.toEqual({ count: 2 });
    expect(endAssurance).toHaveBeenCalledTimes(1);
    expect(revokeAllUserSessions).toHaveBeenCalledTimes(1);
    await expect(
      disableFactorsAndEndAssurance(prismaOf(t), 'u1'),
    ).resolves.toEqual({ count: 0 });
    expect(endAssurance).toHaveBeenCalledTimes(1);
  });

  it('treats a profile without a tenant as a tenantless principal', async () => {
    const t = tx();
    t.profiles.findUnique.mockResolvedValue(null);
    (disableMfaEnrollments as jest.Mock).mockResolvedValue({ count: 1 });
    await disableFactorsAndEndAssurance(prismaOf(t), 'u1');
    expect(endAssurance).toHaveBeenCalledWith(
      { tenantId: null, userId: 'u1' },
      expect.any(Number),
    );
    expect(revokeAllUserSessions).toHaveBeenCalledTimes(1);
  });
});

describe('removeFactorByIdAndEndAssurance', () => {
  it('requires a caller and a tenant', async () => {
    await expect(
      removeFactorByIdAndEndAssurance(prismaOf(tx()), '', 'm1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    const t = tx();
    t.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    await expect(
      removeFactorByIdAndEndAssurance(prismaOf(t), 'c1', 'm1'),
    ).rejects.toThrow('Tenant context required');
    expect(t.user_mfa.findUnique).not.toHaveBeenCalled();
  });

  it('answers not found for a missing factor and for a factor owned in another tenant', async () => {
    const t = tx();
    t.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    t.user_mfa.findUnique.mockResolvedValueOnce(null);
    await expect(
      removeFactorByIdAndEndAssurance(prismaOf(t), 'c1', 'm1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    t.user_mfa.findUnique.mockResolvedValueOnce({
      id: 'm1',
      user_id: 'victim',
    });
    t.profiles.findFirst.mockResolvedValueOnce(null);
    await expect(
      removeFactorByIdAndEndAssurance(prismaOf(t), 'c1', 'm1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(t.profiles.findFirst).toHaveBeenCalledWith({
      where: { id: 'victim', tenant_id: 't1' },
      select: { id: true },
    });
    expect(t.user_mfa.delete).not.toHaveBeenCalled();
  });

  it('deletes an in-tenant factor and ends the OWNER assurance, not the caller', async () => {
    const t = tx();
    t.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    t.user_mfa.findUnique.mockResolvedValue({ id: 'm1', user_id: 'owner' });
    t.profiles.findFirst.mockResolvedValue({ id: 'owner' });
    await expect(
      removeFactorByIdAndEndAssurance(prismaOf(t), 'c1', 'm1'),
    ).resolves.toEqual({ success: true });
    expect(t.user_mfa.delete).toHaveBeenCalledWith({ where: { id: 'm1' } });
    expect(endAssurance.mock.calls[0][0]).toEqual({
      tenantId: 't1',
      userId: 'owner',
    });
    expect(revokeAllUserSessions.mock?.calls[0][1]).toBe('owner');
  });
});

describe('endAssuranceAfterPasswordChange', () => {
  it('requires a user and otherwise ends the identity assurance', async () => {
    await expect(
      endAssuranceAfterPasswordChange(prismaOf(tx()), ''),
    ).rejects.toBeInstanceOf(ForbiddenException);
    const t = tx();
    t.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    await endAssuranceAfterPasswordChange(prismaOf(t), 'u1');
    expect(endAssurance).toHaveBeenCalledTimes(1);
    expect((revokeAllUserSessions as jest.Mock).mock.calls[0][1]).toBe('u1');
  });
});
