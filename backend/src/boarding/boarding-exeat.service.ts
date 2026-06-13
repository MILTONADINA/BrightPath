import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class BoardingExeatService {
  constructor(private prisma: PrismaService) {}

  // ========== EXEAT REQUESTS ==========
  async createExeatRequest(data: Prisma.exeat_requestsUncheckedCreateInput) {
    // Tenant guard: this route is PARENT/TEACHER-callable and Prisma bypasses
    // RLS, so a tenant-A caller could submit a tenant-B student_id — the row
    // would be stamped tenant_id=A (from the JWT, set by the controller) yet
    // reference a foreign student, later leaking tenant-B PII through
    // findExeatRequests's include:{ students:true }. Confirm the referenced
    // student belongs to the caller's tenant (404 on miss) before the create,
    // mirroring disciplinary-incidents/clinic-visits assertStudentInTenant.
    const student = await this.prisma.students.findFirst({
      where: {
        id: data.student_id,
        tenant_id: data.tenant_id,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (!student) throw new NotFoundException('Student not found');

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
    if (request.status !== 'pending')
      throw new BadRequestException('Request is not pending');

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
    if (request.status !== 'approved')
      throw new BadRequestException('Exeat was not approved');
    return this.prisma.exeat_requests.update({
      where: { id },
      data: { status: 'returned', sign_in_time: new Date() },
    });
  }

  // ========== MESS BILLS ==========
  async createMessBill(data: Prisma.mess_billsUncheckedCreateInput) {
    // Tenant guard (sibling of createExeatRequest): hostel_allocation_id is a
    // client FK; without scoping it a tenant-A caller could bill a tenant-B
    // allocation, later leaked via findMessBills include:{ hostel_allocations }.
    const allocation = await this.prisma.hostel_allocations.findFirst({
      where: { id: data.hostel_allocation_id, tenant_id: data.tenant_id },
      select: { id: true },
    });
    if (!allocation) throw new NotFoundException('Hostel allocation not found');
    return this.prisma.mess_bills.create({ data });
  }

  async findMessBills(
    tenantId: string,
    filters?: { hostelAllocationId?: string; status?: string },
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
        // Canonical occupancy status written by allocateBed (R7-15) — counting
        // 'active' (never written) made occupiedBeds/occupancyRate always 0.
        where: { tenant_id: tenantId, status: 'occupied' },
      }),
      this.prisma.exeat_requests.count({
        where: { tenant_id: tenantId, status: 'pending' },
      }),
      this.prisma.exeat_requests.count({
        where: { tenant_id: tenantId, status: 'approved', sign_in_time: null },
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
