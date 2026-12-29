import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  actorDormitoryGrants,
  type ActorDormitoryGrants,
  type DormitoryGrantMap,
} from './boarding-placement-list.helper';
import {
  BOARDING_RECONCILIATION_KIND,
  BOARDING_RECONCILIATION_SOURCE,
  type BoardingReconciliationItemDto,
  type BoardingReconciliationItemsQueryDto,
  type BoardingReconciliationKind,
  type BoardingReconciliationObservationDto,
  type BoardingReconciliationSource,
} from './dto/reconciliation-item.dto';
import { BOARDING_RECONCILIATION_RESOLUTIONS } from './dto/resolve-reconciliation.dto';
import {
  callerCursor,
  createdAtCursorArgs,
} from '../common/keyset-pagination.helper';

/**
 * GET /boarding/reconciliation-items (BP-BOARDING-OCCUPANCY-001 and
 * BP-BOARDING-RETURN-001; US-06.3 / FR-003, US-06.8 / FR-008).
 *
 * One list over three append-only sources, each read in place:
 *  - uncertain occupancy observations (boarding_occupancy_observations,
 *    uncertain = true), shown with the certain observation they contradicted;
 *  - refused out-of-order transitions and duplicate returns
 *    (boarding_return_discrepancies, kept open by the transition helpers);
 *  - overdue returns derived from exeat_requests (departed, no sign-in, the
 *    expected return time passed). Overdue is "not arrived" (unknown), never
 *    absent or a conduct label.
 * An item is open until a closing fact exists in
 * boarding_reconciliation_resolutions; escalation keeps it listed. No source
 * row is edited by listing or resolving.
 *
 * Paging is LIVE_KEYSET: the sources are concatenated in a fixed order and
 * each is keyset-paged by Prisma's id cursor inside Postgres, so the
 * timestamptz(6) boundary is resolved exactly (no millisecond truncation).
 * The cursor names the source and the first unseen row (or, when the scan
 * budget ends a page early, the last scanned row, exclusive). A cursor row the
 * caller's source no longer holds is a 400: no rows would end that source.
 */

type Db = Prisma.TransactionClient;

export const RECONCILIATION_DEFAULT_LIMIT = 25;
export const RECONCILIATION_MAX_LIMIT = 100;
/** Rows fetched per source round trip. */
const SCAN_BATCH = 100;
/** Rows inspected for one page; a page may end early with a cursor. */
const SCAN_BUDGET = 1000;
/** Placed learners read for the caller's dormitories (bounded by bed capacity). */
const MAX_PLACED_LEARNERS = 10000;
/** Resolution facts read per batch of items. */
const MAX_RESOLUTION_ROWS = 5000;

const SOURCE_ORDER = [
  BOARDING_RECONCILIATION_SOURCE.OCCUPANCY_OBSERVATION,
  BOARDING_RECONCILIATION_SOURCE.RETURN_DISCREPANCY,
  BOARDING_RECONCILIATION_SOURCE.OVERDUE_RETURN,
] as const;

const SOURCE_TAG: Record<BoardingReconciliationSource, string> = {
  OCCUPANCY_OBSERVATION: 'O',
  RETURN_DISCREPANCY: 'D',
  OVERDUE_RETURN: 'X',
};

const DISCREPANCY_KIND: Record<string, BoardingReconciliationKind> = {
  DUPLICATE_RETURN: BOARDING_RECONCILIATION_KIND.RETURN_DISCREPANCY,
  RETURN_WITHOUT_DEPARTURE:
    BOARDING_RECONCILIATION_KIND.TRANSITION_OUT_OF_ORDER,
  RETURN_BEFORE_DEPARTURE: BOARDING_RECONCILIATION_KIND.TRANSITION_OUT_OF_ORDER,
  DEPARTURE_AFTER_RETURN: BOARDING_RECONCILIATION_KIND.TRANSITION_OUT_OF_ORDER,
};

const INVALID_CURSOR = 'Invalid pagination cursor';

