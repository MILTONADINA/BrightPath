import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class BoardingService {
  constructor(private prisma: PrismaService) {}

  // ========== DORMITORIES ==========
  async createDormitory(data: Prisma.dormitoriesUncheckedCreateInput) {
    return this.prisma.dormitories.create({ data });
  }

  async findAllDormitories(
    tenantId: string,
    filters?: {
      type?: string;
      isActive?: boolean;
    },
  ) {
    const where: Prisma.dormitoriesWhereInput = { tenant_id: tenantId };

    // dormitory_type and status don't exist in schema, use gender_restriction and is_active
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
    return this.prisma.dormitories.deleteMany({ where: { id, tenant_id: tenantId } });
  }

  // ========== ROOMS ==========
  async createRoom(tenantId: string, data: Prisma.dormitory_roomsUncheckedCreateInput) {
    // Verify the parent dormitory belongs to this tenant
    const dormitory = await this.prisma.dormitories.findFirst({
      where: { id: data.dormitory_id, tenant_id: tenantId },
    });
    if (!dormitory) throw new NotFoundException('Dormitory not found');
    return this.prisma.dormitory_rooms.create({ data });
  }

  async findAllRooms(tenantId: string, dormitoryId?: string) {
    // dormitory_rooms doesn't have tenant_id directly, filter via dormitories relation
    const where: Prisma.dormitory_roomsWhereInput = {};
    if (dormitoryId) where.dormitory_id = dormitoryId;
    else {
      where.dormitories = { tenant_id: tenantId };
    }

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
    // Verify ownership via parent dormitory's tenant_id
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
    // Verify ownership via parent dormitory's tenant_id
    const room = await this.prisma.dormitory_rooms.findFirst({
      where: { id, dormitories: { tenant_id: tenantId } },
    });
    if (!room) throw new NotFoundException('Room not found');
    return this.prisma.dormitory_rooms.deleteMany({ where: { id, tenant_id: tenantId } });
  }

  // ========== BED ALLOCATIONS ==========
  async allocateBed(data: {
    studentId: string;
    roomId: string;
    bedNumber: string;
    startDate: Date;
    tenantId: string;
  }) {
    // Check if student already has an active allocation
    const existing = await this.prisma.bed_allocations.findFirst({
      where: {
        student_id: data.studentId,
        status: 'active',
        tenant_id: data.tenantId,
      },
    });

    if (existing) {
      throw new BadRequestException(
        'Student already has an active bed allocation',
      );
    }

    // Check room capacity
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

    // Get current academic year
    const currentYear = await this.prisma.academic_years.findFirst({
      where: {
        tenant_id: data.tenantId,
        is_current: true,
      },
    });

    if (!currentYear) {
      throw new BadRequestException(
        'No current academic year found for tenant',
      );
    }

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
    filters?: {
      roomId?: string;
      studentId?: string;
      status?: string;
    },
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

  // ========== EXEAT REQUESTS ==========
  async createExeatRequest(data: Prisma.exeat_requestsUncheckedCreateInput) {
    return this.prisma.exeat_requests.create({ data });
  }

  async findExeatRequests(
    tenantId: string,
    filters?: {
      studentId?: string;
      status?: string;
      fromDate?: Date;
      toDate?: Date;
    },
  ) {
    const where: Prisma.exeat_requestsWhereInput = { tenant_id: tenantId };

    if (filters?.studentId) where.student_id = filters.studentId;
    if (filters?.status) where.status = filters.status;
    if (filters?.fromDate || filters?.toDate) {
      where.leave_start = {};
      if (filters?.fromDate) where.leave_start.gte = filters.fromDate;
      if (filters?.toDate) where.leave_start.lte = filters.toDate;
    }

    return this.prisma.exeat_requests.findMany({
      where,
      include: { students: true },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async approveExeatRequest(id: string, tenantId: string, approverId: string) {
    const request = await this.prisma.exeat_requests.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!request) throw new NotFoundException('Exeat request not found');
    if (request.status !== 'pending') {
      throw new BadRequestException('Request is not pending');
    }

    return this.prisma.exeat_requests.update({
      where: { id },
      data: {
        status: 'approved',
        approved_by: approverId,
        approved_at: new Date(),
      },
    });
  }

  async rejectExeatRequest(id: string, tenantId: string, reason: string) {
    const request = await this.prisma.exeat_requests.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!request) throw new NotFoundException('Exeat request not found');

    return this.prisma.exeat_requests.update({
      where: { id },
      data: { status: 'rejected', rejection_reason: reason },
    });
  }

  async recordExeatReturn(id: string, tenantId: string) {
    const request = await this.prisma.exeat_requests.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!request) throw new NotFoundException('Exeat request not found');
    if (request.status !== 'approved') {
      throw new BadRequestException('Exeat was not approved');
    }

    return this.prisma.exeat_requests.update({
      where: { id },
      data: { status: 'returned', sign_in_time: new Date() },
    });
  }

  // ========== MESS BILLS ==========
  async createMessBill(data: Prisma.mess_billsUncheckedCreateInput) {
    return this.prisma.mess_bills.create({ data });
  }

  async findMessBills(
    tenantId: string,
    filters?: {
      hostelAllocationId?: string;
      status?: string;
    },
  ) {
    const where: Prisma.mess_billsWhereInput = { tenant_id: tenantId };

    if (filters?.hostelAllocationId)
      where.hostel_allocation_id = filters.hostelAllocationId;
    if (filters?.status) where.payment_status = filters.status;

    return this.prisma.mess_bills.findMany({
      where,
      include: { hostel_allocations: true },
      orderBy: { billing_period_start: 'desc' },
      take: 100,
    });
  }

  async updateMessBill(
    id: string,
    data: Prisma.mess_billsUncheckedUpdateInput,
    tenantId: string,
  ) {
    if (!tenantId) throw new NotFoundException('Tenant context required');
    const existing = await this.prisma.mess_bills.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new NotFoundException('Mess bill not found');
    return this.prisma.mess_bills.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  // ========== STATS ==========
  async getBoardingStats(tenantId: string) {
    const [
      totalDormitories,
      totalRooms,
      totalBeds,
      occupiedBeds,
      pendingExeats,
      onExeat,
    ] = await Promise.all([
      this.prisma.dormitories.count({ where: { tenant_id: tenantId } }),
      this.prisma.dormitory_rooms.count({
        where: { dormitories: { tenant_id: tenantId } },
      }),
      this.prisma.dormitory_rooms.aggregate({
        where: { dormitories: { tenant_id: tenantId } },
        _sum: { capacity: true },
      }),
      this.prisma.bed_allocations.count({
        where: { tenant_id: tenantId, status: 'active' },
      }),
      this.prisma.exeat_requests.count({
        where: { tenant_id: tenantId, status: 'pending' },
      }),
      this.prisma.exeat_requests.count({
        where: {
          tenant_id: tenantId,
          status: 'approved',
          sign_in_time: null,
        },
      }),
    ]);

    const totalCapacity = totalBeds._sum?.capacity ?? 0;
    const occupancyRate =
      totalCapacity > 0 ? (occupiedBeds / totalCapacity) * 100 : 0;

    return {
      totalDormitories,
      totalRooms,
      totalCapacity,
      occupiedBeds,
      availableBeds: totalCapacity - occupiedBeds,
      occupancyRate: Math.round(occupancyRate * 10) / 10,
      pendingExeats,
      studentsOnExeat: onExeat,
    };
  }
}
