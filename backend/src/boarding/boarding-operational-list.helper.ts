import { Prisma } from '@prisma/client';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { PrismaService } from '../prisma/prisma.service';
import { physicalStateOf } from './boarding-physical-state.helper';
import { projectOccupancy } from './boarding-occupancy.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  boardingBedAllocationWhere,
  boardingDormitoryWhere,
  boardingRecordOrganizationWhere,
  boardingStudentWhere,
  TENANT_WIDE_BOARDING_SCOPE,
} from './boarding-organization-scope.helper';
import {
  BoardingPageQuery,
  boardingPage,
  boardingPageArgs,
} from './boarding-list-pagination.helper';

export interface ExeatListQuery extends BoardingPageQuery {
  studentId?: string;
  status?: string;
  fromDate?: Date;
  toDate?: Date;
}

export interface BedAllocationListQuery extends BoardingPageQuery {
  roomId?: string;
  studentId?: string;
  status?: string;
  search?: string;
}

export async function listBedAllocations(
  prisma: PrismaService,
  tenantId: string,
  query: BedAllocationListQuery = {},
  scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
) {
  const where = boardingBedAllocationWhere(tenantId, scope);
  if (query.roomId) where.dormitory_room_id = query.roomId;
  if (query.studentId) where.student_id = query.studentId;
  if (query.status) where.status = query.status;

  const studentFilter = boardingStudentWhere(tenantId, scope);
  const search = query.search?.trim();
  if (search) {
    studentFilter.OR = [
      { first_name: { contains: search, mode: 'insensitive' } },
      { last_name: { contains: search, mode: 'insensitive' } },
      { admission_number: { contains: search, mode: 'insensitive' } },
    ];
  }
  where.students = studentFilter;
  where.dormitories = boardingDormitoryWhere(tenantId, scope);
  where.dormitory_rooms = {
    tenant_id: tenantId,
    dormitories: boardingDormitoryWhere(tenantId, scope),
  };

  const { limit, cursor, skip } = boardingPageArgs(query, 20);
  const [rows, total] = await Promise.all([
    prisma.bed_allocations.findMany({
      where,
      include: {
        students: { select: STUDENT_IDENTITY_SELECT },
        dormitory_rooms: { include: { dormitories: true } },
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      ...(cursor ? { cursor: { id: cursor.id }, skip } : {}),
      take: limit + 1,
    }),
    prisma.bed_allocations.count({ where }),
  ]);
  // FR-013 / US-06.3: the state is the learner's latest physical observation.
  // A placement proves no presence, so a learner with none is NOT_RECORDED.
  const occupancy = await projectOccupancy(
    prisma,
    tenantId,
    rows.map((row) => row.student_id),
    scope,
  );
  const projected = rows.map((row) => ({
    ...row,
    physical_state:
      occupancy.get(row.student_id)?.state ?? physicalStateOf(null),
  }));
  return boardingPage(projected, limit, total);
}

export async function listExeatRequests(
  prisma: PrismaService,
  tenantId: string,
  query: ExeatListQuery = {},
  scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
) {
  const where: Prisma.exeat_requestsWhereInput = {
    tenant_id: tenantId,
    students: {
      tenant_id: tenantId,
      ...boardingRecordOrganizationWhere(scope),
      deleted_at: null,
    },
  };
  if (query.studentId) where.student_id = query.studentId;
  if (query.status) where.status = query.status;
  if (query.fromDate || query.toDate) {
    where.leave_start = {};
    if (query.fromDate) where.leave_start.gte = query.fromDate;
    if (query.toDate) where.leave_start.lte = query.toDate;
  }
  const { limit, cursor, skip } = boardingPageArgs(query);
  const [rows, total] = await Promise.all([
    prisma.exeat_requests.findMany({
      where,
      include: { students: { select: STUDENT_IDENTITY_SELECT } },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      ...(cursor ? { cursor: { id: cursor.id }, skip } : {}),
      take: limit + 1,
    }),
    prisma.exeat_requests.count({ where }),
  ]);
  return boardingPage(rows, limit, total);
}

export interface MessBillListQuery extends BoardingPageQuery {
  hostelAllocationId?: string;
  status?: string;
}

export async function listMessBills(
  prisma: PrismaService,
  tenantId: string,
  query: MessBillListQuery = {},
  scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
) {
  const where: Prisma.mess_billsWhereInput = {
    tenant_id: tenantId,
    hostel_allocations: {
      tenant_id: tenantId,
      hostel_rooms: {
        university_hostels: {
          tenant_id: tenantId,
          ...boardingRecordOrganizationWhere(scope),
        },
      },
      student_program_enrollments: {
        tenant_id: tenantId,
        students: {
          tenant_id: tenantId,
          ...boardingRecordOrganizationWhere(scope),
        },
      },
    },
  };
  if (query.hostelAllocationId)
    where.hostel_allocation_id = query.hostelAllocationId;
  if (query.status) where.payment_status = query.status;
  const { limit, cursor, skip } = boardingPageArgs(query);
  const [rows, total] = await Promise.all([
    prisma.mess_bills.findMany({
      where,
      include: {
        // Reach through to the student so the roster column can name a person.
        // The portal's Recent Mess Bills table rendered the literal string
        // "Student Name" in every row because nothing on the wire carried one.
        hostel_allocations: {
          include: {
            student_program_enrollments: {
              select: {
                students: {
                  select: {
                    id: true,
                    first_name: true,
                    last_name: true,
                    admission_number: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: [{ billing_period_start: 'desc' }, { id: 'desc' }],
      ...(cursor ? { cursor: { id: cursor.id }, skip } : {}),
      take: limit + 1,
    }),
    prisma.mess_bills.count({ where }),
  ]);
  return boardingPage(rows, limit, total);
}

export interface DormitoryListQuery extends BoardingPageQuery {
  type?: string;
  isActive?: boolean;
}

export async function listDormitories(
  prisma: PrismaService,
  tenantId: string,
  query: DormitoryListQuery = {},
  scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
) {
  const where: Prisma.dormitoriesWhereInput = {
    tenant_id: tenantId,
    ...boardingRecordOrganizationWhere(scope),
  };
  if (query.type) where.gender_restriction = query.type;
  if (query.isActive !== undefined) where.is_active = query.isActive;
  const { limit, cursor, skip } = boardingPageArgs(query);
  const [rows, total] = await Promise.all([
    prisma.dormitories.findMany({
      where,
      include: {
        dormitory_rooms: true,
        _count: {
          select: {
            bed_allocations: {
              where: {
                status: 'occupied',
                ...boardingBedAllocationWhere(tenantId, scope),
              },
            },
          },
        },
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      ...(cursor ? { cursor: { id: cursor.id }, skip } : {}),
      take: limit + 1,
    }),
    prisma.dormitories.count({ where }),
  ]);
  return boardingPage(rows, limit, total);
}

export async function listDormitoryRooms(
  prisma: PrismaService,
  tenantId: string,
  dormitoryId?: string,
  query: BoardingPageQuery = {},
  scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
) {
  const where: Prisma.dormitory_roomsWhereInput = {
    dormitories: {
      tenant_id: tenantId,
      ...boardingRecordOrganizationWhere(scope),
    },
  };
  if (dormitoryId) where.dormitory_id = dormitoryId;
  const { limit, cursor, skip } = boardingPageArgs(query);
  const [rows, total] = await Promise.all([
    prisma.dormitory_rooms.findMany({
      where,
      include: {
        dormitories: true,
        _count: {
          select: {
            bed_allocations: {
              where: {
                status: 'occupied',
                ...boardingBedAllocationWhere(tenantId, scope),
              },
            },
          },
        },
      },
      orderBy: [{ room_number: 'asc' }, { id: 'asc' }],
      ...(cursor ? { cursor: { id: cursor.id }, skip } : {}),
      take: limit + 1,
    }),
    prisma.dormitory_rooms.count({ where }),
  ]);
  return boardingPage(rows, limit, total);
}
