import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

/**
 * FR-009 (feature-22): the versioned withdrawal rule set. Every withdrawal
 * audit fact (single, batch and PATCH paths) records this version.
 */
export const WITHDRAW_RULE_SET_VERSION = 'BP-PROGRESSION-WITHDRAW-001/v1';

/**
 * BP-PROGRESSION-WITHDRAW-001: the day a withdrawal takes effect. The caller
 * supplies it (the DTO requires it); there is no server default. It must be a
 * real calendar date and must not be after today in the tenant's timezone
 * (YYYY-MM-DD compares correctly as text).
 */
export async function resolveWithdrawEffectiveDate(
  prisma: PrismaService,
  tenantId: string,
  requested: string,
): Promise<string> {
  const today = await resolveTenantLocalDate(prisma, tenantId);
  const parsed = new Date(`${requested}T00:00:00.000Z`);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== requested
  ) {
    throw new BadRequestException(
      'effective_date is not a valid calendar date',
    );
  }
  if (requested > today) {
    throw new BadRequestException(
      'Withdrawal effective date cannot be after today',
    );
  }
  return requested;
}

/** The transfer_details written on withdrawal: reason, recording time and effective day. */
export async function withdrawalTransferDetails(
  prisma: PrismaService,
  tenantId: string,
  reason: string,
  requested: string,
): Promise<Record<string, string>> {
  return {
    withdrawal_reason: reason,
    withdrawn_at: new Date().toISOString(),
    withdrawal_effective_date: await resolveWithdrawEffectiveDate(
      prisma,
      tenantId,
      requested,
    ),
  };
}
