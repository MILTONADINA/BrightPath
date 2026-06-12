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
      include: {
        _count: {
          select: { bed_allocations: { where: { status: 'occupied' } } },
        },
      },
    });
    if (!room) throw new NotFoundException('Room not found');
    if (room._count.bed_allocations >= (room.capacity ?? 0)) {
      throw new BadRequestException('Room is at full capacity');
    }

    const currentYear = await this.prisma.academic_years.findFirst({
      where: { tenant_id: data.tenantId, is_current: true },
    });
    if (!currentYear)
      throw new BadRequestException(
        'No current academic year found for tenant',
      );

    return this.prisma.bed_allocations.create({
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
