import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

/**
 * BoardingCateringService — backs the Catering Dashboard (/catering/dashboard)
 * via /boarding/catering/{stats,meal-plans,inventory} (R5-03). The backing
 * tables (meal_plans, kitchen_inventory, food_orders) are created by
 * supabase/migrations/20260612010000_catering_dashboard.sql (owner-applied) and
 * are not yet in the Prisma schema, so these reads use parameterized $queryRaw.
 * tenant_id is always supplied by the controller from the JWT and bound as a
 * query parameter (never string-concatenated). Every query is tenant-scoped and
 * row-bounded.
 */
@Injectable()
export class BoardingCateringService {
  constructor(private readonly prisma: PrismaService) {}

  async getStats(tenantId: string) {
    // meal_plans.date is @db.Date. SQL CURRENT_DATE resolves to the Postgres
    // session day (UTC on Supabase), so an east-of-UTC tenant near local
    // midnight would count the wrong calendar day's meals. Bind the
    // tenant-LOCAL day instead (same fix class as resolveTenantLocalDate reads).
    const today = await resolveTenantLocalDate(this.prisma, tenantId);
    const [meals] = await this.prisma.$queryRaw<
      Array<{
        daily_meals: bigint;
        scheduled_meals: bigint;
        low_stock: bigint;
        pending_orders: bigint;
      }>
    >(Prisma.sql`
      SELECT
        (SELECT count(*) FROM public.meal_plans
           WHERE tenant_id = ${tenantId}::uuid AND date = ${today}::date) AS daily_meals,
        (SELECT count(*) FROM public.meal_plans
           WHERE tenant_id = ${tenantId}::uuid AND date >= ${today}::date) AS scheduled_meals,
        (SELECT count(*) FROM public.kitchen_inventory
           WHERE tenant_id = ${tenantId}::uuid
             AND quantity <= COALESCE(reorder_level, 0)) AS low_stock,
        (SELECT count(*) FROM public.food_orders
           WHERE tenant_id = ${tenantId}::uuid AND status = 'pending') AS pending_orders
    `);
    return {
      dailyMeals: Number(meals?.daily_meals ?? 0),
      scheduledMeals: Number(meals?.scheduled_meals ?? 0),
      lowStock: Number(meals?.low_stock ?? 0),
      pendingOrders: Number(meals?.pending_orders ?? 0),
    };
  }

  async listMealPlans(tenantId: string, limit = 14) {
    const take = Math.min(Math.max(limit, 1), 100);
    return this.prisma.$queryRaw(Prisma.sql`
      SELECT * FROM public.meal_plans
      WHERE tenant_id = ${tenantId}::uuid
      ORDER BY date DESC
      LIMIT ${take}
    `);
  }

  async createMealPlan(
    tenantId: string,
    data: {
      date: string;
      meal_type: string;
      main_course: string;
      sides?: string;
      dessert?: string;
    },
  ) {
    const [row] = await this.prisma.$queryRaw<Array<Record<string, unknown>>>(
      Prisma.sql`
        INSERT INTO public.meal_plans
          (tenant_id, date, meal_type, main_course, sides, dessert)
        VALUES
          (${tenantId}::uuid, ${data.date}::date, ${data.meal_type},
           ${data.main_course}, ${data.sides ?? null}, ${data.dessert ?? null})
        ON CONFLICT (tenant_id, date, meal_type) DO NOTHING
        RETURNING *
      `,
    );
    if (!row) {
      throw new ConflictException(
        'A meal plan already exists for this date and meal type',
      );
    }
    return row;
  }

  async listInventory(tenantId: string) {
    return this.prisma.$queryRaw(Prisma.sql`
      SELECT * FROM public.kitchen_inventory
      WHERE tenant_id = ${tenantId}::uuid
      ORDER BY name ASC
      LIMIT 500
    `);
  }

  /**
   * Aggregate per-student dietary requirements for the tenant. Sources the real
   * `medical_records.special_dietary_requirements` free-text flag, scoped to the
   * tenant and to non-deleted students only, grouped + counted. No fabricated
   * data — an empty result is an honest empty state on the dashboard.
   */
  async listDietaryRequirements(tenantId: string) {
    const rows = await this.prisma.$queryRaw<
      Array<{ type: string; count: bigint }>
    >(Prisma.sql`
      SELECT
        btrim(mr.special_dietary_requirements) AS type,
        count(*) AS count
      FROM public.medical_records mr
      JOIN public.students s
        ON s.id = mr.student_id
       AND s.tenant_id = ${tenantId}::uuid
       AND s.deleted_at IS NULL
      WHERE mr.tenant_id = ${tenantId}::uuid
        AND mr.special_dietary_requirements IS NOT NULL
        AND btrim(mr.special_dietary_requirements) <> ''
      GROUP BY btrim(mr.special_dietary_requirements)
      ORDER BY count DESC, type ASC
      LIMIT 100
    `);
    return rows.map((r) => ({ type: r.type, count: Number(r.count) }));
  }
}
