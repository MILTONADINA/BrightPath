import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  MENTORSHIP_MEASURE_KINDS,
  measureCollectable,
  reportMeasure,
  type EventInventory,
  type MentorshipMeasureKind,
} from '../common/graph-alumni-directory-mentorship-policy-helper';
import { AlumniDmScopeService, type AlumniDmScope } from './alumni-dm-scope.service';
import { alumniDmAudit, leafWhere, replayOrCreate } from './alumni-dm-write.helper';
import type {
  AlumniMentorshipInventoryDto,
  AlumniMentorshipMeasureDto,
} from './dto/alumni-mentorship-measures.dto';

/** LB-08-SUPPRESSION: staff-internal learner aggregates suppress below 5. */
const STAFF_INTERNAL_MIN_COHORT = 5;

/**
 * FR-007 / US-45.5. Measures exist only under a current approved inventory
 * (service check + DB trigger); without one nothing is stored and the report
 * says NOT_COLLECTED. A participant withdrawal stops collection (inactive
 * relationship) and projection (withdrawn relationships are excluded).
 */
@Injectable()
export class AlumniMentorshipMeasuresService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopes: AlumniDmScopeService,
  ) {}

  approveInventory(scope: AlumniDmScope, dto: AlumniMentorshipInventoryDto) {
    return replayOrCreate(
      () => this.prisma.mentorship_event_inventories.findFirst({ where: { ...leafWhere(scope), intent_id: dto.intent_id } }),
      () =>
        this.prisma.$transaction(async (tx) => {
          const row = await tx.mentorship_event_inventories.create({
            data: {
              ...leafWhere(scope),
              purpose: dto.purpose,
              measure_kinds: dto.measure_kinds,
              denominator_rule: dto.denominator_rule,
              nonresponse_rule: dto.nonresponse_rule,
              retention_rule: dto.retention_rule,
              approved_by: scope.actorId,
              approved_at: new Date(),
              effective_from: new Date(dto.effective_from),
              effective_to: dto.effective_to ? new Date(dto.effective_to) : null,
              intent_id: dto.intent_id,
            },
          });
          await alumniDmAudit(tx, scope, 'mentorship.inventory.approved', 'mentorship_event_inventory', row.id);
          return row;
        }),
    );
  }

  async killInventory(scope: AlumniDmScope, id: string) {
    return this.prisma.$transaction(async (tx) => {
      const res = await tx.mentorship_event_inventories.updateMany({
        where: { ...leafWhere(scope), id },
        data: { kill_switch: true, version: { increment: 1 } },
      });
      if (res.count !== 1) {
        throw new DomainException(ErrorCode.MENTORSHIP_NOT_FOUND, 'Inventory not found.');
      }
      await alumniDmAudit(tx, scope, 'mentorship.inventory.killed', 'mentorship_event_inventory', id);
      return { id, kill_switch: true };
    });
  }

  async recordMeasure(scope: AlumniDmScope, dto: AlumniMentorshipMeasureDto) {
    const prior = await this.prisma.mentorship_measures.findFirst({
      where: { ...leafWhere(scope), intent_id: dto.intent_id },
    });
    if (prior) return { collected: true, measure: prior };
    const rel = await this.prisma.mentorship_relationships.findFirst({
      where: { ...leafWhere(scope), id: dto.relationship_id },
    });
    const party = !!rel && (rel.mentor_user_id === scope.actorId || rel.mentee_user_id === scope.actorId);
    if (!rel || (!party && !(await this.scopes.holds(scope, 'mentorship.review')))) {
      throw new DomainException(ErrorCode.MENTORSHIP_NOT_FOUND, 'Relationship not found.');
    }
    const at = new Date(dto.occurred_at);
    const current = await this.currentInventory(scope, at);
    if (rel.state !== 'ACTIVE' || !current || !measureCollectable(current.inventory, dto.kind, at)) {
      return { collected: false, status: 'NOT_COLLECTED' as const };
    }
    const measure = await replayOrCreate(
      () => this.prisma.mentorship_measures.findFirst({ where: { ...leafWhere(scope), intent_id: dto.intent_id } }),
      () =>
        this.prisma.$transaction(async (tx) => {
          const row = await tx.mentorship_measures.create({
            data: {
              ...leafWhere(scope),
              inventory_id: current.id,
              relationship_id: rel.id,
              kind: dto.kind,
              observed: dto.observed,
              recorded_by: scope.actorId,
              occurred_at: at,
              intent_id: dto.intent_id,
            },
          });
          await alumniDmAudit(tx, scope, 'mentorship.measure.recorded', 'mentorship_measure', row.id, { kind: dto.kind });
          return row;
        }),
    );
    return { collected: true, measure };
  }

  /** Programme report with exact completeness; NOT_COLLECTED / SUPPRESSED are explicit. */
  async report(scope: AlumniDmScope) {
    const at = new Date();
    const current = await this.currentInventory(scope, at);
    const withdrawn = await this.prisma.mentorship_relationship_exits.findMany({
      where: { ...leafWhere(scope), reason_code: 'PARTICIPANT_WITHDREW' },
      select: { relationship_id: true },
      take: 10_000,
    });
    const excluded = withdrawn.map((w) => w.relationship_id);
    const measures = [];
    for (const kind of MENTORSHIP_MEASURE_KINDS) {
      measures.push(await this.reportKind(scope, kind, current, excluded, at));
    }
    return { inventoryId: current?.id ?? null, generatedAt: at.toISOString(), measures };
  }

  private async reportKind(
    scope: AlumniDmScope,
    kind: MentorshipMeasureKind,
    current: { id: string; inventory: EventInventory } | null,
    excluded: string[],
    at: Date,
  ) {
    if (!current || !measureCollectable(current.inventory, kind, at)) {
      return reportMeasure(kind, null, 0, 0, at);
    }
    const groups = await this.prisma.mentorship_measures.groupBy({
      by: ['observed'],
      where: { ...leafWhere(scope), inventory_id: current.id, kind, relationship_id: { notIn: excluded } },
      _count: { _all: true },
    });
    const denominator = groups.reduce((n, g) => n + g._count._all, 0);
    const observed = groups.find((g) => g.observed)?._count._all ?? 0;
    if (denominator < STAFF_INTERNAL_MIN_COHORT) return { kind, status: 'SUPPRESSED' as const };
    return reportMeasure(kind, current.inventory, observed, denominator, at);
  }

  private async currentInventory(scope: AlumniDmScope, at: Date) {
    const row = await this.prisma.mentorship_event_inventories.findFirst({
      where: {
        ...leafWhere(scope),
        approved_at: { not: null },
        kill_switch: false,
        effective_from: { lte: at },
        OR: [{ effective_to: null }, { effective_to: { gt: at } }],
      },
      orderBy: { effective_from: 'desc' },
    });
    if (!row) return null;
    const inventory: EventInventory = {
      measureKinds: row.measure_kinds.filter((k): k is MentorshipMeasureKind =>
        (MENTORSHIP_MEASURE_KINDS as readonly string[]).includes(k),
      ),
      approvedAt: row.approved_at,
      effectiveFrom: row.effective_from,
      effectiveTo: row.effective_to,
      killSwitch: row.kill_switch,
    };
    return { id: row.id, inventory };
  }
}
