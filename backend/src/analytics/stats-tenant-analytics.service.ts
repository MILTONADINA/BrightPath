import {
  effectiveMarkSql,
  REGISTER_CORRECTIONS,
} from '../attendance/attendance-effective-mark.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  exactNetPaymentAmountString,
  netCompletedPaymentsByMethod,
} from '../finance/net-payment-analytics.helper';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';
import {
  AnalyticsAccessContext,
  analyticsOrganizationSql,
} from './analytics-access-scope.helper';
import { NET_PAYMENT_AMOUNT_SQL } from '../finance/net-payment-amount-sql.helper';
import { sameCurrencySql } from '../finance/finance-analytics-scope.helper';

// Tenant-scoped analytics extracted from StatsMetricsService for Q-10.
// These three methods all take a tenant id and run raw-SQL aggregates
// against the matching tenant's slice of attendance, payments, and
// grades data. Query failures are logged and rethrown so the HTTP layer can
// distinguish an unavailable metric from a verified empty tenant dataset.

@Injectable()
export class StatsTenantAnalyticsService {
  private readonly logger = new Logger(StatsTenantAnalyticsService.name);

  constructor(private prisma: PrismaService) {}

  async getAttendanceByClass(
    tenantId: string,
    context?: AnalyticsAccessContext,
  ) {
    try {
      // attendance_records.class_id FKs `classes` (there is no class_section_id
      // column on attendance_records) — joining class_sections.id threw
      // "column ar.class_section_id does not exist", was swallowed by the catch,
      // and the widget was permanently empty. Aggregate over classes instead.
      const organizationFilter = context
        ? analyticsOrganizationSql(
            context.organizationScope,
            'c.organization_id',
          )
        : Prisma.empty;
      const records = await requireAppliedSchema(
        ...REGISTER_CORRECTIONS,
        () =>
          this.prisma.$queryRaw<
            Array<{
              class_id: string;
              name: string;
              present: bigint;
              total: bigint;
            }>
          >`
            SELECT c.id as class_id, c.name,
              COUNT(CASE WHEN ${effectiveMarkSql('ae')} = 'present' THEN 1 END) as present,
              COUNT(ae.id) as total
            FROM classes c
            LEFT JOIN attendance_records ar
              ON ar.class_id = c.id
             AND ar.tenant_id = c.tenant_id
            LEFT JOIN attendance_entries ae
              ON ae.attendance_record_id = ar.id
             AND ae.tenant_id = ar.tenant_id
            WHERE c.tenant_id = ${tenantId}::uuid
              ${organizationFilter}
            GROUP BY c.id, c.name ORDER BY c.name LIMIT 50
          `,
      );
      return records.map((r) => ({
        classId: r.class_id,
        className: r.name,
        presentCount: Number(r.present),
        totalCount: Number(r.total),
        rate:
          Number(r.total) > 0
            ? Math.round((Number(r.present) / Number(r.total)) * 100)
            : 0,
      }));
    } catch (error) {
      this.logger.error(
        'getAttendanceByClass failed',
        error instanceof Error ? error.message : error,
      );
      throw error;
    }
  }

  async getRevenueByPaymentMethod(
    tenantId: string,
    context?: AnalyticsAccessContext,
  ) {
    try {
      // Narrowed to the tenant's own unit: payments.currency defaults to KES,
      // so a tenant that switched denominations holds both, and adding them
      // together produces a per-method total in no currency at all.
      const currency = await resolveTenantCurrency(this.prisma, tenantId);
      const results = context
        ? await this.prisma.$queryRaw<
            Array<{ method: string | null; amount: unknown; count: number }>
          >(Prisma.sql`
            SELECT p.payment_method AS method,
                   COALESCE(SUM(${NET_PAYMENT_AMOUNT_SQL}), 0) AS amount,
                   COUNT(*)::int AS count
            FROM payments p
            JOIN students s
              ON s.id = p.student_id AND s.tenant_id = p.tenant_id
            WHERE p.tenant_id = ${tenantId}::uuid
              AND p.status = 'completed'
              AND p.deleted_at IS NULL
              ${sameCurrencySql('p', currency)}
              ${analyticsOrganizationSql(
                context.organizationScope,
                's.organization_id',
              )}
            GROUP BY p.payment_method
          `)
        : await netCompletedPaymentsByMethod(this.prisma, {
            tenantId,
            currency,
          });
      const normalized = results.map((row) => ({
        method: row.method,
        amount: exactNetPaymentAmountString(row.amount),
      }));
      const methods: Record<string, string> = {};
      normalized
        .sort((a, b) => new Prisma.Decimal(b.amount).comparedTo(a.amount))
        .forEach((r) => {
          methods[r.method ?? 'unknown'] = r.amount;
        });
      return methods;
    } catch (error) {
      this.logger.error(
        'getRevenueByPaymentMethod failed',
        error instanceof Error ? error.message : error,
      );
      throw error;
    }
  }

  async getTopPerformers(tenantId: string, context?: AnalyticsAccessContext) {
    try {
      const organizationFilter = context
        ? analyticsOrganizationSql(
            context.organizationScope,
            's.organization_id',
          )
        : Prisma.empty;
      const results = await this.prisma.$queryRaw<
        Array<{ student_id: string; full_name: string; avg_pct: number }>
      >`
        SELECT g.student_id, p.full_name, ROUND(AVG(g.percentage), 2) as avg_pct
        FROM grades g
        JOIN students s ON g.student_id = s.id AND s.tenant_id = g.tenant_id
        JOIN profiles p ON s.profile_id = p.id AND p.tenant_id = g.tenant_id
        WHERE g.tenant_id = ${tenantId}::uuid
          AND g.deleted_at IS NULL AND s.deleted_at IS NULL
          ${organizationFilter}
        GROUP BY g.student_id, p.full_name ORDER BY avg_pct DESC LIMIT 10
      `;
      return results.map((r) => ({
        studentId: r.student_id,
        name: r.full_name,
        averageScore: Number(r.avg_pct),
      }));
    } catch (error) {
      this.logger.error(
        'getTopPerformers failed',
        error instanceof Error ? error.message : error,
      );
      throw error;
    }
  }
}
