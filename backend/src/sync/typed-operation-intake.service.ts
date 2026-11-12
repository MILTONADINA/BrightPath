import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  TypedOperationRecord,
  boundIdempotencyKey,
  validateTypedOperationRecord,
} from '../common/graph-typed-offline-policy-helper';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { profileFactFrom, readActiveProfileSnapshot } from '../release-control/release-profile-facts.helper';
import { TypedOfflineOperationIntakeDto, TypedOfflineOperationResultDto } from './dto/typed-operation.dto';
import {
  TypedOperationHandler,
  TypedOperationRegistry,
  TypedOperationScope,
  boundRefusals,
  classifyIntakeRefusals,
  schoolInRoleScope,
  toTypedRecord,
  typedEffectVerdict,
} from './typed-operation-intake.helper';

export interface TypedIntakeCaller {
  tenant_id: string;
  actor_user_id: string;
  roles: readonly string[];
  role_scope: { tenantWide?: boolean; organizationIds?: readonly string[] };
  /** Raw Idempotency-Key / X-Idempotency-Key header value. */
  idempotency_header: string | undefined;
}

/** O-53-4: one byte-identical body for every unregistered/unadmitted id. */
const DISABLED_MESSAGE = 'This operation is not available.';

/**
 * Feature 39 FR-003 / FR-009: POST /sync/operations intake. Order:
 * shape (400) -> allowlist (404 DISABLED) -> tenant+school scope (404) ->
 * server-derived effect-time revalidation -> effect or reconciliation.
 * Replay with the same Idempotency-Key and different content is refused by
 * the global IdempotencyInterceptor (409 IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST).
 */
@Injectable()
export class TypedOperationIntakeService {
  private readonly logger = new Logger(TypedOperationIntakeService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly registry: TypedOperationRegistry,
    private readonly disableState: ReleaseDisableStateService,
  ) {}

  async intake(dto: TypedOfflineOperationIntakeDto, caller: TypedIntakeCaller): Promise<TypedOfflineOperationResultDto> {
    const record = toTypedRecord(dto);
    this.assertBoundHeader(record, caller.idempotency_header);
    const handler = this.admittedHandler(record);
    const scope = await this.resolveScope(dto.school_id, caller);
    const now = new Date();
    const [snapshot, disabled, handlerFacts] = await Promise.all([
      readActiveProfileSnapshot(this.prisma),
      this.disableState.isDisabled(now.getTime()),
      handler.deriveFacts(scope, record),
    ]);
    const facts = {
      entitlement_valid: handlerFacts.entitlement_valid,
      relationship_valid: handlerFacts.relationship_valid,
      provider_gate_open: handlerFacts.provider_gate_open,
      profile_valid: profileFactFrom(snapshot, scope.tenant_id, record.catalogue_operation_id, disabled, now),
      effect_initiated: handlerFacts.initiated_effect_id !== null,
    };
    const verdict = typedEffectVerdict(handler, facts, handlerFacts.initiated_effect_id);
    if (verdict.decision === 'DENY_BEFORE_EFFECT') {
      this.logger.warn(`typed operation denied before effect: ${record.catalogue_operation_id} [${verdict.failed.join(',')}]`);
      if (verdict.failed.length === 1 && verdict.failed[0] === 'PROFILE') {
        throw new DomainException(ErrorCode.RELEASE_OPERATION_DISABLED, DISABLED_MESSAGE);
      }
      throw new DomainException(ErrorCode.OPERATION_NOT_PERMITTED, 'The operation is no longer permitted.', {
        failed: verdict.failed,
      });
    }
    if (verdict.decision === 'RECONCILE_EXISTING') {
      return this.reconcile(handler, scope, record, verdict.effect_id, dto.reconcile_effect_id);
    }
    if (dto.reconcile_effect_id !== undefined) {
      // Nothing was initiated under this intent: there is nothing to reconcile.
      throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Effect not found.');
    }
    const effect = await handler.apply(scope, record);
    return this.result(record, 'APPLIED', effect.effect_id, effect.result);
  }

  /** FR-003: the header key must be exactly `<catalogue_operation_id>:<intent_id>`. */
  private assertBoundHeader(record: TypedOperationRecord, header: string | undefined): void {
    const bound = boundIdempotencyKey(record.catalogue_operation_id, record.intent_id);
    if (header !== bound || record.idempotency_key !== bound) {
      throw new DomainException(ErrorCode.VALIDATION_FIELD_INVALID, 'Idempotency-Key must be bound to the operation and intent.', {
        refusals: ['IDEMPOTENCY_NOT_BOUND'],
      });
    }
  }

  private admittedHandler(record: TypedOperationRecord): TypedOperationHandler {
    const refusals = [...validateTypedOperationRecord(record, this.registry.allowlist()), ...boundRefusals(record)];
    const verdict = classifyIntakeRefusals(refusals);
    if (verdict.kind === 'REFUSE_SHAPE') {
      throw new DomainException(ErrorCode.VALIDATION_FIELD_INVALID, 'The typed operation record was refused.', {
        refusals: verdict.refusals,
      });
    }
    const handler = this.registry.get(record.catalogue_operation_id);
    if (verdict.kind === 'DISABLED' || !handler) {
      throw new DomainException(ErrorCode.RELEASE_OPERATION_DISABLED, DISABLED_MESSAGE);
    }
    return handler;
  }

  /**
   * Tenant from the session; school must be in the route-authorized role scope
   * AND belong to that tenant (Prisma bypasses RLS, so both predicates are
   * explicit). A foreign or unknown school is 404 and reveals nothing.
   */
  private async resolveScope(schoolId: string, caller: TypedIntakeCaller): Promise<TypedOperationScope> {
    if (!schoolInRoleScope(caller.role_scope, schoolId)) {
      throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'School not found.');
    }
    const school = await this.prisma.organizations.findFirst({
      where: { id: schoolId, tenant_id: caller.tenant_id },
      select: { id: true },
    });
    if (!school) throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'School not found.');
    return {
      tenant_id: caller.tenant_id,
      school_id: school.id,
      actor_user_id: caller.actor_user_id,
      roles: caller.roles,
    };
  }

  /** FR-009: resolve ONLY the original effect; a new effect is never started. */
  private async reconcile(
    handler: TypedOperationHandler,
    scope: TypedOperationScope,
    record: TypedOperationRecord,
    effectId: string,
    claimedEffectId: string | undefined,
  ): Promise<TypedOfflineOperationResultDto> {
    if (claimedEffectId !== undefined && claimedEffectId !== effectId) {
      throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Effect not found.');
    }
    if (!handler.reconcile) {
      throw new DomainException(ErrorCode.OPERATION_NOT_PERMITTED, 'The operation is no longer permitted.');
    }
    const resolved = await handler.reconcile(scope, record, effectId);
    return this.result(record, 'RECONCILED', effectId, resolved.result);
  }

  private result(
    record: TypedOperationRecord,
    outcome: TypedOfflineOperationResultDto['outcome'],
    effectId: string | null,
    result: Record<string, unknown> | null,
  ): TypedOfflineOperationResultDto {
    return {
      intent_id: record.intent_id,
      catalogue_operation_id: record.catalogue_operation_id,
      outcome,
      effect_id: effectId,
      result,
    };
  }
}
