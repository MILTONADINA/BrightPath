import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateLeaveRequestDto,
  LeaveStatus,
} from './dto/create-leave-request.dto';
import { Prisma } from '@prisma/client';
import { LeaveBalanceService } from './leave-balance.service';

@Injectable()
export class LeaveRequestsService {
  constructor(
    private prisma: PrismaService,
    private balanceService: LeaveBalanceService,
  ) {}

  async createRequest(createDto: CreateLeaveRequestDto) {
    const balance = await this.balanceService.getOrCreateBalance(
      createDto.staff_id,
      createDto.leave_type,
      createDto.tenant_id,
    );

    const remainingDays = balance.remaining_days ?? 0;
    if (remainingDays < createDto.total_days) {
      throw new BadRequestException(
        `Insufficient leave balance. Remaining: ${remainingDays} days`,
      );
    }

    return this.prisma.staff_leave_requests.create({
      data: {
        ...createDto,
        status: LeaveStatus.PENDING,
        updated_at: new Date(),
      },
    });
  }

  async findAll(tenantId: string, status?: LeaveStatus) {
    const where: Prisma.staff_leave_requestsWhereInput = {
      tenant_id: tenantId,
    };
    if (status) where.status = status;

    return this.prisma.staff_leave_requests.findMany({
      where,
      include: { staff: { select: { id: true, staff_number: true } } },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async findAllRequests(tenantId: string, status?: LeaveStatus) {
    const where: Prisma.staff_leave_requestsWhereInput = {
      tenant_id: tenantId,
    };
    if (status) where.status = status;

    return this.prisma.staff_leave_requests.findMany({
      where,
      include: { staff: { select: { id: true, staff_number: true } } },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async findByStaff(staffId: string, tenantId: string) {
    return this.prisma.staff_leave_requests.findMany({
      where: { staff_id: staffId, tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async approve(id: string, tenantId: string, approverId: string) {
    const request = await this.prisma.staff_leave_requests.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!request) throw new NotFoundException('Leave request not found');

    if (String(request.status) !== String(LeaveStatus.PENDING)) {
      throw new BadRequestException('Only pending requests can be approved');
    }

    await this.balanceService.updateBalance(
      request.staff_id,
      request.leave_type,
      request.total_days,
      tenantId,
    );

    return this.prisma.staff_leave_requests.update({
      where: { id },
      data: {
        status: LeaveStatus.APPROVED,
        approved_by: approverId,
        approved_at: new Date(),
        updated_at: new Date(),
      },
    });
  }

  async reject(
    id: string,
    tenantId: string,
    approverId: string,
    reason: string,
  ) {
    const request = await this.prisma.staff_leave_requests.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!request) throw new NotFoundException('Leave request not found');

    if (String(request.status) !== String(LeaveStatus.PENDING)) {
      throw new BadRequestException('Only pending requests can be rejected');
    }

    return this.prisma.staff_leave_requests.update({
      where: { id },
      data: {
        status: LeaveStatus.REJECTED,
        approved_by: approverId,
        rejection_reason: reason,
        updated_at: new Date(),
      },
    });
  }

  async cancel(id: string, tenantId: string, staffId: string) {
    const request = await this.prisma.staff_leave_requests.findFirst({
      where: { id, tenant_id: tenantId, staff_id: staffId },
    });

    if (!request) throw new NotFoundException('Leave request not found');

    if (String(request.status) === String(LeaveStatus.APPROVED)) {
      await this.balanceService.refundBalance(
        request.staff_id,
        request.leave_type,
        request.total_days,
        tenantId,
      );
    }

    return this.prisma.staff_leave_requests.update({
      where: { id },
      data: { status: LeaveStatus.CANCELLED, updated_at: new Date() },
    });
  }
}
