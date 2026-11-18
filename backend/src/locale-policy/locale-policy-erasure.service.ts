import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type {
  LocalePolicyErasureActionDto,
  LocalePolicyRightsCaseDto,
} from './dto/locale-policy-rights.dto';
import { LocalePolicyErasureExecutorService } from './locale-policy-erasure-executor.service';
import {
  approvePlanEffect,
  executePlanEffect,
} from './locale-policy-erasure-plan.helper';
import { loadCase, toCaseDto } from './locale-policy-erasure.helper';
import {
  localePolicyDigest,
  mapUniqueRace,
  runWithLocalePolicyIntent,
} from './locale-policy-intent.helper';
import type { LocalePolicyActor } from './locale-policy-level-structure.service';
import { assertSchoolInScope } from './locale-policy-request';

/**
 * BP-RIGHTS-ERASE-001 (US-24.4, FR-011, FR-014). An approved plan inventories
 * every copy; immutable history is lawfully excepted under the jurisdiction's
 * retention policy with an appended restriction fact, never deleted. Approve and
 * execute are distinct actors. A case completes only when every item is
 * terminal (SC-004). Disabled in V1 (LB-08-RIGHTS-MANUAL).
 */
@Injectable()
export class LocalePolicyErasureService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly executor: LocalePolicyErasureExecutorService,
  ) {}

  async approve(
    actor: LocalePolicyActor,
    caseId: string,
    organizationId: string,
    dto: LocalePolicyErasureActionDto,
  ): Promise<LocalePolicyRightsCaseDto> {
    assertSchoolInScope(actor.scope, organizationId);
    const scope = {
      tenantId: actor.tenantId,
      organizationId,
      actorId: actor.actorId,
    };
    const digest = localePolicyDigest('PRIVACY_ERASURE_PLAN_APPROVE', caseId, {
      ...dto,
    });
    return mapUniqueRace(
      () =>
        this.prisma.$transaction((tx) =>
          runWithLocalePolicyIntent(
            tx,
            {
              ...scope,
              operation: 'PRIVACY_ERASURE_PLAN_APPROVE',
              intentId: dto.intent_id,
              digest,
            },
            () => approvePlanEffect(tx, scope, caseId),
          ),
        ),
      'CASE_NOT_READY',
    );
  }

  async execute(
    actor: LocalePolicyActor,
    caseId: string,
    organizationId: string,
    dto: LocalePolicyErasureActionDto,
  ): Promise<LocalePolicyRightsCaseDto> {
    assertSchoolInScope(actor.scope, organizationId);
    const scope = {
      tenantId: actor.tenantId,
      organizationId,
      actorId: actor.actorId,
    };
    const digest = localePolicyDigest('PRIVACY_ERASURE_PLAN_EXECUTE', caseId, {
      ...dto,
    });
    return mapUniqueRace(
      () =>
        this.prisma.$transaction((tx) =>
          runWithLocalePolicyIntent(
            tx,
            {
              ...scope,
              operation: 'PRIVACY_ERASURE_PLAN_EXECUTE',
              intentId: dto.intent_id,
              digest,
            },
            () => executePlanEffect(tx, scope, caseId, this.executor),
          ),
        ),
      null,
    );
  }

  async read(
    actor: LocalePolicyActor,
    caseId: string,
    organizationId: string,
  ): Promise<LocalePolicyRightsCaseDto> {
    assertSchoolInScope(actor.scope, organizationId);
    return toCaseDto(
      await loadCase(this.prisma, actor.tenantId, organizationId, caseId),
    );
  }
}
