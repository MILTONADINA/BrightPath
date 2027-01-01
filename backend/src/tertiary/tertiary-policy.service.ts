import { requireTertiaryDuty } from './tertiary-authority.helper';
import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  TertiaryPolicyListQueryDto,
  TertiaryPublishPolicyDto,
} from './dto/tertiary-policy.dto';
import {
  auditTertiary,
  createIdempotent,
  keysetPage,
  tertiaryClock,
} from './tertiary-db.helper';
import { policyBodyValid } from './tertiary-policy-bodies.helper';
import { toJsonObject } from './tertiary-json.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  type TertiaryActor,
} from './tertiary-scope.helper';

const POLICY_SELECT = {
  id: true,
  policy_kind: true,
  version_no: true,
  status: true,
  body: true,
} as const;

/**
 * Versioned tertiary policies (FR-001). A policy is a school-scoped record
 * with no default: until one is published, every dependent transition refuses
 * naming it. Publishing supersedes the previous version and never edits it.
 */
@Injectable()
export class TertiaryPolicyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async publish(actor: TertiaryActor, dto: TertiaryPublishPolicyDto) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      dto.organization_id,
    );
    if (!policyBodyValid(dto.policy_kind, dto.body)) {
      throw new DomainException(
        ErrorCode.TERTIARY_POLICY_INVALID,
        `The ${dto.policy_kind} policy values are incomplete`,
        { policy: dto.policy_kind },
      );
    }
    const where = { ...scopeWhere(ctx), policy_kind: dto.policy_kind };
    const { row, replayed } = await createIdempotent({
      find: () =>
        this.prisma.tertiary_policy_versions.findFirst({
          where: {
            ...scopeWhere(ctx),
            intent_id: dto.intent_id,
            published_by: ctx.actorId,
          },
          select: POLICY_SELECT,
        }),
      expected: { policy_kind: dto.policy_kind, body: dto.body },
      create: () =>
        this.prisma.$transaction(async (tx) => {
          await requireTertiaryDuty(tx, ctx, 'tertiary.policy.publish');
          const latest = await tx.tertiary_policy_versions.findFirst({
            where,
            orderBy: { version_no: 'desc' },
            select: { id: true, version_no: true, status: true },
          });
          if (latest?.status === 'published') {
            await tx.tertiary_policy_versions.update({
              where: { id: latest.id, ...scopeWhere(ctx) },
              data: { status: 'superseded' },
            });
          }
          const created = await tx.tertiary_policy_versions.create({
            data: {
              ...scopeWhere(ctx),
              policy_kind: dto.policy_kind,
              version_no: (latest?.version_no ?? 0) + 1,
              status: 'published',
              body: toJsonObject(dto.body),
              published_by: ctx.actorId,
              intent_id: dto.intent_id,
            },
            select: POLICY_SELECT,
          });
          await auditTertiary(
            this.audit,
            ctx,
            tx,
            'tertiary_policy_version',
            created.id,
            {
              policy_kind: dto.policy_kind,
              version_no: created.version_no,
              at: tertiaryClock.now().toISOString(),
            },
          );
          return created;
        }),
    });
    if (replayed)
      await this.prisma.$transaction((tx) =>
        requireTertiaryDuty(tx, ctx, 'tertiary.policy.publish'),
      );
    return { ...row, replayed };
  }

  async list(actor: TertiaryActor, query: TertiaryPolicyListQueryDto) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      query.organization_id,
    );
    return keysetPage(
      (page) =>
        this.prisma.tertiary_policy_versions.findMany({
          where: {
            ...scopeWhere(ctx),
            ...(query.policy_kind ? { policy_kind: query.policy_kind } : {}),
          },
          select: POLICY_SELECT,
          ...page,
          take: page.take,
        }),
      query.limit,
      query.after,
    );
  }
}
