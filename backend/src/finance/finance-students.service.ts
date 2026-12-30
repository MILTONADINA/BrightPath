import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  getStudentStatementSnapshot,
  type StatementSnapshotOptions,
} from './finance-student-statement.helper';
import {
  getGrantedStudentStatement,
  listGrantedStatementStudents,
} from './finance-student-statement-access.helper';
import type { FinanceStudentPaginationQueryDto } from './dto/finance-student-pagination-query.dto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  invoiceOrganizationWhere,
  studentOrganizationWhere,
} from './finance-organization-scope.helper';
import {
  listBasicStudents,
  type BasicStudentPageRequest,
} from './finance-basic-students.helper';
import { Prisma } from '@prisma/client';
import { readFinanceCohortSnapshot } from './finance-relation-integrity-preflight.helper';
import { projectInvoiceLedgerMoney } from './invoice-ledger-projection.helper';

/**
 * Finance-facing student lookups + per-student statement, in the shapes the
 * portal's fee screens consume. Grant-only statement reads use the authenticated
 * tenant; other lookups resolve it from the caller's profile, never a client claim.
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
  listBasic(
    userId: string,
    actorScope?: ActorOrganizationScope,
    request?: BasicStudentPageRequest,
  ) {
    return listBasicStudents(this.prisma, userId, actorScope, request);
  }

  /** Students with contact details for statement generation. */
  listForStatements(
    tenantId: string,
    scope: ActorOrganizationScope,
    query: FinanceStudentPaginationQueryDto,
  ) {
    return listGrantedStatementStudents(this.prisma, tenantId, scope, query);
  }

  /** Staff statements use only the authenticated tenant and grant scope. */
  getGrantedStatement(
    tenantId: string,
    studentId: string,
    scope: ActorOrganizationScope,
  ) {
    return getGrantedStudentStatement(this.prisma, tenantId, studentId, scope);
  }

  /** Search students by name / admission number for fee lookup. */
  async search(
    userId: string,
    q: string,
    limit = 10,
    actorScope?: ActorOrganizationScope,
  ) {
    const t = await this.tenant(userId);
    if (!t || !q.trim()) return [];
    const ci = { contains: q.trim(), mode: 'insensitive' as const };
    const rows = await this.prisma.students.findMany({
      where: {
        tenant_id: t,
        deleted_at: null,
        ...studentOrganizationWhere(actorScope, t),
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
  async getInvoiceTenant(
    userId: string,
    invoiceId: string,
    actorScope?: ActorOrganizationScope,
  ) {
    const t = await this.tenant(userId);
    if (!t) return { tenant_id: null };
    const inv = await readFinanceCohortSnapshot(
      this.prisma,
      {
        tenantId: t,
        context: 'Invoice tenant lookup',
        actorScope,
        invoiceFilter: Prisma.sql`AND integrity_base_invoice.id = ${invoiceId}::uuid`,
      },
      (tx) =>
        tx.invoices.findFirst({
          where: {
            id: invoiceId,
            tenant_id: t,
            deleted_at: null,
            ...invoiceOrganizationWhere(actorScope, t),
          },
          select: { tenant_id: true },
        }),
    );
    return { tenant_id: inv?.tenant_id ?? null };
  }

  /** Invoice with its student + profile (used to build receipt emails). */
  async getInvoiceStudentProfile(
    userId: string,
    invoiceId: string,
    actorScope?: ActorOrganizationScope,
  ) {
    const t = await this.tenant(userId);
    if (!t) return null;
    return readFinanceCohortSnapshot(
      this.prisma,
      {
        tenantId: t,
        context: 'Invoice student profile',
        actorScope,
        invoiceFilter: Prisma.sql`AND integrity_base_invoice.id = ${invoiceId}::uuid`,
      },
      async (tx) => {
        const row = await tx.invoices.findFirst({
          where: {
            id: invoiceId,
            tenant_id: t,
            deleted_at: null,
            ...invoiceOrganizationWhere(actorScope, t),
          },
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
        if (!row) return null;
        return (await projectInvoiceLedgerMoney(tx, t, [row], actorScope))[0];
      },
    );
  }

  /** Per-student statement: invoices + payments + per-currency summary. */
  async getStatement(
    userId: string,
    studentId: string,
    actorScope?: ActorOrganizationScope,
    options?: StatementSnapshotOptions,
  ) {
    return getStudentStatementSnapshot(
      this.prisma,
      await this.tenant(userId),
      studentId,
      actorScope,
      options,
    );
  }
}