export interface ReconciliationPosition {
  source: BoardingReconciliationSource;
  id: string;
  /** true: start after this row; false: start at this row. */
  exclusive: boolean;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function encodeReconciliationCursor(pos: ReconciliationPosition) {
  return Buffer.from(
    JSON.stringify({
      v: 1,
      s: SOURCE_TAG[pos.source],
      id: pos.id,
      x: pos.exclusive ? 1 : 0,
    }),
  ).toString('base64url');
}

/** Strict decode; anything malformed is 400 (spec: 400 bad cursor). */
export function decodeReconciliationCursor(
  after?: string,
): ReconciliationPosition | null {
  if (after === undefined || after === '') return null;
  if (after.length > 512) throw new BadRequestException(INVALID_CURSOR);
  let decoded: unknown;
  try {
    decoded = JSON.parse(Buffer.from(after, 'base64url').toString('utf8'));
  } catch {
    throw new BadRequestException(INVALID_CURSOR);
  }
  const parsed: { v?: unknown; s?: unknown; id?: unknown; x?: unknown } | null =
    typeof decoded === 'object' ? decoded : null;
  const source = SOURCE_ORDER.find((s) => SOURCE_TAG[s] === parsed?.s);
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    parsed.v !== 1 ||
    !source ||
    typeof parsed.id !== 'string' ||
    !UUID_RE.test(parsed.id) ||
    (parsed.x !== 0 && parsed.x !== 1) ||
    Object.keys(parsed).length !== 4
  ) {
    throw new BadRequestException(INVALID_CURSOR);
  }
  return { source, id: parsed.id, exclusive: parsed.x === 1 };
}

export function reconciliationLimit(limit?: number): number {
  const value = limit ?? RECONCILIATION_DEFAULT_LIMIT;
  if (
    !Number.isInteger(value) ||
    value < 1 ||
    value > RECONCILIATION_MAX_LIMIT
  ) {
    throw new BadRequestException('limit must be an integer from 1 to 100');
  }
  return value;
}

/** Scope a list or lookup runs in: exact tenant, leaf schools, placed learners. */
export interface ReconciliationContext {
  tenantId: string;
  organizationIds: string[];
  /** learner -> dormitory of the learner's occupied placement. */
  learnerDormitory: Map<string, string>;
  now: Date;
}

export interface ResolutionState {
  version: number;
  closed: boolean;
  latest: {
    resolution: string;
    version: number;
    resolved_by: string;
    resolved_at: Date;
    reason: string;
  } | null;
}

const EMPTY_STATE: ResolutionState = {
  version: 0,
  closed: false,
  latest: null,
};

export interface ReconciliationDraft {
  id: string;
  source: BoardingReconciliationSource;
  organization_id: string;
  kind: BoardingReconciliationKind;
  detail_kind: string | null;
  learner_id: string;
  dormitory_id: string;
  leave_id: string | null;
  opened_at: Date;
  expected_return_at: Date | null;
  /** Whether the source fact itself still needs reconciliation. */
  sourceOpen: boolean;
  observations: BoardingReconciliationObservationDto[];
  counterpartOf?: { observationId: string; createdAt: Date };
  state?: ResolutionState;
}

function recorded(
  kind: string,
  observationId: string | null,
  at: Date | null,
  by: string | null,
  extra: { physical_state?: string | null; location?: string | null } = {},
): BoardingReconciliationObservationDto {
  return {
    kind,
    status: at ? 'RECORDED' : 'NOT_RECORDED',
    observation_id: at ? observationId : null,
    observed_at: at,
    observed_by: at ? by : null,
    physical_state: at ? (extra.physical_state ?? null) : null,
    location: at ? (extra.location ?? null) : null,
  };
}

function notRecorded(kind: string): BoardingReconciliationObservationDto {
  return recorded(kind, null, null, null);
}

/** Prisma cursor args; one non-union shape, so findMany infers one type. */
type Cursor = { cursor?: { id: string }; skip?: number };

/** The position a caller's page cursor names, resolved in the source's scope. */
function callerPosition(position: ReconciliationPosition): Cursor {
  return createdAtCursorArgs(
    callerCursor(
      position.id,
      position.exclusive ? undefined : true,
      // A recorded return takes a leave off the overdue source.
      ['sign_in_time'],
      'refuse',
    ),
  );
}

const OBSERVATION_SELECT = {
  id: true,
  organization_id: true,
  student_id: true,
  location: true,
  physical_state: true,
  observed_at: true,
  observed_by: true,
  created_at: true,
} as const;

