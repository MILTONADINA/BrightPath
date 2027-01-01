import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import {
  assertRecruitmentGrantNow,
  refuseOwnRecord,
} from './recruitment-live-grant.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  POLICY_STATUS,
  policyMissingParts,
  projectPolicy,
  scopedPolicyWhere,
} from './recruitment-policy-model.helper';
import {
  reloadPolicy,
  runPolicyIntent,
} from './recruitment-policy-write.helper';
import { RECRUITMENT_REFUSAL } from './recruitment-policy.helper';
import { recruitmentRefusal } from './recruitment-refusal.helper';
import {
  assertSchoolInScope,
  type RequisitionActor,
} from './recruitment-requisition-model.helper';
import type {
  CreateRecruitmentPolicyDraftDto,
  ListRecruitmentPoliciesQueryDto,
  PublishRecruitmentPolicyDto,
} from './recruitment-policy.dto';

const DEFAULT_LIMIT = 25;

/**
 * BPA-RECRUITMENT school policy versions (features/feature-32-recruitment.md
 * FR-007, FR-008, FR-015). A school drafts a policy, then publishes it once; a
 * published version is immutable and the next change is a new version. There is
 * no default value: until a version is published, requisition publication
 * refuses. Every write carries its intent and audit row in one transaction.
 */
@Injectable()
export class RecruitmentPoliciesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async createDraft(
    actor: RequisitionActor,
    dto: CreateRecruitmentPolicyDraftDto,
  ) {
    assertSchoolInScope(actor, dto.organization_id);
    const { intent_id, ...payload } = dto;
    const row = await runPolicyIntent(
      this.prisma,
      this.audit,
      actor,
      {
        intentId: intent_id,
        operation: 'policy.draft',
        policyId: null,
        payload,
      },
      async (tx) => {
        const latest = await tx.recruitment_policy_versions.findFirst({
          where: {
            tenant_id: actor.tenantId,
            organization_id: dto.organization_id,
          },
          orderBy: { version_no: 'desc' },
          select: { version_no: true },
        });
        return tx.recruitment_policy_versions.create({
          data: {
            tenant_id: actor.tenantId,
            organization_id: dto.organization_id,
            version_no: (latest?.version_no ?? 0) + 1,
            policy_reference: dto.policy_reference,
            required_application_fields: dto.required_application_fields,
            status: POLICY_STATUS.DRAFT,
            created_by_user_id: actor.userId,
          },
        });
      },
    );
    return projectPolicy(row);
  }

  async publish(
    actor: RequisitionActor,
    id: string,
    dto: PublishRecruitmentPolicyDto,
  ) {
    const row = await runPolicyIntent(
      this.prisma,
      this.audit,
      actor,
      {
        intentId: dto.intent_id,
        operation: 'policy.publish',
        policyId: id,
        payload: {},
        beforeReplay: (tx, stored) =>
          assertRecruitmentGrantNow(
            tx,
            actor,
            stored.organization_id,
            'recruitment.policy.manage',
          ),
      },
      async (tx) => {
        const draft = await reloadPolicy(tx, actor, id);
        await assertRecruitmentGrantNow(
          tx,
          actor,
          draft.organization_id,
          'recruitment.policy.manage',
        );
        refuseOwnRecord(draft.created_by_user_id === actor.userId);
        if (draft.status !== POLICY_STATUS.DRAFT) {
          throw recruitmentRefusal({
            ok: false,
            reason: RECRUITMENT_REFUSAL.POLICY_NOT_DRAFT,
          });
        }
        const newer = await tx.recruitment_policy_versions.findFirst({
          where: {
            tenant_id: actor.tenantId,
            organization_id: draft.organization_id,
            version_no: { gt: draft.version_no },
          },
          select: { id: true },
        });
        if (newer) {
          throw new DomainException(
            ErrorCode.RECRUITMENT_POLICY_NOT_DRAFT,
            'Only the newest draft can be published',
          );
        }
        const verdict = policyMissingParts(draft);
        if (!verdict.ok) throw recruitmentRefusal(verdict);
        const moved = await tx.recruitment_policy_versions.updateMany({
          where: {
            id,
            tenant_id: actor.tenantId,
            organization_id: draft.organization_id,
            status: POLICY_STATUS.DRAFT,
          },
          data: {
            status: POLICY_STATUS.PUBLISHED,
            approved_by_user_id: actor.userId,
            approved_at: new Date(),
          },
        });
        if (moved.count !== 1) {
          throw new DomainException(
            ErrorCode.RECRUITMENT_POLICY_NOT_DRAFT,
            'The policy version was already published',
          );
        }
        return reloadPolicy(tx, actor, id);
      },
    );
    return projectPolicy(row);
  }

  async list(actor: RequisitionActor, query: ListRecruitmentPoliciesQueryDto) {
    if (query.organization_id)
      assertSchoolInScope(actor, query.organization_id);
    const limit = Math.min(query.limit ?? DEFAULT_LIMIT, 100);
    const where = {
      ...scopedPolicyWhere(actor),
      ...(query.organization_id
        ? { organization_id: query.organization_id }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.recruitment_policy_versions.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
      }),
      this.prisma.recruitment_policy_versions.count({ where }),
    ]);
    const page = toCursorPage(rows, limit, total);
    return {
      pagination: 'LIVE_KEYSET' as const,
      data: page.data.map(projectPolicy),
      meta: page.meta,
    };
  }
}
