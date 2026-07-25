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

@Injectable()
export class BoardingAllocationsService {
  constructor(private prisma: PrismaService) {}

  async allocateBed(data: {
    studentId: string;
    roomId: string;
    bedNumber: string;
    startDate: Date;
    tenantId: string;
  }) {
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

    const room = await this.prisma.dormitory_rooms.findFirst({
      where: {
        id: data.roomId,
        dormitories: { tenant_id: data.tenantId },
      },
      include: { dormitories: { select: { gender_restriction: true } } },
    });
    if (!room) throw new NotFoundException('Room not found');

    // dormitories.gender_restriction ('male'|'female'; NULL/''/'mixed' = open):
    // a single-gender dorm only takes students whose recorded gender matches.
    const required = room.dormitories?.gender_restriction?.trim().toLowerCase();
    if (required && required !== 'mixed') {
      const s = await this.prisma.students.findFirst({
        where: { id: data.studentId, tenant_id: data.tenantId },
        select: { gender: true },
      });
      if ((s?.gender ?? '').trim().toLowerCase() !== required) {
        throw new BadRequestException(
          `Dormitory is restricted to ${required} students`,
        );
      }
    }

    const currentYear = await this.prisma.academic_years.findFirst({
      where: { tenant_id: data.tenantId, is_current: true },
    });
    if (!currentYear)
      throw new BadRequestException(
        'No current academic year found for tenant',
      );

    // R7-24: capacity recount + create must be atomic — Serializable isolation
    // aborts one of two racing allocations so the room cannot over-fill.
    return this.prisma.$transaction(
      async (tx) => {
        const occupied = await tx.bed_allocations.count({
          where: { dormitory_room_id: data.roomId, status: 'occupied' },
        });
        if (occupied >= (room.capacity ?? 0)) {
          throw new BadRequestException('Room is at full capacity');
        }
        return tx.bed_allocations.create({
          data: {
            student_id: data.studentId,
            dormitory_room_id: data.roomId,
            dormitory_id: room.dormitory_id,
            academic_year_id: currentYear.id,
            bed_number: data.bedNumber,
            allocation_date: data.startDate,
            status: 'occupied',
            tenant_id: data.tenantId,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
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
      where: { id: allocationId, tenant_id: tenantId },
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
    const allocation = await this.prisma.bed_allocations.findFirst({
      where: { id: allocationId, tenant_id: tenantId },
    });
    if (!allocation) throw new NotFoundException('Allocation not found');
    return this.prisma.bed_allocations.update({
      where: { id: allocationId },
      data: { deallocation_date: endDate, status: 'vacated' },
    });
  }

  async findBedAllocations(
    tenantId: string,
    filters?: {
      roomId?: string;
      studentId?: string;
      status?: string;
      search?: string;
      limit?: number;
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
    where.students = studentFilter;

    return this.prisma.bed_allocations.findMany({
      where,
      include: {
        // PII clamp: identity fields only — never `students:true`.
        students: { select: STUDENT_IDENTITY_SELECT },
        dormitory_rooms: { include: { dormitories: true } },
      },
      orderBy: { created_at: 'desc' },
      take: Math.min(filters?.limit ?? 20, 100),
    });
  }
}
