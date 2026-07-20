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

  // ========== BED ALLOCATIONS ==========
  async allocateBed(data: {
    studentId: string;
    roomId: string;
    bedNumber: string;
    startDate: Date;
    tenantId: string;
  }) {
    // R9-04: Tenant guard on the client-supplied studentId. The DB role bypasses
    // RLS and the bed_allocations FK only requires the student to exist in SOME
    // tenant, so a tenant-A admin could allocate a bed referencing a tenant-B
    // studentId — the row would be stamped tenant_id=A (from the JWT) yet point
    // at a foreign student, later leaking that student's full PII through
    // findBedAllocations's include:{ students:true }. Confirm the referenced
    // student belongs to the caller's tenant (404 on miss) BEFORE the create,
    // mirroring boarding-exeat.createExeatRequest / boarding-warden.markAttendance.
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
    });
    if (!room) throw new NotFoundException('Room not found');

    const currentYear = await this.prisma.academic_years.findFirst({
      where: { tenant_id: data.tenantId, is_current: true },
    });
    if (!currentYear)
      throw new BadRequestException(
        'No current academic year found for tenant',
      );

    // R7-24: the capacity check and the create MUST be atomic, otherwise two
    // concurrent allocations for the last free slot both read count < capacity
    // and both insert (distinct bed_numbers dodge the @@unique) — over-filling
    // the room. Serializable isolation forces one of the racing transactions to
    // abort, so the re-read count inside the tx is authoritative.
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

  // Warden Approve/Reject on a pending boarding allocation. The portal models a
  // request lifecycle (pending -> active | rejected); a warden may only act on a
  // request that is still pending, and exactly once.
  async transitionAllocationStatus(
    allocationId: string,
    tenantId: string,
    target: 'active' | 'rejected',
  ) {
    // Atomic compare-and-set: scope by tenant AND require the row to still be
    // 'pending'. updateMany returns the affected count, so two concurrent
    // approvals cannot both win — the second sees count=0. Tenant-isolates the
    // write too (foreign id matches 0). allocation_date is @db.Date → local day.
    const allocationDate = await startOfTenantLocalDay(this.prisma, tenantId);
    const { count } = await this.prisma.bed_allocations.updateMany({
      where: { id: allocationId, tenant_id: tenantId, status: 'pending' },
      data: {
        status: target,
        ...(target === 'active' ? { allocation_date: allocationDate } : {}),
      },
    });

    if (count === 0) {
      // Distinguish "no such allocation for this tenant" (404) from "already
      // processed / not pending" (409) so the warden UI can message correctly.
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

    // R67: always exclude soft-deleted students — a withdrawn child's non-
    // 'occupied' bed row would otherwise resurface their PII on the roster.
    const studentFilter: Prisma.studentsWhereInput = { deleted_at: null };

    // Matron "Boarding Students" search on the students relation (so the take cap
    // doesn't truncate matches). idx_students_search backs the contains.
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
        // PII clamp: project identity fields only — `students:true` would leak
        // national_id / date_of_birth / guardian_* to the TEACHER-reachable list.
        students: { select: STUDENT_IDENTITY_SELECT },
        dormitory_rooms: { include: { dormitories: true } },
      },
      orderBy: { created_at: 'desc' },
      take: Math.min(filters?.limit ?? 20, 100),
    });
  }
}
