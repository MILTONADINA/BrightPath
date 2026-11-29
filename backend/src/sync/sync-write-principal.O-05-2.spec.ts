import { ErrorCode } from '../common/errors/error-codes';
import { SyncOperationController } from './sync-operation.controller';
import { SyncOperationBatchService } from './sync-operation-batch.service';
import { SyncConflictReadController } from './sync-conflict-read.controller';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { SYNC_OPERATION_IDS } from './sync-operation-catalogue';
import { requireSyncRecordTenant } from './sync-record-scope.helper';
import { impersonatedSyncWriteRefusal } from './sync-impersonation.helper';

/**
 * O-05-2 (feature 05: impersonation is "Absent from the release-1 build") and
 * request-identity (FR-016: "refused, never resolved by reading either
 * subject"): a sync write acts only as the verified principal. While
 * impersonating, `sub` is the impersonated user, so EVERY sync write route
 * refuses, for every catalogue operation, before any read: POST
 * /sync/intents, each item of /sync/intents/batch, the legacy /sync/record
 * routes and POST /sync/conflicts/:id/resolution. Before this only grade
 * operations were refused; attendance, students, classes and security
 * rounds were written with the impersonated user's authority.
 */
const T = 'tenant-A';
const IMPERSONATED = { actorSub: 'u-support', impersonationSessionId: 's-1' };

function req(extra: Record<string, unknown> = {}) {
  return {
    user: { sub: 'u-teacher', tenant_id: T, ...extra },
    userRoles: ['teacher'],
  } as never;
}

let seq = 0;
function intent(operationId: string): SyncOperationRecordDto {
  seq += 1;
  return {
    operation_id: operationId,
    intent_id: `20000000-0000-4000-8000-${String(seq).padStart(12, '0')}`,
    record_id: `30000000-0000-4000-8000-${String(seq).padStart(12, '0')}`,
  } as SyncOperationRecordDto;
}

function controllers() {
  const operations = { submit: jest.fn().mockResolvedValue({ success: true }) };
  const batch = new SyncOperationBatchService(operations as never);
  const intents = new SyncOperationController(
    operations as never,
    batch,
    {} as never,
  );
  const resolutions = { resolve: jest.fn().mockResolvedValue({}) };
  const conflicts = new SyncConflictReadController(
    {} as never,
    resolutions as never,
  );
  return { operations, intents, resolutions, conflicts };
}

describe('O-05-2 sync writes act only as the verified principal', () => {
  it.each([...SYNC_OPERATION_IDS])(
    'POST /sync/intents refuses an impersonated %s before any read',
    async (operationId) => {
      const { intents, operations } = controllers();
      await expect(
        intents.submit(req(IMPERSONATED), intent(operationId)),
      ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
      expect(operations.submit).not.toHaveBeenCalled();
    },
  );

  it('POST /sync/intents/batch refuses every impersonated item, typed per item, with no effect', async () => {
    const { intents, operations } = controllers();
    const items = SYNC_OPERATION_IDS.map((id) => intent(id));
    const out = await intents.submitBatch(req(IMPERSONATED), { items });
    expect(out.map((r) => r.status)).toEqual(items.map(() => 'UNAUTHORIZED'));
    expect(out.map((r) => r.intent_id)).toEqual(items.map((i) => i.intent_id));
    expect(JSON.stringify(out)).not.toMatch(/u-|tenant-/);
    expect(operations.submit).not.toHaveBeenCalled();
  });

  it('the same principal, not impersonating, reaches the operation path on both routes', async () => {
    const { intents, operations } = controllers();
    await intents.submit(req(), intent('attendance_records.upsert'));
    // Two catalogue operations (students.delete left the catalogue, so the
    // batch now answers it UNSUPPORTED_VERSION before submit: F-2).
    const out = await intents.submitBatch(req(), {
      items: [intent('security_rounds.upsert'), intent('grades.delete')],
    });
    expect(out.map((r) => r.status)).toEqual(['COMMITTED', 'COMMITTED']);
    expect(operations.submit).toHaveBeenCalledTimes(3);
    expect(operations.submit.mock.calls[0].slice(1, 3)).toEqual([
      'u-teacher',
      T,
    ]);
  });

  it('the legacy /sync/record push and delete refuse an impersonated session for every table', () => {
    for (const table of [
      'attendance_records',
      'grades',
      'security_rounds',
      'students',
      'classes',
    ]) {
      expect(() => requireSyncRecordTenant(req(IMPERSONATED), table)).toThrow(
        expect.objectContaining({ code: ErrorCode.OPERATION_NOT_PERMITTED }),
      );
      expect(requireSyncRecordTenant(req(), table)).toBe(T);
    }
  });

  it('POST /sync/conflicts/:id/resolution refuses an impersonated resolver before re-applying anything', () => {
    const { conflicts, resolutions } = controllers();
    expect(() =>
      conflicts.resolve(
        req(IMPERSONATED),
        { conflictId: 'c-1' } as never,
        {} as never,
      ),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.OPERATION_NOT_PERMITTED }),
    );
    expect(resolutions.resolve).not.toHaveBeenCalled();
    conflicts.resolve(req(), { conflictId: 'c-1' } as never, {} as never);
    expect(resolutions.resolve).toHaveBeenCalledTimes(1);
  });

  it('an actor sub alone or a session id alone is impersonation', () => {
    expect(
      impersonatedSyncWriteRefusal(req({ actorSub: 'u-x' })),
    ).toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    expect(
      impersonatedSyncWriteRefusal(req({ impersonationSessionId: 's-2' })),
    ).toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    expect(impersonatedSyncWriteRefusal(req())).toBeNull();
  });
});