type ObservationRow = Prisma.boarding_occupancy_observationsGetPayload<{
  select: typeof OBSERVATION_SELECT;
}>;

function observationDrafts(
  ctx: ReconciliationContext,
  rows: ObservationRow[],
): (ReconciliationDraft | null)[] {
  return rows.map((row) => {
    const dormitory = ctx.learnerDormitory.get(row.student_id);
    if (!dormitory) return null;
    return {
      id: row.id,
      source: BOARDING_RECONCILIATION_SOURCE.OCCUPANCY_OBSERVATION,
      organization_id: row.organization_id,
      kind: BOARDING_RECONCILIATION_KIND.UNCERTAIN_OCCUPANCY,
      detail_kind: null,
      learner_id: row.student_id,
      dormitory_id: dormitory,
      leave_id: null,
      opened_at: row.created_at,
      expected_return_at: null,
      sourceOpen: true,
      observations: [
        recorded(
          'OCCUPANCY_OBSERVATION',
          row.id,
          row.observed_at,
          row.observed_by,
          {
            physical_state: row.physical_state,
            location: row.location,
          },
        ),
      ],
      counterpartOf: { observationId: row.id, createdAt: row.created_at },
    };
  });
}

const DISCREPANCY_SELECT = {
  id: true,
  organization_id: true,
  exeat_id: true,
  kind: true,
  observed_at: true,
  recorded_by: true,
  status: true,
  created_at: true,
} as const;

type DiscrepancyRow = Prisma.boarding_return_discrepanciesGetPayload<{
  select: typeof DISCREPANCY_SELECT;
}>;

const LEAVE_SELECT = {
  id: true,
  student_id: true,
  status: true,
  leave_end: true,
  sign_out_time: true,
  sign_out_by: true,
  sign_in_time: true,
  sign_in_by: true,
  students: { select: { organization_id: true } },
} as const;

type LeaveRow = Prisma.exeat_requestsGetPayload<{
  select: typeof LEAVE_SELECT;
}>;

type DepartureSide = { id: string; departed_at: Date; recorded_by: string };

async function leavesAndDepartures(
  db: Db,
  ctx: ReconciliationContext,
  leaveIds: string[],
) {
  if (leaveIds.length === 0) {
    return {
      leaves: new Map<string, LeaveRow>(),
      departures: new Map<string, DepartureSide>(),
    };
  }
  const [leaves, departures] = await Promise.all([
    db.exeat_requests.findMany({
      where: {
        tenant_id: ctx.tenantId,
        id: { in: leaveIds },
        students: {
          tenant_id: ctx.tenantId,
          organization_id: { in: ctx.organizationIds },
        },
      },
      select: LEAVE_SELECT,
      take: leaveIds.length,
    }),
    db.boarding_departures.findMany({
      where: {
        tenant_id: ctx.tenantId,
        organization_id: { in: ctx.organizationIds },
        exeat_id: { in: leaveIds },
      },
      select: {
        id: true,
        exeat_id: true,
        departed_at: true,
        recorded_by: true,
      },
      // exeat_id is unique on boarding_departures: one row per leave.
      take: leaveIds.length,
    }),
  ]);
  return {
    leaves: new Map(leaves.map((l) => [l.id, l])),
    departures: new Map(departures.map((d) => [d.exeat_id, d])),
  };
}

function departureSide(leave: LeaveRow, departure?: DepartureSide) {
  if (departure) {
    return recorded(
      'DEPARTURE',
      departure.id,
      departure.departed_at,
      departure.recorded_by,
    );
  }
  return recorded('DEPARTURE', null, leave.sign_out_time, leave.sign_out_by);
}

function returnSide(leave: LeaveRow) {
  return recorded('RETURN', null, leave.sign_in_time, leave.sign_in_by);
}

