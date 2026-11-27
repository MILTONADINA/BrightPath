import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryRecordAwardDto } from './dto/tertiary-progression.dto';
import {
  auditTertiary,
  createIdempotent,
  stateConflict,
  tertiaryClock,
} from './tertiary-db.helper';
import { requireTransitionPolicies } from './tertiary-policy-store.helper';
import { dateOnly, schoolLocalDate } from './tertiary-progression-rules.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  tertiaryNotFound,
  type TertiaryActor,
  type TertiaryCtx,
} from './tertiary-scope.helper';

const AWARD_SELECT = {
  id: true,
  classification_id: true,
  learner_ref: true,
  award_ref: true,
  audience: true,
  version_no: true,
  awarded_on: true,
  awarded_at: true,
  supersedes_id: true,
} as const;

/**
 * The award transition (FR-012, US-84.9). The award is an immutable completion transition: a correction is a new version
 * that supersedes by link. Recording an award implies no ceremony, attendance,
 * certificate or invitation, and never reads a clearance record.
 */
@Injectable()
export class TertiaryAwardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async record(actor: TertiaryActor, dto: TertiaryRecordAwardDto) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      dto.organization_id,
    );
    const { row, replayed } = await createIdempotent({
      find: () =>
        this.prisma.tertiary_awards.findFirst({
          where: { ...scopeWhere(ctx), intent_id: dto.intent_id },
          select: AWARD_SELECT,
        }),
      expected: {
        classification_id: dto.classification_id,
        audience: dto.audience,
      },
      create: () => this.append(ctx, dto),
    });
    return {
      id: row.id,
      classification_id: row.classification_id,
      learner_ref: row.learner_ref,
      award_ref: row.award_ref,
      version_no: row.version_no,
      awarded_on: row.awarded_on.toISOString().slice(0, 10),
      supersedes_id: row.supersedes_id,
      replayed,
    };
  }

  private async append(ctx: TertiaryCtx, dto: TertiaryRecordAwardDto) {
    await requireTransitionPolicies(
      { prisma: this.prisma, audit: this.audit },
      ctx,
      'award.record',
    );
    const now = tertiaryClock.now();
    const local = schoolLocalDate(
      now,
      await resolveTenantTimezone(this.prisma, ctx.tenantId),
    );
    return this.prisma.$transaction(async (tx) => {
      const classification = await tx.tertiary_award_classifications.findFirst({
        where: { id: dto.classification_id, ...scopeWhere(ctx) },
        select: { id: true, learner_ref: true, award_ref: true },
      });
      if (!classification) throw tertiaryNotFound('Classification');
      const latest = await tx.tertiary_awards.findFirst({
        where: {
          learner_ref: classification.learner_ref,
          award_ref: classification.award_ref,
          ...scopeWhere(ctx),
        },
        orderBy: { version_no: 'desc' },
        select: { id: true, version_no: true },
      });
      if ((latest?.id ?? null) !== (dto.supersedes_id ?? null)) {
        throw stateConflict('A correction must name the latest award');
      }
      const created = await tx.tertiary_awards.create({
        data: {
          ...scopeWhere(ctx),
          classification_id: classification.id,
          learner_ref: classification.learner_ref,
          award_ref: classification.award_ref,
          audience: dto.audience,
          version_no: (latest?.version_no ?? 0) + 1,
          awarded_on: dateOnly(local),
          awarded_at: now,
          supersedes_id: dto.supersedes_id ?? null,
          recorded_by: ctx.actorId,
          intent_id: dto.intent_id,
        },
        select: AWARD_SELECT,
      });
      await auditTertiary(this.audit, ctx, tx, 'tertiary_award', created.id, {
        version_no: created.version_no,
      });
      return created;
    });
  }
}
