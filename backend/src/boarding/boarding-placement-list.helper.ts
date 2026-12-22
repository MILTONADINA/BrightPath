import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  BOARDING_DORMITORY_CAPABILITY,
  BOARDING_WELFARE_CAPABILITY,
} from '../common/capabilities/boarding.capabilities';
import { boardingRecordOrganizationWhere } from './boarding-organization-scope.helper';
import {
  boardingPage,
  boardingPageArgs,
} from './boarding-list-pagination.helper';
import { PHYSICAL_STATE } from './boarding-physical-state.helper';
import { liveBoardingAssignmentWhere } from './assignment-lifecycle.helper';
import {
  BOARDING_PLACEMENT_LIST_STATUS,
  type BoardingPlacementListItemDto,
  type BoardingPlacementListQueryDto,
  type BoardingPlacementListStatus,
} from './dto/placement-list.dto';

/**
 * Dormitory capabilities held through boarding_placement_assignments. A role
 * label never grants any of them (INV-AUTHZ-001, CTO 2026-11-10).
 * BOARDING_OCCUPANCY is the occupancy capability that O-06-2 names as the
 * only authority to resolve a reconciliation item; the database CHECK that
 * admits it is defined in backend/src/common/capabilities/boarding.capabilities.ts.
 */
export { BOARDING_DORMITORY_CAPABILITY };

/** Upper bound on grant rows read for one actor (one row per dormitory and capability). */
const MAX_ACTOR_GRANTS = 500;

/** dormitory_id -> leaf organization_id, for one capability. */
export type DormitoryGrantMap = Map<string, string>;

export interface ActorDormitoryGrants {
  place: DormitoryGrantMap;
  occupancy: DormitoryGrantMap;
  welfareRead: DormitoryGrantMap;
}

type GrantReader = Pick<
  Prisma.TransactionClient,
  | 'boarding_placement_assignments'
  | 'boarding_welfare_assignments'
  | 'dormitories'
>;

function emptyGrants(): ActorDormitoryGrants {
  return { place: new Map(), occupancy: new Map(), welfareRead: new Map() };
}

/**
 * The actor's unrevoked dormitory grants inside the actor's school scope
 * (deny by default: no grant row, no dormitory). A grant counts only when its
 * dormitory exists in the same tenant and the same leaf school as the grant.
 */
export async function actorDormitoryGrants(
  db: GrantReader,
  tenantId: string,
  actorId: string,
  scope: ActorOrganizationScope,
): Promise<ActorDormitoryGrants> {
  const grants = emptyGrants();
  if (!scope.tenantWide && scope.organizationIds.length === 0) return grants;
  const orgWhere = boardingRecordOrganizationWhere(scope);
  const select = {
    dormitory_id: true,
    organization_id: true,
    capability: true,
  } as const;
  const [placementRows, welfareRows] = await Promise.all([
    db.boarding_placement_assignments.findMany({
      where: {
        tenant_id: tenantId,
        staff_user_id: actorId,
        capability: {
          in: [
            BOARDING_DORMITORY_CAPABILITY.PLACE,
            BOARDING_DORMITORY_CAPABILITY.OCCUPANCY,
          ],
        },
        ...liveBoardingAssignmentWhere(),
        ...orgWhere,
      },
      select,
      orderBy: [{ granted_at: 'asc' }, { id: 'asc' }],
      take: MAX_ACTOR_GRANTS,
    }),
    db.boarding_welfare_assignments.findMany({
      where: {
        tenant_id: tenantId,
        staff_user_id: actorId,
        capability: BOARDING_WELFARE_CAPABILITY.READ,
        ...liveBoardingAssignmentWhere(),
        ...orgWhere,
      },
      select,
      orderBy: [{ granted_at: 'asc' }, { id: 'asc' }],
      take: MAX_ACTOR_GRANTS,
    }),
  ]);
  const rows = [...placementRows, ...welfareRows];
  if (rows.length === 0) return grants;
  const dormitoryIds = [...new Set(rows.map((row) => row.dormitory_id))];
  const dormitories = await db.dormitories.findMany({
    where: {
      tenant_id: tenantId,
      id: { in: dormitoryIds },
      organization_id: {
        in: [...new Set(rows.map((row) => row.organization_id))],
      },
    },
    select: { id: true, organization_id: true },
    take: dormitoryIds.length, // id is unique: one row per requested id
  });
  const dormitoryOrg = new Map(
    dormitories.map((d) => [d.id, d.organization_id]),
  );
  const target = (capability: string): DormitoryGrantMap | null => {
    if (capability === BOARDING_DORMITORY_CAPABILITY.PLACE) return grants.place;
    if (capability === BOARDING_DORMITORY_CAPABILITY.OCCUPANCY) {
      return grants.occupancy;
    }
    if (capability === BOARDING_WELFARE_CAPABILITY.READ)
      return grants.welfareRead;
    return null;
  };
  for (const row of rows) {
    if (dormitoryOrg.get(row.dormitory_id) !== row.organization_id) continue;
    target(row.capability)?.set(row.dormitory_id, row.organization_id);
  }
  return grants;
}

