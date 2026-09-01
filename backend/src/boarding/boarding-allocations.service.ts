import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import {
  allocateBedAtomic,
  BedAllocationInput,
} from './boarding-bed-allocation-write.helper';
import {
  boardingPage,
  boardingPageArgs,
} from './boarding-list-pagination.helper';

@Injectable()
export class BoardingAllocationsService {
  constructor(private prisma: PrismaService) {}

  async allocateBed(data: BedAllocationInput) {
    // R9-04: tenant guard on the client-supplied studentId (service_role
    // bypasses RLS; the FK alone would let a tenant-A admin bind a tenant-B
    // student and leak PII via findBedAllocations). 404 on miss BEFORE any write.
    const student = await this.prisma.students.findFirst({
      where: {
        id: data.studentId,
        tenant_id: data.tenantId,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (!student) throw new NotFoundException('Student not found');

    const existing = await this.prisma.bed_allocations.findFirst({
      where: {
        student_id: data.studentId,
        status: 'occupied',
        tenant_id: data.tenantId,
      },
    });
    if (existing)
      throw new BadRequestException(
        'Student already has an active bed allocation',
      );

    const currentYear = await this.prisma.academic_years.findFirst({
      where: { tenant_id: data.tenantId, is_current: true },
    });
    if (!currentYear)
      throw new BadRequestException(
        'No current academic year found for tenant',
      );

    return allocateBedAtomic(this.prisma, data, currentYear);
  }

  // Warden Approve/Reject on a pending allocation (pending -> active|rejected),
  // exactly once.
  async transitionAllocationStatus(
    allocationId: string,
    tenantId: string,
    target: 'active' | 'rejected',
  ) {
    // Atomic tenant-scoped compare-and-set on status='pending' — concurrent
    // approvals cannot both win. allocation_date is @db.Date → local day.
    const allocationDate = await startOfTenantLocalDay(this.prisma, tenantId);
    const { count } = await this.prisma.bed_allocations.updateMany({
      where: { id: allocationId, tenant_id: tenantId, status: 'pending' },
      data: {
        status: target,
        ...(target === 'active' ? { allocation_date: allocationDate } : {}),
      },
    });

    if (count === 0) {
      // 404 (not in tenant) vs 409 (no longer pending) for the warden UI.
      const existing = await this.prisma.bed_allocations.findFirst({
        where: { id: allocationId, tenant_id: tenantId },
        select: { id: true },
      });
      if (!existing) throw new NotFoundException('Allocation not found');
      throw new ConflictException('Allocation is no longer pending');
    }

    const updated = await this.prisma.bed_allocations.findFirst({
      where: {
        id: allocationId,
        tenant_id: tenantId,
        students: { tenant_id: tenantId, deleted_at: null },
        dormitories: { tenant_id: tenantId },
        dormitory_rooms: {
          tenant_id: tenantId,
          dormitories: { tenant_id: tenantId },
        },
      },
      include: {
        students: { select: STUDENT_IDENTITY_SELECT },
        dormitory_rooms: { include: { dormitories: true } },
      },
    });
    return updated;
  }

  async endBedAllocation(
    allocationId: string,
    tenantId: string,
    endDate: Date,
  ) {
    const { count } = await this.prisma.bed_allocations.updateMany({
      where: {
        id: allocationId,
        tenant_id: tenantId,
        status: 'occupied',
        deallocation_date: null,
        allocation_date: { lte: endDate },
      },
      data: {
        deallocation_date: endDate,
        status: 'vacated',
        updated_at: new Date(),
      },
    });
    if (count === 1) {
      return this.prisma.bed_allocations.findFirst({
        where: { id: allocationId, tenant_id: tenantId },
      });
    }
    const allocation = await this.prisma.bed_allocations.findFirst({
      where: { id: allocationId, tenant_id: tenantId },
      select: { allocation_date: true, status: true },
    });
    if (!allocation) throw new NotFoundException('Allocation not found');
    if (endDate < allocation.allocation_date) {
      throw new BadRequestException(
        'Allocation end date cannot be before its start date',
      );
    }
    throw new ConflictException('Allocation is no longer occupied');
  }

  async findBedAllocations(
    tenantId: string,
    filters?: {
      roomId?: string;
      studentId?: string;
      status?: string;
      search?: string;
      limit?: number;
      after?: string;
    },
  ) {
    const where: Prisma.bed_allocationsWhereInput = { tenant_id: tenantId };
    if (filters?.roomId) where.dormitory_room_id = filters.roomId;
    if (filters?.studentId) where.student_id = filters.studentId;
    if (filters?.status) where.status = filters.status;

    // R67: always exclude soft-deleted students (no resurfaced roster PII).
    const studentFilter: Prisma.studentsWhereInput = { deleted_at: null };

    // Matron search on the students relation (take cap can't truncate matches).
    const search = filters?.search?.trim();
    if (search) {
      studentFilter.OR = [
        { first_name: { contains: search, mode: 'insensitive' } },
        { last_name: { contains: search, mode: 'insensitive' } },
        { admission_number: { contains: search, mode: 'insensitive' } },
      ];
    }
    where.students = { ...studentFilter, tenant_id: tenantId };
    where.dormitories = { tenant_id: tenantId };
    where.dormitory_rooms = {
      tenant_id: tenantId,
      dormitories: { tenant_id: tenantId },
    };

    const { limit, cursor, skip } = boardingPageArgs(filters, 20);
    const [rows, total] = await Promise.all([
      this.prisma.bed_allocations.findMany({
        where,
        include: {
          // PII clamp: identity fields only — never `students:true`.
          students: { select: STUDENT_IDENTITY_SELECT },
          dormitory_rooms: { include: { dormitories: true } },
        },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        ...(cursor ? { cursor: { id: cursor.id }, skip } : {}),
        take: limit + 1,
      }),
      this.prisma.bed_allocations.count({ where }),
    ]);
    return boardingPage(rows, limit, total);
  }
}