async function discrepancyDrafts(
  db: Db,
  ctx: ReconciliationContext,
  rows: DiscrepancyRow[],
): Promise<(ReconciliationDraft | null)[]> {
  const { leaves, departures } = await leavesAndDepartures(db, ctx, [
    ...new Set(rows.map((r) => r.exeat_id)),
  ]);
  return rows.map((row) => {
    const leave = leaves.get(row.exeat_id);
    const kind = DISCREPANCY_KIND[row.kind];
    if (!leave || !kind) return null;
    const dormitory = ctx.learnerDormitory.get(leave.student_id);
    if (!dormitory) return null;
    const attemptKind =
      row.kind === 'DEPARTURE_AFTER_RETURN'
        ? 'DEPARTURE_ATTEMPT'
        : 'RETURN_ATTEMPT';
    const other =
      row.kind === 'DUPLICATE_RETURN' || row.kind === 'DEPARTURE_AFTER_RETURN'
        ? returnSide(leave)
        : departureSide(leave, departures.get(leave.id));
    return {
      id: row.id,
      source: BOARDING_RECONCILIATION_SOURCE.RETURN_DISCREPANCY,
      organization_id: row.organization_id,
      kind,
      detail_kind: row.kind,
      learner_id: leave.student_id,
      dormitory_id: dormitory,
      leave_id: leave.id,
      opened_at: row.created_at,
      expected_return_at: null,
      sourceOpen: row.status === 'open',
      observations: [
        recorded(attemptKind, row.id, row.observed_at, row.recorded_by),
        other,
      ],
    };
  });
}

function isOverdue(leave: LeaveRow, now: Date) {
  return (
    leave.status === 'departed' &&
    leave.sign_in_time === null &&
    leave.leave_end < now
  );
}

async function overdueDrafts(
  db: Db,
  ctx: ReconciliationContext,
  rows: LeaveRow[],
): Promise<(ReconciliationDraft | null)[]> {
  const { departures } = await leavesAndDepartures(
    db,
    ctx,
    rows.map((r) => r.id),
  );
  return rows.map((leave) => {
    const dormitory = ctx.learnerDormitory.get(leave.student_id);
    if (!dormitory) return null;
    return {
      id: leave.id,
      source: BOARDING_RECONCILIATION_SOURCE.OVERDUE_RETURN,
      organization_id: leave.students.organization_id,
      kind: BOARDING_RECONCILIATION_KIND.RETURN_OVERDUE,
      detail_kind: 'OVERDUE_NOT_ARRIVED',
      learner_id: leave.student_id,
      dormitory_id: dormitory,
      leave_id: leave.id,
      opened_at: leave.leave_end,
      // An expectation, never an observed arrival (FR-008).
      expected_return_at: leave.leave_end,
      sourceOpen: isOverdue(leave, ctx.now),
      observations: [
        departureSide(leave, departures.get(leave.id)),
        notRecorded('RETURN'),
      ],
    };
  });
}

/** One keyset batch of one source, already turned into drafts. */
async function fetchSourceBatch(
  db: Db,
  ctx: ReconciliationContext,
  source: BoardingReconciliationSource,
  cursor: Cursor,
): Promise<{ ids: string[]; drafts: (ReconciliationDraft | null)[] }> {
  const learners = [...ctx.learnerDormitory.keys()];
  const orgs = { in: ctx.organizationIds };
  if (source === BOARDING_RECONCILIATION_SOURCE.OCCUPANCY_OBSERVATION) {
    const rows = await db.boarding_occupancy_observations.findMany({
      where: {
        tenant_id: ctx.tenantId,
        organization_id: orgs,
        uncertain: true,
        student_id: { in: learners },
      },
      select: OBSERVATION_SELECT,
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      ...cursor,
      take: SCAN_BATCH,
    });
    return { ids: rows.map((r) => r.id), drafts: observationDrafts(ctx, rows) };
  }
  if (source === BOARDING_RECONCILIATION_SOURCE.RETURN_DISCREPANCY) {
    const rows = await db.boarding_return_discrepancies.findMany({
      // Open rows only: resolved history is never re-scanned. A cursor row
      // resolved since the last page still anchors the keyset in Postgres.
      where: { tenant_id: ctx.tenantId, organization_id: orgs, status: 'open' },
      select: DISCREPANCY_SELECT,
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      ...cursor,
      take: SCAN_BATCH,
    });
    return {
      ids: rows.map((r) => r.id),
      drafts: await discrepancyDrafts(db, ctx, rows),
    };
  }
  const rows = await db.exeat_requests.findMany({
    where: {
      tenant_id: ctx.tenantId,
      status: 'departed',
      sign_in_time: null,
      leave_end: { lt: ctx.now },
      student_id: { in: learners },
      students: { tenant_id: ctx.tenantId, organization_id: orgs },
    },
    select: LEAVE_SELECT,
    orderBy: [{ leave_end: 'asc' }, { id: 'asc' }],
    ...cursor,
    take: SCAN_BATCH,
  });
  return {
    ids: rows.map((r) => r.id),
    drafts: await overdueDrafts(db, ctx, rows),
  };
}

