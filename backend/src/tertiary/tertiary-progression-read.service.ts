import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  TertiaryDeferralConsequencesQueryDto,
  TertiaryDeferralConsequencesView,
  TertiaryDeferralListQueryDto,
  TertiaryDeferralPageView,
  TertiaryProgressionActionsView,
  TertiaryDeferralActionsView,
  TertiaryProgressionDecisionListQueryDto,
  TertiaryProgressionDecisionPageView,
} from './dto/tertiary-progression-read.dto';
import { keysetPage, tertiaryClock } from './tertiary-db.helper';
import {
  DEFERRAL_READ_SELECT,
  PROGRESSION_READ_SELECT,
  deferralReadView,
  deferralSuccessorIndex,
  filterLineage,
  progressionReadView,
  successorIndex,
} from './tertiary-progression-read.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  tertiaryNotFound,
  type TertiaryActor,
} from './tertiary-scope.helper';

const asObject = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

/**
 * Staff reads of the progression lane (FR-008, FR-009, FR-017, US-84.7,
 * US-84.8). Every query carries tenant_id AND the ADR-006 school leaf
 * organization_id AND the resource predicate (Prisma bypasses RLS). Lists are
 * keyset pages (default 25, at most 100). The deferral list exposes only the
 * minimal ordinary state; the protected reason stays behind
 * GET /tertiary/deferrals/:id/reason and its own grant.
 */
@Injectable()
export class TertiaryProgressionReadService {
  constructor(private readonly prisma: PrismaService) {}

  async listDecisions(
    actor: TertiaryActor,
    query: TertiaryProgressionDecisionListQueryDto,
    actions: TertiaryProgressionActionsView,
  ): Promise<TertiaryProgressionDecisionPageView> {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      query.organization_id,
    );
    const page = await keysetPage(
      (p) =>
        this.prisma.tertiary_progression_decisions.findMany({
          where: {
            ...scopeWhere(ctx),
            ...(query.learner_ref ? { learner_ref: query.learner_ref } : {}),
            ...(query.kind ? { kind: query.kind } : {}),
          },
          select: PROGRESSION_READ_SELECT,
          ...p,
          take: p.take,
        }),
      query.limit,
      query.after,
    );
    const ids = page.data.map((row) => row.id);
    const ruleIds = [...new Set(page.data.map((row) => row.rule_version_id))];
    const [successors, rules] = ids.length
      ? await Promise.all([
          this.prisma.tertiary_progression_decisions.findMany({
            where: { ...scopeWhere(ctx), supersedes_id: { in: ids } },
            select: { id: true, supersedes_id: true },
            take: ids.length,
          }),
          this.prisma.tertiary_policy_versions.findMany({
            where: {
              ...scopeWhere(ctx),
              id: { in: ruleIds },
              policy_kind: 'progression.standing',
            },
            select: { id: true, version_no: true },
            take: ruleIds.length,
          }),
        ])
      : [[], []];
    const ruleVersions = new Map(rules.map((r) => [r.id, r.version_no]));
    const index = successorIndex(successors);
    const now = tertiaryClock.now();
    const items = page.data.map((row) =>
      progressionReadView(row, ruleVersions, index, now),
    );
    return {
      data: filterLineage(items, query.status),
      next_cursor: page.next_cursor,
      actions,
    };
  }

  async listDeferrals(
    actor: TertiaryActor,
    query: TertiaryDeferralListQueryDto,
    actions: TertiaryDeferralActionsView,
  ): Promise<TertiaryDeferralPageView> {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      query.organization_id,
    );
    const page = await keysetPage(
      (p) =>
        this.prisma.tertiary_deferral_decisions.findMany({
          where: {
            ...scopeWhere(ctx),
            ...(query.learner_ref ? { learner_ref: query.learner_ref } : {}),
            ...(query.kind ? { kind: query.kind } : {}),
          },
          select: DEFERRAL_READ_SELECT,
          ...p,
          take: p.take,
        }),
      query.limit,
      query.after,
    );
    const ids = page.data.map((row) => row.id);
    const successors = ids.length
      ? await this.prisma.tertiary_deferral_decisions.findMany({
          where: { ...scopeWhere(ctx), supersedes_id: { in: ids } },
          select: { id: true, kind: true, supersedes_id: true },
          take: ids.length,
        })
      : [];
    const index = deferralSuccessorIndex(successors);
    return {
      data: page.data.map((row) => deferralReadView(row, index)),
      next_cursor: page.next_cursor,
      actions,
    };
  }

  /**
   * Consequences recorded on one deferral or reinstatement: copied from the
   * approved policy at decision time (never caller-supplied, no default
   * duration), plus the revalidation receipt a reinstatement carries. Not the
   * protected reason.
   */
  async consequences(
    actor: TertiaryActor,
    deferralId: string,
    query: TertiaryDeferralConsequencesQueryDto,
  ): Promise<TertiaryDeferralConsequencesView> {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      query.organization_id,
    );
    const row = await this.prisma.tertiary_deferral_decisions.findFirst({
      where: { id: deferralId, ...scopeWhere(ctx) },
      select: { id: true, consequences: true, revalidation: true },
    });
    if (!row) throw tertiaryNotFound('Deferral');
    return {
      deferral_id: row.id,
      consequences: asObject(row.consequences) ?? {},
      revalidation: asObject(row.revalidation),
    };
  }
}
