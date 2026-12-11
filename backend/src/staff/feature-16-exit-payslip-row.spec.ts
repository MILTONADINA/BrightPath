import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { fenceStaffExit } from './staff-offboarding.helper';
import {
  DenyAllPayrollGrantSource,
  PayrollCapabilityGuard,
  RequiresPayrollCapability,
  type PayrollGrantSource,
} from './payroll/payroll-capability.guard';

jest.mock('../auth/tenant-owner-continuity.guard', () => ({
  assertOwnerRemainsAfterUserRemoval: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../auth/session-tracking.helper', () => ({
  revokeAllUserSessions: jest.fn().mockResolvedValue({ count: 1 }),
}));
jest.mock('./staff-offboarding-authorization.helper', () => ({
  ...jest.requireActual('./staff-offboarding-authorization.helper'),
  authorizeStaffExit: jest
    .fn()
    .mockResolvedValue({ tenantWide: true, organizationIds: [] }),
}));

const TENANT = 'tenant-1';
const ORG = 'org-1';
const LEAVER = 'user-1';
const NOW = new Date('2026-12-11T10:00:00.000Z');

function fencePrisma(remainingGrants: number) {
  const tx: any = {
    hr_exit_transitions: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'exit-1',
        tenant_id: TENANT,
        organization_id: ORG,
        employment_id: 'emp-1',
        state: 'scheduled',
        effective_at: new Date('2026-12-11T09:00:00.000Z'),
        actor_id: 'admin-1',
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    hr_employments: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'emp-1', staff_id: 'staff-1' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    staff: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'staff-1',
        user_id: LEAVER,
        organization_id: ORG,
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    classes: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    dormitories: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    user_roles: {
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      count: jest.fn().mockResolvedValue(remainingGrants),
    },
    profiles: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    subject_assignments: {
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $queryRaw: jest.fn().mockResolvedValue([{ generation: BigInt(1) }]),
  };
  tx.$transaction = jest.fn((fn: (t: unknown) => unknown) => fn(tx));
  return tx;
}

class PayslipRoute {
  @RequiresPayrollCapability('payroll.payslip.read-own')
  read() {
    return undefined;
  }
}

function payslipContext(roles: string[]) {
  const request: any = { user: { sub: LEAVER, tenant_id: TENANT, roles } };
  return {
    request,
    context: {
      getHandler: () => PayslipRoute.prototype.read,
      getClass: () => PayslipRoute,
      switchToHttp: () => ({ getRequest: () => request }),
    } as any,
  };
}

describe('feature 16 exit payslip row', () => {
  it('feature 16 BP-EMPLOYMENT-EXIT-CUSTODY-001 FR-008 NOT_PROVEN (a leaver whose last grant is fenced is archived and banned, and production binds DenyAllPayrollGrantSource, so no payslip access survives the exit): the payslip route reads a capability grant, never a role label, yet the fence of the last grant archives the profile and bans the identity', async () => {
    // 1. Payslip access never came from user_roles: a held capability passes
    //    with no role at all, a role label alone is refused.
    const holding: PayrollGrantSource = {
      schoolsHolding: jest.fn().mockResolvedValue([ORG]),
    };
    const granted = payslipContext([]);
    await expect(
      new PayrollCapabilityGuard(new Reflector(), holding).canActivate(
        granted.context,
      ),
    ).resolves.toBe(true);
    expect(granted.request.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: [ORG],
    });
    // 2. The production binding grants nothing to anyone, leaver or not.
    await expect(
      new PayrollCapabilityGuard(
        new Reflector(),
        new DenyAllPayrollGrantSource(),
      ).canActivate(payslipContext(['teacher']).context),
    ).rejects.toBeInstanceOf(ForbiddenException);

    // 3. The gap: fencing the leaver's last grant archives the profile and
    //    bans the identity, so the leaver cannot sign in to read a payslip.
    const lastGrant = fencePrisma(0);
    const supabase = {
      auth: {
        admin: { updateUserById: jest.fn().mockResolvedValue({ error: null }) },
      },
    };
    await fenceStaffExit(lastGrant, supabase as never, TENANT, 'exit-1', NOW);
    expect(lastGrant.profiles.updateMany).toHaveBeenCalledWith({
      where: { id: LEAVER },
      data: { status: 'archived', archived_at: NOW, updated_at: NOW },
    });
    expect(supabase.auth.admin.updateUserById).toHaveBeenCalledWith(LEAVER, {
      ban_duration: '876000h',
    });

    // A grant kept in another tenant keeps the identity usable.
    const otherTenantGrant = fencePrisma(1);
    const kept = {
      auth: {
        admin: { updateUserById: jest.fn().mockResolvedValue({ error: null }) },
      },
    };
    await fenceStaffExit(
      otherTenantGrant,
      kept as never,
      TENANT,
      'exit-1',
      NOW,
    );
    expect(otherTenantGrant.profiles.updateMany).not.toHaveBeenCalled();
    expect(kept.auth.admin.updateUserById).not.toHaveBeenCalled();
  });
});
