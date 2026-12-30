import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  definedSyncPushPayload,
  SyncPushRecordDto,
} from './dto/sync-push-record.dto';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncHelperService, SyncableTable } from './sync-helper.service';
import { assertSyncReplayAdmitted } from './sync-offline-admission.helper';
import { conflictFactsFrom } from './sync-operation-conflict-result';
import { requireSyncRecordTenant } from './sync-record-scope.helper';
import { SyncUpsertResult, SyncUpsertService } from './sync-upsert.service';

/** POST and PATCH /sync/record/:table[/:id]. */
export async function pushSyncRecord(
  helper: SyncHelperService,
  upsertService: SyncUpsertService,
  req: AuthenticatedRequest,
  table: string,
  data: SyncPushRecordDto,
): Promise<SyncUpsertResult> {
  assertSyncReplayAdmitted(table); // feature 27: admission before any read
  const tenantId = requireSyncRecordTenant(req, table);
  const payload = definedSyncPushPayload(data);
  try {
    // DomainException (409 / 400 missing-FK / validation) propagates to the
    // global filter, so the client gets the real status (never swallowed).
    return await upsertService.upsert(
      table as SyncableTable,
      payload,
      req.user.sub,
      tenantId,
      req.userRoles,
    );
  } catch (err) {
    if (!conflictFactsFrom(err)) throw err;
    const { _base_updated_at: base, ...authored } = payload;
    // FR-032: the 409 names the server conflict it stored.
    throw await helper.nameRecordConflict(err, {
      table: table as SyncableTable,
      action: 'upsert',
      recordId: String(payload.id),
      payload: authored,
      base,
      tenantId,
      userId: req.user.sub,
    });
  }
}

/** DELETE /sync/record/:table/:id. */
export async function removeSyncRecord(
  helper: SyncHelperService,
  deleteAuthz: SyncDeleteAuthzService,
  req: AuthenticatedRequest,
  table: string,
  id: string,
  base: string | undefined,
): Promise<{ success: boolean }> {
  assertSyncReplayAdmitted(table); // feature 27: admission before any read
  const tenantId = requireSyncRecordTenant(req, table);
  // The coarse @Roles(...SYNC_WRITE_ROLES) allowlist is NOT authorization for
  // THIS row: mirror the online REST DELETE per-table role gate + per-record
  // ownership (and tenant scope) before deleting (foreign-tenant id → 404).
  await deleteAuthz.assertCanDelete(
    table as SyncableTable,
    id,
    tenantId,
    req.user.sub,
    req.userRoles,
  );
  try {
    // Errors propagate to the global filter (real non-2xx; no swallow).
    await helper.deleteAtBase(
      table as SyncableTable,
      id,
      tenantId,
      req.user.sub,
      base,
    );
  } catch (err) {
    if (!conflictFactsFrom(err)) throw err;
    throw await helper.nameRecordConflict(err, {
      table: table as SyncableTable,
      action: 'delete',
      recordId: id,
      payload: {},
      base,
      tenantId,
      userId: req.user.sub,
    });
  }
  return { success: true };
}