/** Resolution facts per item: current version, closed flag and latest fact. */
export async function resolutionStates(
  db: Db,
  tenantId: string,
  organizationIds: string[],
  source: BoardingReconciliationSource,
  itemIds: string[],
): Promise<Map<string, ResolutionState>> {
  const states = new Map<string, ResolutionState>();
  if (itemIds.length === 0) return states;
  const facts = await db.boarding_reconciliation_resolutions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: { in: organizationIds },
      item_source: source,
      item_id: { in: itemIds },
    },
    select: {
      item_id: true,
      version: true,
      resolution: true,
      closes_item: true,
      resolved_by: true,
      resolved_at: true,
      reason: true,
    },
    orderBy: [{ item_id: 'asc' }, { version: 'asc' }],
    take: MAX_RESOLUTION_ROWS,
  });
  for (const fact of facts) {
    const prior = states.get(fact.item_id) ?? EMPTY_STATE;
    states.set(fact.item_id, {
      version: Math.max(prior.version, fact.version),
      closed: prior.closed || fact.closes_item,
      latest:
        !prior.latest || fact.version > prior.latest.version
          ? {
              resolution: fact.resolution,
              version: fact.version,
              resolved_by: fact.resolved_by,
              resolved_at: fact.resolved_at,
              reason: fact.reason,
            }
          : prior.latest,
    });
  }
  return states;
}

/** The certain observation an uncertain one contradicted (stable: append-only). */
async function attachCounterpart(
  db: Db,
  tenantId: string,
  draft: ReconciliationDraft,
) {
  if (!draft.counterpartOf) return;
  const other = await db.boarding_occupancy_observations.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: draft.organization_id,
      student_id: draft.learner_id,
      uncertain: false,
      created_at: { lte: draft.counterpartOf.createdAt },
      id: { not: draft.counterpartOf.observationId },
    },
    select: OBSERVATION_SELECT,
    orderBy: [{ observed_at: 'desc' }, { created_at: 'desc' }],
  });
  draft.observations.push(
    other
      ? recorded(
          'OCCUPANCY_OBSERVATION',
          other.id,
          other.observed_at,
          other.observed_by,
          {
            physical_state: other.physical_state,
            location: other.location,
          },
        )
      : notRecorded('OCCUPANCY_OBSERVATION'),
  );
  draft.counterpartOf = undefined;
}

export function toReconciliationItemDto(
  draft: ReconciliationDraft,
  showReason: boolean,
): BoardingReconciliationItemDto {
  const state = draft.state ?? EMPTY_STATE;
  const latest = state.latest;
  return {
    id: draft.id,
    kind: draft.kind,
    detail_kind: draft.detail_kind,
    status: latest ? 'ESCALATED' : 'OPEN',
    version: state.version,
    learner_id: draft.learner_id,
    dormitory_id: draft.dormitory_id,
    leave_id: draft.leave_id,
    opened_at: draft.opened_at,
    expected_return_at: draft.expected_return_at,
    observations: draft.observations,
    resolution_options: [...BOARDING_RECONCILIATION_RESOLUTIONS],
    latest_resolution: latest
      ? {
          resolution: latest.resolution,
          version: latest.version,
          resolved_by: latest.resolved_by,
          resolved_at: latest.resolved_at,
          // Free text may carry welfare detail: WELFARE_READ only.
          reason: showReason ? latest.reason : null,
        }
      : null,
  };
}

/** Learners with an occupied placement in the given dormitories. */
async function placedLearners(
  db: Db,
  tenantId: string,
  dormitories: DormitoryGrantMap,
): Promise<Map<string, string>> {
  const organizationIds = [...new Set(dormitories.values())];
  const rows = await db.bed_allocations.findMany({
    where: {
      tenant_id: tenantId,
      status: 'occupied',
      dormitory_id: { in: [...dormitories.keys()] },
      dormitories: {
        tenant_id: tenantId,
        organization_id: { in: organizationIds },
      },
      students: {
        tenant_id: tenantId,
        organization_id: { in: organizationIds },
        deleted_at: null,
      },
    },
    select: { student_id: true, dormitory_id: true },
    orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
    take: MAX_PLACED_LEARNERS,
  });
  const map = new Map<string, string>();
  for (const row of rows) {
    if (!map.has(row.student_id)) map.set(row.student_id, row.dormitory_id);
  }
  return map;
}

