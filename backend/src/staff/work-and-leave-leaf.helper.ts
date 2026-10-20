import { WL_CODES } from '../common/graph-work-and-leave-policy-helper';
import { WorkLeaveException } from './dto/work-and-leave.dto';

/**
 * Consistent with ADR-006 SCHOOL-SCOPE-AC-008 (no transfer clause): an intent replay that resolves to another
 * school's record (e.g. after a staff transfer) is answered exactly like a
 * missing record, so neither the row nor the existence of the intent leaks.
 * Same body and status as WorkLeaveKernelHelper.notFound(). A pre-backfill
 * row with no school yet carries none to contradict the caller's.
 */
export function assertSameLeaf(
  row: { organization_id: string | null } | null | undefined,
  organizationId: string,
): void {
  if (row?.organization_id && row.organization_id !== organizationId)
    throw new WorkLeaveException(
      WL_CODES.NOT_FOUND,
      404,
      'The requested record was not found.',
    );
}
