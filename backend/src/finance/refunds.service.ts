import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateRefundDto } from './dto/create-refund.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class RefundsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => AuditService))
    private readonly auditService: AuditService,
  ) {}

  /**
   * Create a refund request for an existing payment.
   * Validates that the refund amount does not exceed the payment amount
   * minus any existing refunds for the same payment.
   */
  async create(tenantId: string, requestedBy: string, dto: CreateRefundDto) {
    return this.prisma.$transaction(async (tx) => {
      // 1. Find the payment, scoped to tenant
      const payment = await tx.payments.findFirst({
        where: {
          id: dto.payment_id,
          tenant_id: tenantId,
          deleted_at: null,
        },
      });

      if (!payment) {
        throw new NotFoundException('Payment not found');
      }

      // 2. Calculate total existing refunds for this payment (exclude rejected and soft-deleted)
      const existingRefunds = await tx.refunds.findMany({
        where: {
          payment_id: dto.payment_id,
          tenant_id: tenantId,
          status: { notIn: ['rejected'] },
          deleted_at: null,
        },
        select: { amount: true },
        take: 100,
      });

      const totalRefunded = existingRefunds.reduce(
        (sum, r) => sum + Number(r.amount),
        0,
      );
      const paymentAmount = Number(payment.amount);
      const remaining = Math.round((paymentAmount - totalRefunded) * 100) / 100;

      if (dto.amount > remaining) {
        throw new BadRequestException(
          `Refund amount (${dto.amount}) exceeds remaining refundable amount (${remaining}). ` +
            `Payment: ${paymentAmount}, already refunded: ${totalRefunded}`,
        );
      }

      // 3. Create the refund
      const refund = await tx.refunds.create({
        data: {
          tenant_id: tenantId,
          payment_id: dto.payment_id,
          student_id: payment.student_id,
          amount: dto.amount,
          currency: payment.currency ?? 'KES',
          reason: dto.reason,
          refund_method: dto.refund_method ?? payment.payment_method,
          status: 'pending',
          requested_by: requestedBy,
        },
      });

      return refund;
    });
  }

  /**
   * List refunds for a tenant with optional filters and pagination.
   */
  async findAll(
    tenantId: string,
    filters?: {
      status?: string;
      skip?: number;
      take?: number;
    },
  ) {
    const where: Prisma.refundsWhereInput = {
      tenant_id: tenantId,
      deleted_at: null,
    };

    if (filters?.status) {
      if (filters.status.includes(',')) {
        where.status = { in: filters.status.split(',') };
      } else {
        where.status = filters.status;
      }
    }

    return this.prisma.refunds.findMany({
      where,
      skip: filters?.skip ?? 0,
      take: Math.min(filters?.take ?? 100, 100),
      orderBy: { created_at: 'desc' },
      include: {
        payments: {
          select: {
            id: true,
            receipt_number: true,
            amount: true,
            payment_method: true,
            payment_date: true,
            status: true,
          },
        },
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
          },
        },
      },
    });
  }

  /**
   * Get a single refund by ID, scoped to tenant.
   */
  async findOne(id: string, tenantId: string) {
    const refund = await this.prisma.refunds.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        deleted_at: null,
      },
      include: {
        payments: {
          select: {
            id: true,
            receipt_number: true,
            amount: true,
            payment_method: true,
            payment_date: true,
            status: true,
            student_id: true,
          },
        },
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
          },
        },
        users_refunds_requested_byTousers: {
          select: { id: true, email: true },
        },
        users_refunds_approved_byTousers: {
          select: { id: true, email: true },
        },
      },
    });

    if (!refund) {
      throw new NotFoundException('Refund not found');
    }

    return refund;
  }

  /**
   * Approve a pending refund.
   */
  async approve(id: string, tenantId: string, approverId: string) {
    const refund = await this.prisma.refunds.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
    });

    if (!refund) {
      throw new NotFoundException('Refund not found');
    }

    if (refund.status !== 'pending') {
      throw new BadRequestException(
        `Cannot approve refund with status '${refund.status}'. Only pending refunds can be approved.`,
      );
    }

    const updated = await this.prisma.refunds.update({
      where: { id },
      data: {
        status: 'approved',
        approved_by: approverId,
        updated_at: new Date(),
      },
    });

    this.auditService.log({
      tenantId,
      userId: approverId,
      action: 'UPDATE',
      resourceType: 'Refund',
      resourceId: id,
      changes: { action: 'approve', previousStatus: 'pending' },
    });

    return updated;
  }

  /**
   * Reject a pending refund.
   */
  async reject(
    id: string,
    tenantId: string,
    approverId: string,
    reason?: string,
  ) {
    const refund = await this.prisma.refunds.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
    });

    if (!refund) {
      throw new NotFoundException('Refund not found');
    }

    if (refund.status !== 'pending') {
      throw new BadRequestException(
        `Cannot reject refund with status '${refund.status}'. Only pending refunds can be rejected.`,
      );
    }

    const updated = await this.prisma.refunds.update({
      where: { id },
      data: {
        status: 'rejected',
        approved_by: approverId,
        reason: reason ? `${refund.reason} | Rejection: ${reason}` : refund.reason,
        updated_at: new Date(),
      },
    });

    this.auditService.log({
      tenantId,
      userId: approverId,
      action: 'UPDATE',
      resourceType: 'Refund',
      resourceId: id,
      changes: { action: 'reject', previousStatus: 'pending', rejectionReason: reason },
    });

    return updated;
  }

  /**
   * Process an approved refund: mark as processed and log the action.
   */
  async process(id: string, tenantId: string, processedBy: string) {
    return this.prisma.$transaction(async (tx) => {
      const refund = await tx.refunds.findFirst({
        where: { id, tenant_id: tenantId, deleted_at: null },
        include: { payments: true },
      });

      if (!refund) {
        throw new NotFoundException('Refund not found');
      }

      if (refund.status !== 'approved') {
        throw new BadRequestException(
          `Cannot process refund with status '${refund.status}'. Only approved refunds can be processed.`,
        );
      }

      // Mark the refund as processed
      const updated = await tx.refunds.update({
        where: { id },
        data: {
          status: 'processed',
          processed_date: new Date(),
          updated_at: new Date(),
        },
      });

      // Audit log (fire and forget outside transaction)
      this.auditService.log({
        tenantId,
        userId: processedBy,
        action: 'UPDATE',
        resourceType: 'Refund',
        resourceId: id,
        changes: {
          action: 'process',
          previousStatus: 'approved',
          amount: Number(refund.amount),
          paymentId: refund.payment_id,
        },
      });

      return updated;
    });
  }

  /**
   * Soft-delete a refund.
   */
  async softDelete(id: string, tenantId: string, deletedBy: string) {
    const refund = await this.prisma.refunds.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
    });

    if (!refund) {
      throw new NotFoundException('Refund not found');
    }

    const updated = await this.prisma.refunds.update({
      where: { id },
      data: {
        deleted_at: new Date(),
        updated_at: new Date(),
      },
    });

    this.auditService.log({
      tenantId,
      userId: deletedBy,
      action: 'DELETE',
      resourceType: 'Refund',
      resourceId: id,
      changes: { action: 'soft_delete' },
    });

    return updated;
  }
}