/** Dormitories whose items the actor may see: occupancy or welfare-read grant. */
export function visibleReconciliationDormitories(
  grants: ActorDormitoryGrants,
): DormitoryGrantMap {
  return new Map([...grants.occupancy, ...grants.welfareRead]);
}

export async function listReconciliationItems(
  db: Db,
  tenantId: string,
  actorId: string,
  query: BoardingReconciliationItemsQueryDto,
  scope: ActorOrganizationScope,
) {
  const limit = reconciliationLimit(query.limit);
  const position = decodeReconciliationCursor(query.after);
  const grants = await actorDormitoryGrants(db, tenantId, actorId, scope);
  const visible = visibleReconciliationDormitories(grants);
  if (query.dormitory_id && !visible.has(query.dormitory_id)) {
    throw new NotFoundException('Dormitory not found');
  }
  const dormitories: DormitoryGrantMap = query.dormitory_id
    ? new Map([[query.dormitory_id, visible.get(query.dormitory_id) as string]])
    : visible;
  const empty = { success: true, data: [] as BoardingReconciliationItemDto[] };
  if (dormitories.size === 0) {
    return { ...empty, meta: { limit, hasMore: false, nextCursor: null } };
  }
  const ctx: ReconciliationContext = {
    tenantId,
    organizationIds: [...new Set(dormitories.values())],
    learnerDormitory: await placedLearners(db, tenantId, dormitories),
    now: new Date(),
  };
  if (ctx.learnerDormitory.size === 0) {
    return { ...empty, meta: { limit, hasMore: false, nextCursor: null } };
  }

  const out: ReconciliationDraft[] = [];
  let next: ReconciliationPosition | null = null;
  let lastScanned: ReconciliationPosition | null = null;
  let scanned = 0;
  const start = position ? SOURCE_ORDER.indexOf(position.source) : 0;
  scan: for (let i = start; i < SOURCE_ORDER.length; i += 1) {
    const source = SOURCE_ORDER[i];
    let cursor: Cursor =
      position && i === start ? callerPosition(position) : {};
    for (;;) {
      if (scanned >= SCAN_BUDGET) {
        // Budget spent: continue after the last row inspected.
        next = lastScanned;
        break scan;
      }
      const { ids, drafts } = await fetchSourceBatch(db, ctx, source, cursor);
      scanned += ids.length;
      const candidates = drafts.filter(
        (d): d is ReconciliationDraft => d !== null && d.sourceOpen,
      );
      const states = await resolutionStates(
        db,
        tenantId,
        ctx.organizationIds,
        source,
        candidates.map((d) => d.id),
      );
      for (let k = 0; k < ids.length; k += 1) {
        const draft = drafts[k];
        if (!draft || !draft.sourceOpen) continue;
        const state = states.get(draft.id) ?? EMPTY_STATE;
        if (state.closed) continue;
        if (out.length === limit) {
          next = { source, id: ids[k], exclusive: false };
          break scan;
        }
        assertMaterializationWithinLimit(
          out.length,
          1,
          'boarding reconciliation page',
        );
        draft.state = state;
        out.push(draft);
      }
      if (ids.length > 0) {
        lastScanned = { source, id: ids[ids.length - 1], exclusive: true };
      }
      if (ids.length < SCAN_BATCH) break;
      cursor = { cursor: { id: ids[ids.length - 1] }, skip: 1 };
    }
  }
  await Promise.all(out.map((d) => attachCounterpart(db, tenantId, d)));
  return {
    success: true,
    data: out.map((d) =>
      toReconciliationItemDto(d, grants.welfareRead.has(d.dormitory_id)),
    ),
    meta: {
      limit,
      hasMore: next !== null,
      nextCursor: next ? encodeReconciliationCursor(next) : null,
    },
  };
}

