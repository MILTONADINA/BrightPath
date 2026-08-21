import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { netCompletedPaymentsByMethod } from '../finance/net-payment-analytics.helper';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';

// Tenant-scoped analytics extracted from StatsMetricsService for Q-10.
// These three methods all take a tenant id and run raw-SQL aggregates
// against the matching tenant's slice of attendance, payments, and
// grades data. Query failures are logged and rethrown so the HTTP layer can
// distinguish an unavailable metric from a verified empty tenant dataset.

@Injectable()
export class StatsTenantAnalyticsService {
  private readonly logger = new Logger(StatsTenantAnalyticsService.name);

  constructor(private prisma: PrismaService) {}

  async getAttendanceByClass(tenantId: string) {
    try {
      // attendance_records.class_id FKs `classes` (there is no class_section_id
      // column on attendance_records) — joining class_sections.id threw
      // "column ar.class_section_id does not exist", was swallowed by the catch,
      // and the widget was permanently empty. Aggregate over classes instead.
      const records = await this.prisma.$queryRaw<
        Array<{
          class_id: string;
          name: string;
          present: bigint;
          total: bigint;
        }>
      >`
        SELECT c.id as class_id, c.name,
          COUNT(CASE WHEN ae.status = 'present' THEN 1 END) as present,
          COUNT(ae.id) as total
        FROM classes c
        LEFT JOIN attendance_records ar ON ar.class_id = c.id
        LEFT JOIN attendance_entries ae ON ae.attendance_record_id = ar.id
        WHERE c.tenant_id = ${tenantId}::uuid
        GROUP BY c.id, c.name ORDER BY c.name LIMIT 50
      `;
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

  async getRevenueByPaymentMethod(tenantId: string) {
    try {
      // Narrowed to the tenant's own unit: payments.currency defaults to KES,
      // so a tenant that switched denominations holds both, and adding them
      // together produces a per-method total in no currency at all.
      const results = await netCompletedPaymentsByMethod(this.prisma, {
        tenantId,
        currency: await resolveTenantCurrency(this.prisma, tenantId),
      });
      const methods: Record<string, number> = {};
      [...results]
        .sort((a, b) => b.amount - a.amount)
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

  async getTopPerformers(tenantId: string) {
    try {
      const results = await this.prisma.$queryRaw<
        Array<{ student_id: string; full_name: string; avg_pct: number }>
      >`
        SELECT g.student_id, p.full_name, ROUND(AVG(g.percentage), 2) as avg_pct
        FROM grades g JOIN students s ON g.student_id = s.id JOIN profiles p ON s.profile_id = p.id
        WHERE g.tenant_id = ${tenantId}::uuid AND g.deleted_at IS NULL AND s.deleted_at IS NULL GROUP BY g.student_id, p.full_name ORDER BY avg_pct DESC LIMIT 10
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
