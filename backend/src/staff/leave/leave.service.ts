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

@Injectable()
export class LeaveService {
  constructor(private prisma: PrismaService) {}

  async createRequest(createDto: CreateLeaveRequestDto) {
    // Check leave balance
    const balance = await this.getOrCreateBalance(
      createDto.staff_id,
      createDto.leave_type,
      createDto.tenant_id,
    );

    if (balance.remaining_days < createDto.total_days) {
      throw new BadRequestException(
        `Insufficient leave balance. Remaining: ${balance.remaining_days} days`,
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
      include: {
        staff: {
          select: {
            id: true,
            staff_number: true,
            designation: true,
            department: true,
          },
        },
      },
      orderBy: { created_at: 'desc' },
    });
  }

  async findByStaff(staffId: string, tenantId: string) {
    return this.prisma.staff_leave_requests.findMany({
      where: {
        staff_id: staffId,
        tenant_id: tenantId,
      },
      orderBy: { created_at: 'desc' },
    });
  }

  async approve(id: string, tenantId: string, approverId: string) {
    const request = await this.prisma.staff_leave_requests.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!request) {
      throw new NotFoundException('Leave request not found');
    }

    if (request.status !== LeaveStatus.PENDING) {
      throw new BadRequestException('Only pending requests can be approved');
    }

    // Update leave balance
    await this.updateBalance(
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

    if (!request) {
      throw new NotFoundException('Leave request not found');
    }

    if (request.status !== LeaveStatus.PENDING) {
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

    if (!request) {
      throw new NotFoundException('Leave request not found');
    }

    if (request.status === LeaveStatus.APPROVED) {
      // Refund days if already approved
      await this.refundBalance(
        request.staff_id,
        request.leave_type,
        request.total_days,
        tenantId,
      );
    }

    return this.prisma.staff_leave_requests.update({
      where: { id },
      data: {
        status: LeaveStatus.CANCELLED,
        updated_at: new Date(),
      },
    });
  }

  async getBalance(staffId: string, tenantId: string) {
    return this.prisma.staff_leave_balances.findMany({
      where: {
        staff_id: staffId,
        tenant_id: tenantId,
      },
    });
  }

  private async getOrCreateBalance(
    staffId: string,
    leaveType: string,
    tenantId: string,
  ) {
    let balance = await this.prisma.staff_leave_balances.findFirst({
      where: {
        staff_id: staffId,
        leave_type:
          leaveType as Prisma.staff_leave_balancesWhereInput['leave_type'],
        tenant_id: tenantId,
      },
    });

    if (!balance) {
      // Get default days for this leave type
      const config = await this.prisma.leave_type_configs.findFirst({
        where: {
          tenant_id: tenantId,
          leave_type:
            leaveType as Prisma.leave_type_configsWhereInput['leave_type'],
        },
      });

      const totalDays = config?.days_per_year || 0;

      balance = await this.prisma.staff_leave_balances.create({
        data: {
          staff_id: staffId,
          leave_type: leaveType,
          tenant_id: tenantId,
          total_days: totalDays,
          used_days: 0,
          remaining_days: totalDays,
          updated_at: new Date(),
        },
      });
    }

    return balance;
  }

  private async updateBalance(
    staffId: string,
    leaveType: string,
    daysUsed: number,
    tenantId: string,
  ) {
    const balance = await this.getOrCreateBalance(staffId, leaveType, tenantId);

    return this.prisma.staff_leave_balances.update({
      where: { id: balance.id },
      data: {
        used_days: balance.used_days + daysUsed,
        remaining_days: balance.remaining_days - daysUsed,
        updated_at: new Date(),
      },
    });
  }

  private async refundBalance(
    staffId: string,
    leaveType: string,
    daysToRefund: number,
    tenantId: string,
  ) {
    const balance = await this.getOrCreateBalance(staffId, leaveType, tenantId);

    return this.prisma.staff_leave_balances.update({
      where: { id: balance.id },
      data: {
        used_days: Math.max(0, balance.used_days - daysToRefund),
        remaining_days: balance.remaining_days + daysToRefund,
        updated_at: new Date(),
      },
    });
  }
}