/** The learner's occupied-placement dormitory, inside the actor's school scope. */
async function learnerDormitory(
  db: Db,
  tenantId: string,
  organizationId: string,
  learnerId: string,
): Promise<string | null> {
  const row = await db.bed_allocations.findFirst({
    where: {
      tenant_id: tenantId,
      student_id: learnerId,
      status: 'occupied',
      dormitories: { tenant_id: tenantId, organization_id: organizationId },
      students: { tenant_id: tenantId, organization_id: organizationId },
    },
    select: { dormitory_id: true },
    orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
  });
  return row?.dormitory_id ?? null;
}

function inScope(scope: ActorOrganizationScope, organizationId: string) {
  return scope.tenantWide || scope.organizationIds.includes(organizationId);
}

/**
 * One item by id for the resolve route, whatever its open state. Returns null
 * for an unknown id, another tenant or school, a learner without a placement,
 * or a dormitory the actor holds no occupancy or welfare-read grant for: the
 * caller answers all of them with the same 404 (INV-AUTHZ-025).
 */
export async function findReconciliationItem(
  db: Db,
  tenantId: string,
  scope: ActorOrganizationScope,
  grants: ActorDormitoryGrants,
  itemId: string,
): Promise<ReconciliationDraft | null> {
  const visible = visibleReconciliationDormitories(grants);
  const orgIds = [...new Set(visible.values())];
  if (orgIds.length === 0) return null;
  const orgs = { in: orgIds };
  const context = async (organizationId: string, learnerId: string) => {
    if (!inScope(scope, organizationId)) return null;
    const dormitory = await learnerDormitory(
      db,
      tenantId,
      organizationId,
      learnerId,
    );
    if (!dormitory || visible.get(dormitory) !== organizationId) return null;
    const ctx: ReconciliationContext = {
      tenantId,
      organizationIds: [organizationId],
      learnerDormitory: new Map([[learnerId, dormitory]]),
      now: new Date(),
    };
    return ctx;
  };

  const observation = await db.boarding_occupancy_observations.findFirst({
    where: {
      id: itemId,
      tenant_id: tenantId,
      organization_id: orgs,
      uncertain: true,
    },
    select: OBSERVATION_SELECT,
  });
  if (observation) {
    const ctx = await context(
      observation.organization_id,
      observation.student_id,
    );
    const draft = ctx ? observationDrafts(ctx, [observation])[0] : null;
    if (draft) await attachCounterpart(db, tenantId, draft);
    return draft;
  }
  const discrepancy = await db.boarding_return_discrepancies.findFirst({
    where: { id: itemId, tenant_id: tenantId, organization_id: orgs },
    select: DISCREPANCY_SELECT,
  });
  if (discrepancy) {
    const leave = await db.exeat_requests.findFirst({
      where: {
        id: discrepancy.exeat_id,
        tenant_id: tenantId,
        students: {
          tenant_id: tenantId,
          organization_id: discrepancy.organization_id,
        },
      },
      select: { student_id: true },
    });
    const ctx = leave
      ? await context(discrepancy.organization_id, leave.student_id)
      : null;
    return ctx ? (await discrepancyDrafts(db, ctx, [discrepancy]))[0] : null;
  }
  const leave = await db.exeat_requests.findFirst({
    where: {
      id: itemId,
      tenant_id: tenantId,
      students: { tenant_id: tenantId, organization_id: orgs },
    },
    select: LEAVE_SELECT,
  });
  if (!leave) return null;
  const ctx = await context(leave.students.organization_id, leave.student_id);
  if (!ctx) return null;
  const draft = (await overdueDrafts(db, ctx, [leave]))[0];
  if (!draft) return null;
  if (draft.sourceOpen) return draft;
  // A leave that is no longer overdue is still an item when it was resolved
  // before (so an intent replay finds it); otherwise it was never an item.
  const states = await resolutionStates(
    db,
    tenantId,
    ctx.organizationIds,
    BOARDING_RECONCILIATION_SOURCE.OVERDUE_RETURN,
    [leave.id],
  );
  return states.has(leave.id) ? draft : null;
}

/** Every actor who recorded a side of the item (O-06-2 separation of duties). */
export function itemRecorders(draft: ReconciliationDraft): string[] {
  return draft.observations
    .map((o) => o.observed_by)
    .filter((id): id is string => typeof id === 'string');
}
