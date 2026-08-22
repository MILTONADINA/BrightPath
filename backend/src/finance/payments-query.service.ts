import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  buildCreatedAtRange,
  csv,
  resolveAccessibleStudentIds,
} from './payments-scope.util';
import {
  paymentsByMethod,
  verifyReceiptUniqueness,
} from './payments-aggregates.util';
import { applyPaymentUpdate } from './payment-recredit';
import { normalizePaymentDateFieldForWrite } from './payment-date-guard';

const STUDENT_SUMMARY_SELECT = {
  id: true,
  first_name: true,
  last_name: true,
  admission_number: true,
} as const;

@Injectable()
export class PaymentsQueryService {
  constructor(private prisma: PrismaService) {}
  async findAll(
    userId: string,
    studentId?: string,
    status?: string,
    method?: string,
    startDate?: string,
    endDate?: string,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return [];

    const where: Prisma.paymentsWhereInput = {
      tenant_id: user.tenant_id,
      deleted_at: null,
    };
    if (studentId) where.student_id = studentId;
    if (status) where.status = csv(status);
    if (method) where.payment_method = csv(method);
    const createdAt = buildCreatedAtRange(startDate, endDate);
    if (createdAt) where.created_at = createdAt;

    return this.prisma.payments.findMany({
      where,
      take: 100,
      orderBy: { created_at: 'desc' },
      include: { students: { select: STUDENT_SUMMARY_SELECT }, invoices: true },
    });
  }

  /** Payments recorded against one invoice. */
  async findByInvoice(userId: string, invoiceId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return [];
    return this.prisma.payments.findMany({
      where: {
        tenant_id: user.tenant_id,
        invoice_id: invoiceId,
        deleted_at: null,
      },
      take: 100,
      orderBy: { created_at: 'desc' },
    });
  }

  /** Payments across a set of invoice ids (reconciliation / fee summaries). */
  async findByInvoiceIds(
    userId: string,
    invoiceIds: string[],
    userRoles: string[] = [],
  ) {
    const ids = [...new Set(invoiceIds.filter(Boolean))];
    if (ids.length === 0) return [];
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return [];

    const where: Prisma.paymentsWhereInput = {
      tenant_id: user.tenant_id,
      invoice_id: { in: ids },
      deleted_at: null,
    };

    // IDOR guard: parent/student-only callers see only own/child students; staff get the full tenant set.
    const studentIds = await resolveAccessibleStudentIds(
      this.prisma,
      userId,
      user.tenant_id,
      userRoles,
    );
    if (studentIds !== null) {
      if (studentIds.length === 0) return [];
      where.student_id = { in: studentIds };
    }

    return this.prisma.payments.findMany({
      where,
      take: 500,
      orderBy: { created_at: 'desc' },
      include: { invoices: { select: { invoice_number: true, notes: true } } },
    });
  }

  async findOne(userId: string, id: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return null;

    return this.prisma.payments.findFirst({
      where: { id, tenant_id: user.tenant_id, deleted_at: null },
      include: { students: { select: STUDENT_SUMMARY_SELECT }, invoices: true },
    });
  }

  async update(
    userId: string,
    id: string,
    data: Prisma.paymentsUncheckedUpdateInput,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id)
      throw new ForbiddenException('User does not have a tenant assigned');
    const tenantId = user.tenant_id;
    await normalizePaymentDateFieldForWrite(this.prisma, tenantId, data);
    // R6-20: re-credit linked invoice on amount/status/invoice_id change.
    return this.prisma.$transaction((tx) =>
      applyPaymentUpdate(tx, tenantId, id, data),
    );
  }

  async findRecent(userId: string, limit: number) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return [];

    return this.prisma.payments.findMany({
      where: { tenant_id: user.tenant_id, deleted_at: null },
      take: Math.min(Math.max(Number(limit) || 10, 1), 100), // R9-17 clamp 1..100
      orderBy: { created_at: 'desc' },
      include: {
        students: {
          select: { first_name: true, last_name: true, admission_number: true },
        },
        invoices: { select: { invoice_number: true } },
      },
    });
  }

  async findUnmatched(userId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return [];

    // Unmatched = settled, unlinked money (completed + invoice_id null); Match sets invoice_id → row leaves list, enters getHistory.
    return this.prisma.payments.findMany({
      where: {
        tenant_id: user.tenant_id,
        status: 'completed',
        invoice_id: null,
        deleted_at: null,
      },
      take: 100,
      include: {
        students: {
          select: { first_name: true, last_name: true, admission_number: true },
        },
      },
      orderBy: { payment_date: 'desc' },
    });
  }

  getPaymentsByMethod(userId: string, startDate?: string, endDate?: string) {
    return paymentsByMethod(this.prisma, userId, startDate, endDate);
  }

  verifyReceiptUniqueness(receipt: string, tenantId: string): Promise<boolean> {
    return verifyReceiptUniqueness(this.prisma, receipt, tenantId);
  }
}
