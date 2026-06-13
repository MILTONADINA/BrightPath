import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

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
    filters?: { roomId?: string; studentId?: string; status?: string },
  ) {
    const where: Prisma.bed_allocationsWhereInput = { tenant_id: tenantId };
    if (filters?.roomId) where.dormitory_room_id = filters.roomId;
    if (filters?.studentId) where.student_id = filters.studentId;
    if (filters?.status) where.status = filters.status;

    return this.prisma.bed_allocations.findMany({
      where,
      include: {
        students: true,
        dormitory_rooms: { include: { dormitories: true } },
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }
}
