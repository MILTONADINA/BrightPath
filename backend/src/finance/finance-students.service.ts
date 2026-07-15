import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

// Statuses excluded from a student's totalInvoiced: voided (written-off) and
// not-yet-obligation (draft) invoices must not inflate the outstanding balance.
const NON_OWING_STATUSES = ['cancelled', 'refunded', 'draft'];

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
    // R18: totalPaid/totalInvoiced both come from the INVOICE LEDGER over the
    // owing set (status notIn NON_OWING), so outstanding = Σtotal − Σamount_paid
    // matches every other balance view (invoiceRemainingBalance / getSummaryStats).
    // The prior totalPaid = Σ(payments status:'completed') diverged after a refund:
    // the manual path decrements invoice.amount_paid but leaves the payment
    // 'completed', so the statement showed 0 owed when the student owed again.
    // UNBOUNDED aggregate (not the 100-row display reduce) so >100 invoices aren't
    // silently truncated.
    const owingWhere = { ...where, status: { notIn: NON_OWING_STATUSES } };
    const [invoices, payments, ledgerAgg] = await Promise.all([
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
        where: owingWhere,
        _sum: { total_amount: true, amount_paid: true },
      }),
    ]);
    const totalInvoiced = Number(ledgerAgg._sum.total_amount ?? 0);
    const totalPaid = Number(ledgerAgg._sum.amount_paid ?? 0);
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
