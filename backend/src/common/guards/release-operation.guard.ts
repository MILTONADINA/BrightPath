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
import { ReleaseCatalogueGateService } from '../../release-catalogue/release-catalogue-gate.service';
import { CatalogueDenialReporter } from '../../release-catalogue/release-catalogue-denial.helper';

/**
 * Feature 39 global operation guard (FR-008, FR-010, FR-012, FR-013, FR-015).
 *
 * 1. Emergency disable: while in force, every route answers
 *    503 RELEASE.AUTHORITY.UNAVAILABLE except the tenant-data-free probes,
 *    the release-control disable/receipt path and the reconciliation reads
 *    (GET /sync/conflicts/:table/:id), which stay usable (FR-013, US-39.4).
 * 2. Legacy generic table sync is identified by exact controller + handler
 *    (never a prefix) and denied with 404 RELEASE.OPERATION.DISABLED.
 * 3. Closed catalogue (FR-008, US-39.3): the exact compiled binding must have
 *    a catalogue entry that its boot rule or the active manifest admits. An
 *    unmapped binding never inherits a neighbouring route's permission and
 *    answers 404 RELEASE.OPERATION.DISABLED (503 RELEASE.AUTHORITY.UNAVAILABLE
 *    while the admission store is unreadable).
 *
 * Development and test runtimes are REPORT-ONLY for 2 and 3 (Rollout:
 * "compared report-only ... then blocking in the release artifact only"):
 * the denial is logged as a signal and the call is served.
 *
 * Release-restricted runtime (INV-AUTHZ-028: this path is subordinate to
 * ADR-007 and "its request-time reads may only deny ... and never substitute
 * for the ADR-007 ReleaseAdmissionGuard decision"; ADR-007 section 7: no
 * positive decision is cached). The guard only denies: on an emergency-disable
 * row read uncached (1), or when the binding is not a typed catalogue entry
 * compiled into this artifact (2, and 3 without any manifest read). Otherwise
 * it defers: admission is ReleaseAdmissionGuard's ADR-007 decision and fence.
 */
@Injectable()
export class ReleaseOperationGuard implements CanActivate {
  private readonly logger = new Logger(ReleaseOperationGuard.name);
  private readonly reporter = new CatalogueDenialReporter(this.logger);

  constructor(
    private readonly reflector: Reflector,
    private readonly disableState: ReleaseDisableStateService,
    private readonly catalogue: ReleaseCatalogueGateService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (
      this.reflector.getAllAndOverride<boolean>(
        RELEASE_AUTHORITY_PROBE_KEY,
        targets,
      ) === true
    )
      return true;
    const controller = context.getClass().name;
    const handler = context.getHandler().name;
    const exempt =
      this.reflector.getAllAndOverride<boolean>(
        RELEASE_CONTROL_ROUTE_KEY,
        targets,
      ) === true || isReconciliationHandler(controller, handler);
    const restricted = isReleaseRestrictedRuntime(process.env);
    if (!exempt && (await this.emergencyDisabled(restricted))) {
      this.logger.warn(
        'operation_gate_denied_total{class=any,reason=EMERGENCY_DISABLED}',
      );
      throw new DomainException(
        ErrorCode.RELEASE_AUTHORITY_UNAVAILABLE,
        'This operation is temporarily disabled.',
      );
    }
    const operationId = legacyGenericSyncOperationId(controller, handler);
    if (
      legacyGenericSyncVerdict(operationId, ACTIVE_PROFILE_LEGACY_ENABLED) ===
      'DENY'
    ) {
      this.logger.warn(
        `operation_gate_denied_total{class=GENERIC_SYNC,reason=NOT_ADMITTED} op=${operationId}`,
      );
      if (!restricted) return true; // report-only outside the release artifact
      throw new DomainException(
        ErrorCode.RELEASE_OPERATION_DISABLED,
        'This operation is not available.',
      );
    }
    if (restricted) {
      // Deny-only: defer to the ADR-007 decision for a compiled typed entry.
      if (this.catalogue.isCompiledTypedOperation(context)) return true;
      this.logger.warn(
        'operation_gate_denied_total{class=UNMAPPED,reason=NOT_COMPILED_TYPED_ENTRY}',
      );
      throw new DomainException(
        ErrorCode.RELEASE_OPERATION_DISABLED,
        'This operation is not available.',
      );
    }
    const { binding, verdict } = await this.catalogue.evaluate(context);
    if (verdict.allow) return true;
    this.reporter.report(binding, verdict, restricted);
    return true; // report-only outside the release artifact
  }

  /** Uncached in the release artifact; today's cached read elsewhere. */
  private emergencyDisabled(restricted: boolean): Promise<boolean> {
    return restricted
      ? this.disableState.isDisabledFresh()
      : this.disableState.isDisabled();
  }
}

/** No approved profile enables a legacy generic-sync operation. */
export const ACTIVE_PROFILE_LEGACY_ENABLED: ReadonlySet<string> = new Set();
