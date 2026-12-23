import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  RESOURCE_SELECT,
  toResourceView,
} from './academic-resource-version.helper';

/**
 * The room link of a resource version (FR-038). Only the write path selects
 * `facility_id`, so the list and history reads do not depend on the column.
 */
export const FACILITY_LINK_MIGRATION =
  '20261223070000_academic_resource_facility_link.sql';

export const LINKED_RESOURCE_SELECT = {
  ...RESOURCE_SELECT,
  facility_id: true,
} as const;

export type LinkedResourceRow = Prisma.academic_resource_versionsGetPayload<{
  select: typeof LINKED_RESOURCE_SELECT;
}>;

export function toLinkedView(row: LinkedResourceRow, today: string) {
  return {
    ...toResourceView(row, today),
    facility_id: row.facility_id ?? null,
  };
}

/** A facility of another tenant or school, or of no school, is never linked. */
export async function assertSchoolFacility(
  tx: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string,
  facilityId: string | null,
): Promise<string | null> {
  if (!facilityId) return null;
  const facility = await tx.facilities.findFirst({
    where: {
      id: facilityId,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: { id: true },
  });
  if (!facility) {
    throw new DomainException(
      ErrorCode.ACADEMIC_RESOURCE_VALUE_INVALID,
      'The facility is not a room or resource of this school.',
    );
  }
  return facilityId;
}
