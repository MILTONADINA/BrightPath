import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../decorators/release-authority-probe.decorator';
import { RELEASE_CONTROL_ROUTE_KEY } from '../decorators/release-control-route.decorator';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  isReconciliationHandler,
  legacyGenericSyncOperationId,
  legacyGenericSyncVerdict,
} from '../graph-typed-offline-policy-helper';
import { isReleaseRestrictedRuntime } from './release-admission.guard';
import { ReleaseDisableStateService } from '../../release-control/release-disable-state.service';

/**
 * Feature 39 global operation guard (FR-010, FR-013, FR-015).
 *
 * 1. Emergency disable: while in force, every route answers
 *    503 RELEASE.AUTHORITY.UNAVAILABLE except the tenant-data-free probes,
 *    the release-control disable/receipt path and the reconciliation reads
 *    (GET /sync/conflicts/:table/:id), which stay usable (FR-013, US-39.4).
 * 2. Legacy generic table sync (POST /sync/:table, /sync/record/:table,
 *    PATCH/DELETE /sync/record/:table/:id, POST /sync/offline-pack) is
 *    identified by exact controller + handler (never a prefix). No approved
 *    profile enables it, so release-restricted runtimes answer
 *    404 RELEASE.OPERATION.DISABLED. Development and test runtimes are
 *    REPORT-ONLY (Rollout: "compared report-only ... then blocking in the
 *    release artifact only"): the call is logged as a denial signal and served.
 */
@Injectable()
export class ReleaseOperationGuard implements CanActivate {
  private readonly logger = new Logger(ReleaseOperationGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly disableState: ReleaseDisableStateService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(RELEASE_AUTHORITY_PROBE_KEY, targets) === true) return true;
    const controller = context.getClass().name;
    const handler = context.getHandler().name;
    const exempt =
      this.reflector.getAllAndOverride<boolean>(RELEASE_CONTROL_ROUTE_KEY, targets) === true ||
      isReconciliationHandler(controller, handler);
    if (!exempt && (await this.disableState.isDisabled())) {
      this.logger.warn('operation_gate_denied_total{class=any,reason=EMERGENCY_DISABLED}');
      throw new DomainException(ErrorCode.RELEASE_AUTHORITY_UNAVAILABLE, 'This operation is temporarily disabled.');
    }
    const operationId = legacyGenericSyncOperationId(controller, handler);
    if (legacyGenericSyncVerdict(operationId, ACTIVE_PROFILE_LEGACY_ENABLED) !== 'DENY') return true;
    this.logger.warn(`operation_gate_denied_total{class=GENERIC_SYNC,reason=NOT_ADMITTED} op=${operationId}`);
    if (!isReleaseRestrictedRuntime(process.env)) return true; // report-only outside the release artifact
    throw new DomainException(ErrorCode.RELEASE_OPERATION_DISABLED, 'This operation is not available.');
  }
}

/** No approved profile enables a legacy generic-sync operation. */
export const ACTIVE_PROFILE_LEGACY_ENABLED: ReadonlySet<string> = new Set();
