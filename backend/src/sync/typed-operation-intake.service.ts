import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import {
  profileFactFrom,
  readActiveProfileSnapshot,
} from '../release-control/release-profile-facts.helper';
import {
  TypedOfflineOperationIntakeDto,
  TypedOfflineOperationResultDto,
} from './dto/typed-operation.dto';
import {
  TypedOperationRegistry,
  TypedOperationScope,
  schoolInRoleScope,
  toTypedRecord,
  typedEffectVerdict,
} from './typed-operation-intake.helper';
import {
  DISABLED_MESSAGE,
  admittedHandler,
  assertBoundHeader,
  reconcile,
  result,
} from './typed-operation-intake-steps.helper';

export interface TypedIntakeCaller {
  tenant_id: string;
  actor_user_id: string;
  roles: readonly string[];
  role_scope: { tenantWide?: boolean; organizationIds?: readonly string[] };
  /** Raw Idempotency-Key / X-Idempotency-Key header value. */
  idempotency_header: string | undefined;
}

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

  async intake(
    dto: TypedOfflineOperationIntakeDto,
    caller: TypedIntakeCaller,
  ): Promise<TypedOfflineOperationResultDto> {
    const record = toTypedRecord(dto);
    assertBoundHeader(record, caller.idempotency_header);
    const handler = admittedHandler(this.registry, record);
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
      profile_valid: profileFactFrom(
        snapshot,
        scope.tenant_id,
        record.catalogue_operation_id,
        disabled,
        now,
      ),
      effect_initiated: handlerFacts.initiated_effect_id !== null,
    };
    const verdict = typedEffectVerdict(
      handler,
      facts,
      handlerFacts.initiated_effect_id,
    );
    if (verdict.decision === 'DENY_BEFORE_EFFECT') {
      this.logger.warn(
        `typed operation denied before effect: ${record.catalogue_operation_id} [${verdict.failed.join(',')}]`,
      );
      if (verdict.failed.length === 1 && verdict.failed[0] === 'PROFILE') {
        throw new DomainException(
          ErrorCode.RELEASE_OPERATION_DISABLED,
          DISABLED_MESSAGE,
        );
      }
      throw new DomainException(
        ErrorCode.OPERATION_NOT_PERMITTED,
        'The operation is no longer permitted.',
        {
          failed: verdict.failed,
        },
      );
    }
    if (verdict.decision === 'RECONCILE_EXISTING') {
      return reconcile(
        handler,
        scope,
        record,
        verdict.effect_id,
        dto.reconcile_effect_id,
      );
    }
    if (dto.reconcile_effect_id !== undefined) {
      // Nothing was initiated under this intent: there is nothing to reconcile.
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Effect not found.',
      );
    }
    const effect = await handler.apply(scope, record);
    return result(record, 'APPLIED', effect.effect_id, effect.result);
  }

  /**
   * Tenant from the session; school must be in the route-authorized role scope
   * AND belong to that tenant (Prisma bypasses RLS, so both predicates are
   * explicit). A foreign or unknown school is 404 and reveals nothing.
   */
  private async resolveScope(
    schoolId: string,
    caller: TypedIntakeCaller,
  ): Promise<TypedOperationScope> {
    if (!schoolInRoleScope(caller.role_scope, schoolId)) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'School not found.',
      );
    }
    const school = await this.prisma.organizations.findFirst({
      where: { id: schoolId, tenant_id: caller.tenant_id },
      select: { id: true },
    });
    if (!school)
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'School not found.',
      );
    return {
      tenant_id: caller.tenant_id,
      school_id: school.id,
      actor_user_id: caller.actor_user_id,
      roles: caller.roles,
    };
  }
}
