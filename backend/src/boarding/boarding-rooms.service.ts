import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class BoardingRoomsService {
  constructor(private prisma: PrismaService) {}

  // ========== DORMITORIES ==========
  async createDormitory(data: Prisma.dormitoriesUncheckedCreateInput) {
    return this.prisma.dormitories.create({ data });
  }

  async findAllDormitories(
    tenantId: string,
    filters?: { type?: string; isActive?: boolean },
  ) {
    const where: Prisma.dormitoriesWhereInput = { tenant_id: tenantId };
    if (filters?.type) where.gender_restriction = filters.type;
    if (filters?.isActive !== undefined) where.is_active = filters.isActive;

    return this.prisma.dormitories.findMany({
      where,
      include: {
        dormitory_rooms: true,
        _count: {
          select: { bed_allocations: { where: { status: 'active' } } },
        },
      },
      orderBy: { name: 'asc' },
      take: 100,
    });
  }

  async findDormitoryById(id: string, tenantId: string) {
    const dormitory = await this.prisma.dormitories.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        dormitory_rooms: {
          include: {
            bed_allocations: {
              where: { status: 'active' },
              include: { students: true },
            },
          },
        },
      },
    });
    if (!dormitory) throw new NotFoundException('Dormitory not found');
    return dormitory;
  }

  async updateDormitory(
    id: string,
    tenantId: string,
    data: Prisma.dormitoriesUncheckedUpdateInput,
  ) {
    await this.findDormitoryById(id, tenantId);
    return this.prisma.dormitories.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async deleteDormitory(id: string, tenantId: string) {
    await this.findDormitoryById(id, tenantId);
    return this.prisma.dormitories.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }

  // ========== ROOMS ==========
  async createRoom(
    tenantId: string,
    data: Prisma.dormitory_roomsUncheckedCreateInput,
  ) {
    const dormitory = await this.prisma.dormitories.findFirst({
      where: { id: data.dormitory_id, tenant_id: tenantId },
    });
    if (!dormitory) throw new NotFoundException('Dormitory not found');
    return this.prisma.dormitory_rooms.create({ data });
  }

  async findAllRooms(tenantId: string, dormitoryId?: string) {
    const where: Prisma.dormitory_roomsWhereInput = {};
    if (dormitoryId) where.dormitory_id = dormitoryId;
    else where.dormitories = { tenant_id: tenantId };

    return this.prisma.dormitory_rooms.findMany({
      where,
      include: {
        dormitories: true,
        _count: {
          select: { bed_allocations: { where: { status: 'active' } } },
        },
      },
      orderBy: { room_number: 'asc' },
      take: 100,
    });
  }

  async updateRoom(
    id: string,
    tenantId: string,
    data: Prisma.dormitory_roomsUncheckedUpdateInput,
  ) {
    const room = await this.prisma.dormitory_rooms.findFirst({
      where: { id, dormitories: { tenant_id: tenantId } },
    });
    if (!room) throw new NotFoundException('Room not found');
    return this.prisma.dormitory_rooms.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async deleteRoom(id: string, tenantId: string) {
    const room = await this.prisma.dormitory_rooms.findFirst({
      where: { id, dormitories: { tenant_id: tenantId } },
    });
    if (!room) throw new NotFoundException('Room not found');
    return this.prisma.dormitory_rooms.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }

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
        status: 'active',
        tenant_id: data.tenantId,
      },
    });
    if (existing)
      throw new BadRequestException(
        'Student already has an active bed allocation',
      );

    const room = await this.prisma.dormitory_rooms.findUnique({
      where: { id: data.roomId },
      include: {
        _count: {
          select: { bed_allocations: { where: { status: 'active' } } },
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
