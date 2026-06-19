import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Finance-facing student lookups + per-student statement, in the shapes the
 * portal's fee screens consume. Tenant is resolved from the caller (userId →
 * profiles.tenant_id), never trusted from the request.
 */
@Injectable()
export class FinanceStudentsService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /** Basic students list for invoice-creation dropdowns (StudentBasicInfo[]). */
  async listBasic(userId: string) {
    const t = await this.tenant(userId);
    if (!t) return [];
    const rows = await this.prisma.students.findMany({
      where: { tenant_id: t, deleted_at: null },
      select: {
        id: true,
        admission_number: true,
        first_name: true,
        last_name: true,
        profiles: { select: { full_name: true } },
      },
      orderBy: [{ last_name: 'asc' }, { first_name: 'asc' }],
      take: 2000,
    });
    return rows.map((r) => ({
      id: r.id,
      admission_number: r.admission_number,
      profiles: {
        full_name: r.profiles?.full_name ?? `${r.first_name} ${r.last_name}`,
      },
    }));
  }

  /** Students with contact details for statement generation. */
  async listForStatements(userId: string) {
    const t = await this.tenant(userId);
    if (!t) return [];
    const rows = await this.prisma.students.findMany({
      where: { tenant_id: t, deleted_at: null },
      select: {
        id: true,
        admission_number: true,
        first_name: true,
        last_name: true,
        profiles: { select: { full_name: true, email: true, school_id: true } },
      },
      orderBy: [{ last_name: 'asc' }, { first_name: 'asc' }],
      take: 2000,
    });
    return rows.map((r) => ({
      id: r.id,
      admission_number: r.admission_number,
      profiles: {
        full_name: r.profiles?.full_name ?? `${r.first_name} ${r.last_name}`,
        email: r.profiles?.email ?? '',
        school_id: r.profiles?.school_id ?? null,
      },
    }));
  }

  /** Search students by name / admission number for fee lookup. */
  async search(userId: string, q: string, limit = 10) {
    const t = await this.tenant(userId);
    if (!t || !q.trim()) return [];
    const ci = { contains: q.trim(), mode: 'insensitive' as const };
    const rows = await this.prisma.students.findMany({
      where: {
        tenant_id: t,
        deleted_at: null,
        OR: [{ first_name: ci }, { last_name: ci }, { admission_number: ci }],
      },
      select: {
        id: true,
        admission_number: true,
        first_name: true,
        last_name: true,
        profiles: { select: { id: true, full_name: true } },
      },
      take: Math.min(Math.max(limit, 1), 50),
    });
    return rows.map((r) => ({
      id: r.id,
      admission_number: r.admission_number,
      profiles: {
        id: r.profiles?.id ?? null,
        full_name: r.profiles?.full_name ?? `${r.first_name} ${r.last_name}`,
      },
    }));
  }

  /** The tenant that owns an invoice (scoped — null if not in the caller's tenant). */
  async getInvoiceTenant(userId: string, invoiceId: string) {
    const t = await this.tenant(userId);
    if (!t) return { tenant_id: null };
    const inv = await this.prisma.invoices.findFirst({
      where: { id: invoiceId, tenant_id: t, deleted_at: null },
      select: { tenant_id: true },
    });
    return { tenant_id: inv?.tenant_id ?? null };
  }

  /** Invoice with its student + profile (used to build receipt emails). */
  async getInvoiceStudentProfile(userId: string, invoiceId: string) {
    const t = await this.tenant(userId);
    if (!t) return null;
    return this.prisma.invoices.findFirst({
      where: { id: invoiceId, tenant_id: t, deleted_at: null },
      include: {
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
            profiles: { select: { full_name: true, email: true } },
          },
        },
      },
    });
  }

  /** Per-student statement: invoices + payments + collected/outstanding summary. */
  async getStatement(userId: string, studentId: string) {
    const t = await this.tenant(userId);
    const empty = {
      invoices: [] as unknown[],
      payments: [] as unknown[],
      summary: { totalInvoiced: 0, totalPaid: 0, totalOutstanding: 0 },
    };
    if (!t) return empty;
    const where: Prisma.invoicesWhereInput = {
      tenant_id: t,
      student_id: studentId,
      deleted_at: null,
    };
    // R9-06: totalPaid MUST count only settled money. The payments table holds
    // 'pending'/'initiated' rows (every M-Pesa/Stripe/MoMo initiation persists a
    // pending row before settlement) plus 'failed'/'refunded' rows; summing those
    // into totalPaid would understate the outstanding balance staff act on. So we
    // aggregate ONLY status:'completed' (mirroring finance-analytics.service.ts
    // mrr/paymentAnalytics) across ALL rows — the aggregate is unbounded, so the
    // 100-row display cap cannot silently truncate the collected total.
    // R62: totalInvoiced MUST mirror that — derive it from an UNBOUNDED invoices
    // aggregate (like invoices-query getStats), NOT a reduce over the 100-row
    // display array. A student with >100 lifetime invoices (fee-types x terms x
    // years) would otherwise sum only the 100 most-recent while totalPaid stays
    // full, understating (and possibly negating) totalOutstanding.
    const [invoices, payments, invoicedAgg, paidAgg] = await Promise.all([
      this.prisma.invoices.findMany({
        where,
        take: 100,
        orderBy: { issue_date: 'desc' },
      }),
      this.prisma.payments.findMany({
        where: { tenant_id: t, student_id: studentId, deleted_at: null },
        take: 100,
        orderBy: { created_at: 'desc' },
      }),
      this.prisma.invoices.aggregate({
        where,
        _sum: { total_amount: true },
      }),
      this.prisma.payments.aggregate({
        where: {
          tenant_id: t,
          student_id: studentId,
          status: 'completed',
          deleted_at: null,
        },
        _sum: { amount: true },
      }),
    ]);
    const totalInvoiced = Number(invoicedAgg._sum.total_amount ?? 0);
    const totalPaid = Number(paidAgg._sum.amount ?? 0);
    return {
      invoices,
      payments,
      summary: {
        totalInvoiced,
        totalPaid,
        totalOutstanding: totalInvoiced - totalPaid,
      },
    };
  }
}
