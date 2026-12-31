import { ExecutionContext, Injectable } from '@nestjs/common';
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
export const SyncIntentAdmissionGate = (): MethodDecorator =>
  OfflineRecoveryOperationGate('sync.replay', SyncIntentAdmissionGuard);