/** Stored bed_allocations.status -> listed placement status (closed mapping). */
export function placementListStatus(
  stored: string | null,
): BoardingPlacementListStatus {
  if (stored === 'occupied') return BOARDING_PLACEMENT_LIST_STATUS.ACTIVE;
  if (stored === 'pending') return BOARDING_PLACEMENT_LIST_STATUS.RESERVED;
  if (stored === 'vacated') return BOARDING_PLACEMENT_LIST_STATUS.ENDED;
  return BOARDING_PLACEMENT_LIST_STATUS.UNKNOWN;
}

const STORED_STATUS: Record<'RESERVED' | 'ACTIVE' | 'ENDED', string> = {
  RESERVED: 'pending',
  ACTIVE: 'occupied',
  ENDED: 'vacated',
};

function isoDate(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

/** Minimized columns only: no reason, review note, notes or other free text. */
const PLACEMENT_LIST_SELECT = {
  id: true,
  student_id: true,
  dormitory_id: true,
  dormitory_room_id: true,
  bed_number: true,
  academic_year_id: true,
  status: true,
  allocation_date: true,
  deallocation_date: true,
  placement_policy_version: true,
  allocated_by: true,
  created_at: true,
} as const;

/**
 * GET /boarding/placements (BP-BOARDING-PLACE-001, US-06.2 / FR-002): the
 * placement history of the dormitories the actor holds BOARDING_PLACE or
 * BOARDING_OCCUPANCY for, ended rows included. LIVE_KEYSET on
 * (created_at desc, id desc), default 25, at most 100; a bad cursor is 400.
 * Every query names the tenant and the leaf schools of the actor's grants.
 */
export async function listBoardingPlacements(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  query: BoardingPlacementListQueryDto,
  scope: ActorOrganizationScope,
) {
  const { limit, cursor, skip } = boardingPageArgs(query, 25);
  const grants = await actorDormitoryGrants(prisma, tenantId, actorId, scope);
  const visible: DormitoryGrantMap = new Map([
    ...grants.place,
    ...grants.occupancy,
  ]);
  if (query.dormitory_id && !visible.has(query.dormitory_id)) {
    throw new NotFoundException('Dormitory not found');
  }
  const dormitoryIds = query.dormitory_id
    ? [query.dormitory_id]
    : [...visible.keys()];
  if (dormitoryIds.length === 0) {
    const data: BoardingPlacementListItemDto[] = [];
    return {
      success: true,
      data,
      meta: { total: 0, limit, hasMore: false, nextCursor: null },
    };
  }
  const organizationIds = [
    ...new Set(dormitoryIds.map((id) => visible.get(id) as string)),
  ];
  // Placement history is kept for withdrawn learners too (FR-002), so the
  // learner predicate is the school, not deleted_at.
  const where: Prisma.bed_allocationsWhereInput = {
    tenant_id: tenantId,
    dormitory_id: { in: dormitoryIds },
    dormitories: {
      tenant_id: tenantId,
      organization_id: { in: organizationIds },
    },
    students: { tenant_id: tenantId, organization_id: { in: organizationIds } },
    ...(query.learner_id ? { student_id: query.learner_id } : {}),
    ...(query.status ? { status: STORED_STATUS[query.status] } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.bed_allocations.findMany({
      where,
      select: PLACEMENT_LIST_SELECT,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      ...(cursor ? { cursor: { id: cursor.id }, skip } : {}),
      take: limit + 1,
    }),
    prisma.bed_allocations.count({ where }),
  ]);
  const page = boardingPage(rows, limit, total);
  return {
    ...page,
    data: page.data.map((row): BoardingPlacementListItemDto => ({
      id: row.id,
      learner_id: row.student_id,
      dormitory_id: row.dormitory_id,
      room_id: row.dormitory_room_id,
      bed_number: row.bed_number,
      academic_year_id: row.academic_year_id,
      status: placementListStatus(row.status),
      start_date: isoDate(row.allocation_date) as string,
      end_date: isoDate(row.deallocation_date),
      placement_policy_version: row.placement_policy_version,
      placed_by: row.allocated_by,
      created_at: row.created_at,
      physical_state: PHYSICAL_STATE.NOT_RECORDED,
    })),
  };
}
