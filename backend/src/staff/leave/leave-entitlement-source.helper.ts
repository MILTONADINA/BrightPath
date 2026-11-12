import { Prisma, staff_leave_balances } from '@prisma/client';
import {
  StaffBoundaryErrorCode,
  StaffBoundaryException,
} from '../staff-boundary-errors';

/**
 * FR-011 (BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001, BLUEPRINT.md chapter 8
 * preamble): leave types, accruals, notice periods, probation and retirement
 * rules come ONLY from the effective employer / jurisdiction / contract
 * profile. No universal default (e.g. "annual: 21") may be compiled into code.
 *
 * A balance row is therefore materialised only from an approved entitlement
 * source. No such source is approved yet, so the default binding resolves
 * nothing and every first use of a leave type is DENIED with
 * LEAVE.ENTITLEMENT.SOURCE_MISSING instead of seeding a number.
 */
export const LEAVE_ENTITLEMENT_SOURCE = Symbol('LEAVE_ENTITLEMENT_SOURCE');

export type LeaveEntitlementSourceKind = 'employer' | 'jurisdiction' | 'contract';

export interface LeaveEntitlementKey {
  tenantId: string;
  staffId: string;
  leaveType: string;
  year: number;
}

export interface LeaveEntitlement {
  totalDays: number;
  sourceKind: LeaveEntitlementSourceKind;
  /** Opaque reference to the profile/version that supplied the value. */
  sourceRef: string;
}

export interface LeaveEntitlementSource {
  resolve(key: LeaveEntitlementKey): Promise<LeaveEntitlement | null>;
}

/** The only binding until an employer/jurisdiction/contract profile exists. */
export const NO_APPROVED_LEAVE_ENTITLEMENT_SOURCE: LeaveEntitlementSource = {
  resolve: async () => null,
};

export function leaveEntitlementSourceMissing(): StaffBoundaryException {
  return new StaffBoundaryException(
    StaffBoundaryErrorCode.LEAVE_ENTITLEMENT_SOURCE_MISSING,
    'No employer, jurisdiction or contract profile defines this leave entitlement',
  );
}

function balanceKeyWhere(
  key: LeaveEntitlementKey,
): Prisma.staff_leave_balancesWhereUniqueInput {
  return {
    tenant_id_staff_id_leave_type_year: {
      tenant_id: key.tenantId,
      staff_id: key.staffId,
      leave_type: key.leaveType,
      year: key.year,
    },
  };
}

type BalanceClient = Pick<Prisma.TransactionClient, 'staff_leave_balances'>;

/**
 * Return the existing balance, or create it from the resolved entitlement.
 * Denies (never defaults) when the source supplies nothing or an invalid value.
 */
export async function findOrMaterializeLeaveBalance(
  client: BalanceClient,
  source: LeaveEntitlementSource,
  key: LeaveEntitlementKey,
): Promise<staff_leave_balances> {
  const existing = await client.staff_leave_balances.findUnique({
    where: balanceKeyWhere(key),
  });
  if (existing) return existing;

  const entitlement = await source.resolve(key);
  if (
    !entitlement ||
    !Number.isInteger(entitlement.totalDays) ||
    entitlement.totalDays < 0
  ) {
    throw leaveEntitlementSourceMissing();
  }
  try {
    return await client.staff_leave_balances.create({
      data: {
        tenant_id: key.tenantId,
        staff_id: key.staffId,
        leave_type: key.leaveType,
        year: key.year,
        total_days: entitlement.totalDays,
        used_days: 0,
        remaining_days: entitlement.totalDays,
      },
    });
  } catch (error) {
    // Concurrent first use: another request created the row — re-read it.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      const raced = await client.staff_leave_balances.findUnique({
        where: balanceKeyWhere(key),
      });
      if (raced) return raced;
    }
    throw error;
  }
}
