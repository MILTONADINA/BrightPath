import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

// BP-GRADE-WITHDRAW-001: a withdrawn grade returns only through an approved grade
// revision. The grades_withdrawal_lock_guard trigger (20261107120000) refuses every
// write path with this message. Sync must answer with a 409 conflict, not a 500.
const WITHDRAWAL_REFUSAL =
  /a withdrawn grade can only return through an approved grade revision/;

/**
 * FR-021 / CTO 09:44: the withdrawn row itself (with its withdrawn state) is the
 * server version, never null, so the resolver sees what is withdrawn. tenant_id
 * is dropped like every other server record echoed to a client.
 */
export function gradeWithdrawnConflict(existing: {
  id: string;
  updated_at: Date;
  tenant_id?: string;
}): DomainException {
  const { tenant_id: _tenant, ...serverRecord } = existing;
  return new DomainException(
    ErrorCode.SYNC_CONFLICT,
    'Withdrawn grade cannot be changed by sync',
    {
      server_id: existing.id,
      server_updated_at: existing.updated_at.toISOString(),
      server_record: serverRecord,
      withdrawn: true,
    },
  );
}

export function isGradeWithdrawalRefusal(error: unknown): boolean {
  return error instanceof Error && WITHDRAWAL_REFUSAL.test(error.message);
}
