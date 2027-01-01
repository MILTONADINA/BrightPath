import { ForbiddenException, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { parseWorkOrderEvidenceKinds } from '../common/graph-security-operations-policy-helper';
import {
  applyOnce,
  intentDigest,
  pageByField,
  type PageQuery,
} from '../common/security-content/governed-record.helper';
import { securityIntentConflict } from './security-governance-conflict.helper';
import {
  auditSecurityOperation,
  securityRecordNotFound,
  type SecurityActor,
} from './security-operations.helper';
import {
  invalidLifecycleCommand,
  lifecycleConflict,
  lifecycleScope,
} from './security-governed-lifecycle.helper';
import { SecurityGovernedConfigurationService } from './security-governed-configuration.service';
import type { WorkOrderTypeDraftDto } from './dto/security-governed.dto';
import { requireFreshFactor } from './security-step-up.helper';

/**
 * Feature 33 FR-017: a type is drafted by one person and published by another.
 * An edit is a new revision of the same (type, base version); everyone who wrote
 * a revision is an author and none of them may publish it.
 */
@Injectable()
export class SecurityWorkOrderTypeDraftsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configuration: SecurityGovernedConfigurationService,
  ) {}

  draft(actor: SecurityActor, input: WorkOrderTypeDraftDto) {
    const kinds = parseWorkOrderEvidenceKinds(input.required_evidence_kinds);
    if (!kinds || kinds.length !== input.required_evidence_kinds.length)
      invalidLifecycleCommand();
    const scope = lifecycleScope(actor);
    const content = {
      type_code: input.type_code,
      required_evidence_kinds: kinds,
      base_version: input.expected_version,
    };
    const digest = intentDigest('work-order-type.draft', {
      ...scope,
      actor: actor.userId,
      content,
    });
    const key = [actor.tenantId, actor.schoolId];
    return applyOnce({
      digest,
      find: () =>
        this.prisma.facility_work_order_type_drafts.findFirst({
          where: { ...scope, intent_id: input.intent_id },
        }),
      collided: securityIntentConflict,
      effect: () =>
        withNaturalKeyLock(
          this.prisma,
          'security-governed-lifecycle',
          key,
          async (tx) => {
            const current = await tx.facility_work_order_types.findFirst({
              where: { ...scope, type_code: content.type_code },
              orderBy: { version: 'desc' },
              select: { version: true },
            });
            if ((current?.version ?? 0) !== content.base_version)
              lifecycleConflict();
            const draft = await tx.facility_work_order_type_drafts.create({
              data: {
                ...scope,
                ...content,
                revision: (await latestRevision(tx, actor, content)) + 1,
                drafted_by: actor.userId,
                intent_id: input.intent_id,
                request_digest: digest,
                created_at: new Date(),
              },
            });
            await auditSecurityOperation(tx, actor, {
              action: 'facility.workorder_type.draft',
              resourceType: 'FacilityWorkOrderTypeDraft',
              resourceId: draft.id,
            });
            return draft;
          },
        ),
    });
  }

  async publish(
    actor: SecurityActor,
    draftId: string,
    intentId: string,
    now = new Date(),
  ) {
    await requireFreshFactor(this.prisma, actor.userId, actor.sessionId);
    const draft = await this.prisma.facility_work_order_type_drafts.findFirst({
      where: { ...lifecycleScope(actor), id: draftId },
    });
    if (!draft) throw securityRecordNotFound();
    return this.configuration.publishWorkOrderType(
      actor,
      {
        id: intentId,
        draftId,
        expectedVersion: draft.base_version,
        typeCode: draft.type_code,
        requiredEvidenceKinds: draft.required_evidence_kinds,
      },
      now,
      async (tx) => {
        await requireFreshFactor(tx, actor.userId, actor.sessionId);
        const own = await tx.facility_work_order_type_drafts.findFirst({
          where: {
            ...lifecycleScope(actor),
            type_code: draft.type_code,
            base_version: draft.base_version,
            drafted_by: actor.userId,
          },
        });
        if (own)
          throw new ForbiddenException({
            code: 'SECURITY_LIFECYCLE_SECOND_PERSON_REQUIRED',
          });
        if ((await latestRevision(tx, actor, draft)) !== draft.revision)
          lifecycleConflict();
      },
    );
  }

  /** The school's drafts, newest first. */
  list(actor: SecurityActor, query: PageQuery) {
    const scope = lifecycleScope(actor);
    return pageByField(
      query,
      'created_at',
      (id) =>
        this.prisma.facility_work_order_type_drafts.findFirst({
          where: { ...scope, id },
        }),
      (after, orderBy, take) =>
        this.prisma.facility_work_order_type_drafts.findMany({
          where: { ...scope, ...after },
          orderBy,
          take,
        }),
    );
  }
}

async function latestRevision(
  tx: Prisma.TransactionClient,
  actor: SecurityActor,
  type: { type_code: string; base_version: number },
): Promise<number> {
  const row = await tx.facility_work_order_type_drafts.findFirst({
    where: {
      ...lifecycleScope(actor),
      type_code: type.type_code,
      base_version: type.base_version,
    },
    orderBy: { revision: 'desc' },
    select: { revision: true },
  });
  return row?.revision ?? 0;
}
