import { Injectable, NotFoundException } from '@nestjs/common';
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
}
