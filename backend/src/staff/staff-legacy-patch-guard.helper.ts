import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { UpdateStaffDto } from './dto/update-staff.dto';

/**
 * Prototype employment columns the legacy PATCH /staff/:id may no longer write
 * (feature-16 API Requirements, Blueprint Reconciliation C1). Employment endings go
 * through POST /staff/:id/employment-transitions and transfers through
 * POST /staff/:id/employment-transfers; a free-form status edit is not a process.
 */
export const LEGACY_CLOSED_EMPLOYMENT_FIELDS = [
  'employment_status',
  'termination_date',
  'termination_reason',
] as const satisfies readonly (keyof UpdateStaffDto)[];

/**
 * Refuses any closed employment field. A department edit stays a plain directory
 * label: UpdateStaffDto has no organization field, and nothing in the legacy update
 * path derives salary, contract or other terms from a department change, so an
 * identifier change can never transfer employment terms or compensation (FR-018).
 */
export function assertLegacyStaffPatchAllowed(dto: UpdateStaffDto): void {
  const closed = LEGACY_CLOSED_EMPLOYMENT_FIELDS.filter(
    (field) => dto[field] !== undefined,
  );
  if (closed.length > 0) {
    throw new DomainException(
      ErrorCode.EMPLOYMENT_LEGACY_FIELD_CLOSED,
      'Employment status and termination fields are recorded through employment transitions, not PATCH',
      { closed_fields: closed },
    );
  }
}
