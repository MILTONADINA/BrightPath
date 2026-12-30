jest.mock('./provider-operation-store.helper', () => ({
  auditOperation: jest.fn().mockResolvedValue(undefined),
  findEffect: jest.fn(),
}));

import { ErrorCode } from '../common/errors/error-codes';
import { findEffect } from './provider-operation-store.helper';
import {
  ProviderMandateLapseGuard,
  UnresolvedMandateEntitlementChecker,
  entitlementDenialException,
  mandateEntitlementDenial,
} from './provider-mandate-lapse.helper';

const mandate = {
  id: 'man-1',
  operation: 'MANDATE',
  state: 'SUCCEEDED',
  tenant_id: 'tenant-1',
  organization_id: 'sch',
  decision_id: 'dec-1',
};

function guard(check: jest.Mock, revoke = jest.fn()) {
  const prisma = {
    operation_intents: { findFirst: jest.fn().mockResolvedValue(mandate) },
  };
  return {
    prisma,
    revoke,
    gate: new ProviderMandateLapseGuard(
      prisma as never,
      { check } as never,
      { revokeForEntitlementLapse: revoke } as never,
    ),
  };
}

describe('ProviderMandateLapseGuard', () => {
  it('exposes the fail-closed checker and typed denials', async () => {
    await expect(
      new UnresolvedMandateEntitlementChecker().check(),
    ).resolves.toEqual({
      status: 'unresolved',
    });
    expect(mandateEntitlementDenial({ status: 'current' })).toBeNull();
    expect(mandateEntitlementDenial({ status: 'lapsed', lapsedAt: null })).toBe(
      'mandate_entitlement_lapsed',
    );
    expect(
      entitlementDenialException('mandate_entitlement_unresolved').code,
    ).toBe(ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED);
  });

  it('refuses a missing or non-mandate row', async () => {
    const { prisma, gate } = guard(jest.fn());
    prisma.operation_intents.findFirst.mockResolvedValue(null);
    await expect(
      gate.assertMandateBackedEffect('tenant-1', 'sch', 'man-1'),
    ).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_OPERATION_NOT_FOUND,
    });
  });

  it('refuses a mandate that is not standing', async () => {
    const { prisma, gate } = guard(jest.fn());
    prisma.operation_intents.findFirst.mockResolvedValue({
      ...mandate,
      state: 'FAILED',
    });
    await expect(
      gate.assertMandateBackedEffect('tenant-1', 'sch', 'man-1'),
    ).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_OPERATION_STATE_INVALID,
    });
  });

  it('allows a standing mandate whose entitlement is current', async () => {
    const { gate } = guard(jest.fn().mockResolvedValue({ status: 'current' }));
    await expect(
      gate.assertMandateBackedEffect(
        'tenant-1',
        'sch',
        'man-1',
        new Date('2026-11-01'),
      ),
    ).resolves.toEqual({
      outcome: 'allow',
      mandateId: 'man-1',
    });
  });

  it('revokes a lapsed mandate that still has an effect, and denies either way', async () => {
    (findEffect as jest.Mock)
      .mockResolvedValueOnce({ id: 'eff-1' })
      .mockResolvedValueOnce(null);
    const check = jest
      .fn()
      .mockResolvedValue({ status: 'lapsed', lapsedAt: null });
    const first = guard(check);
    await expect(
      first.gate.assertMandateBackedEffect('tenant-1', 'sch', 'man-1'),
    ).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
    });
    expect(first.revoke).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'man-1' }),
      { id: 'eff-1' },
    );

    const second = guard(check);
    await expect(
      second.gate.assertMandateBackedEffect('tenant-1', 'sch', 'man-1'),
    ).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
    });
    expect(second.revoke).not.toHaveBeenCalled();
  });
});
