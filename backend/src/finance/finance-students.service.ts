import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { getStudentStatementPage } from './finance-student-statement.helper';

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
  async listForStatements(userId: string, page = 1, limit = 100) {
    const t = await this.tenant(userId);
    if (!t)
      return { data: [], meta: { total: 0, page, limit, hasMore: false } };
    const where = { tenant_id: t, deleted_at: null };
    const [rows, total] = await Promise.all([
      this.prisma.students.findMany({
        where,
        select: {
          id: true,
          admission_number: true,
          first_name: true,
          last_name: true,
          profiles: {
            select: { full_name: true, email: true, school_id: true },
          },
        },
        orderBy: [{ last_name: 'asc' }, { first_name: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.students.count({ where }),
    ]);
    const data = rows.map((r) => ({
      id: r.id,
      admission_number: r.admission_number,
      profiles: {
        full_name: r.profiles?.full_name ?? `${r.first_name} ${r.last_name}`,
        email: r.profiles?.email ?? '',
        school_id: r.profiles?.school_id ?? null,
      },
    }));
    return {
      data,
      meta: { total, page, limit, hasMore: page * limit < total },
    };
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
  async getStatement(userId: string, studentId: string, page = 1, limit = 100) {
    return getStudentStatementPage(
      this.prisma,
      await this.tenant(userId),
      studentId,
      page,
      limit,
    );
  }
}
