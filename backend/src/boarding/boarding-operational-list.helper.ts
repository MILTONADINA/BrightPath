import { Prisma } from '@prisma/client';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { PrismaService } from '../prisma/prisma.service';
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

export async function listExeatRequests(
  prisma: PrismaService,
  tenantId: string,
  query: ExeatListQuery = {},
) {
  const where: Prisma.exeat_requestsWhereInput = {
    tenant_id: tenantId,
    students: { deleted_at: null },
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
) {
  const where: Prisma.mess_billsWhereInput = {
    tenant_id: tenantId,
    hostel_allocations: {
      tenant_id: tenantId,
      student_program_enrollments: {
        tenant_id: tenantId,
        students: { tenant_id: tenantId },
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
) {
  const where: Prisma.dormitoriesWhereInput = { tenant_id: tenantId };
  if (query.type) where.gender_restriction = query.type;
  if (query.isActive !== undefined) where.is_active = query.isActive;
  const { limit, cursor, skip } = boardingPageArgs(query);
  const [rows, total] = await Promise.all([
    prisma.dormitories.findMany({
      where,
      include: {
        dormitory_rooms: true,
        _count: {
          select: { bed_allocations: { where: { status: 'occupied' } } },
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
) {
  const where: Prisma.dormitory_roomsWhereInput = {
    dormitories: { tenant_id: tenantId },
  };
  if (dormitoryId) where.dormitory_id = dormitoryId;
  const { limit, cursor, skip } = boardingPageArgs(query);
  const [rows, total] = await Promise.all([
    prisma.dormitory_rooms.findMany({
      where,
      include: {
        dormitories: true,
        _count: {
          select: { bed_allocations: { where: { status: 'occupied' } } },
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
