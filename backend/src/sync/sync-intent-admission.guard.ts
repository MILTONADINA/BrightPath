import {
  applyDecorators,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { AdmitsStaffByGrant } from '../auth/role-grants/staff-grant-route';
import { grantSchools } from '../auth/role-grants/school-capability-grants.helper';
import { requireAttendanceCaptureGrants } from '../attendance/attendance-capture-grant.helper';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import {
  OfflineRecoveryAdmissionGuard,
  OfflineRecoveryOperationGate,
} from '../offline/offline-recovery.helper';

/**
 * Feature 57, ruling on `sync.replay` (b1231 P4-35, PROVISIONAL): the typed
 * intent routes have no right of their own. A stored intent is admitted by the
 * rule of its online operation (role, grant, school and record), which the
 * class RolesGuard and the operation service check again when it is sent. This
 * guard therefore adds nothing in an unrestricted runtime; a release-restricted
 * runtime still needs `sync.replay` on its admitted list.
 *
 * It is for POST /sync/intents, /sync/intents/batch and the intent status read
 * only. The generic envelope and the table routes keep the profile gate.
 */
@Injectable()
export class SyncIntentAdmissionGuard extends OfflineRecoveryAdmissionGuard {
  override async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!isReleaseRestrictedRuntime(process.env)) return true;
    return super.canActivate(context);
  }
}

/** The intent routes' gate: same metadata and contract, its own admission. */
export const SyncIntentAdmissionGate = (
  mode: 'single' | 'batch' | 'status' = 'single',
): MethodDecorator =>
  applyDecorators(
    OfflineRecoveryOperationGate('sync.replay', SyncIntentAdmissionGuard),
    AdmitsStaffByGrant(
      async ({ request, prisma, tenantId }) => {
        if (mode !== 'status') {
          const body = request.body;
          const items =
            mode === 'single'
              ? [body]
              : body && typeof body === 'object' && 'items' in body
                ? body.items
                : null;
          if (
            !Array.isArray(items) ||
            !items.length ||
            items.length > 100 ||
            !items.every(
              (item: unknown) =>
                !!item &&
                typeof item === 'object' &&
                'operation_id' in item &&
                item.operation_id === 'attendance_records.upsert',
            )
          )
            return null;
        }
        const schools = grantSchools(
          await requireAttendanceCaptureGrants(
            prisma,
            request.user.sub,
            tenantId,
          ),
        );
        return schools.length === 1 ? schools[0] : null;
      },
      () => new ForbiddenException(),
    ),
  );
