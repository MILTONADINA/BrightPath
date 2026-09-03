import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../common/pending-schema.helper';
import {
  boardingNullableOrganizationScopeSql,
  boardingOrganizationScopeSql,
  boardingWriteOrganizationId,
  TENANT_WIDE_BOARDING_SCOPE,
} from './boarding-organization-scope.helper';
import { effectiveMealPlansSql } from './boarding-effective-meal-plans.sql';

@Injectable()
export class BoardingCateringService {
  constructor(private readonly prisma: PrismaService) {}

  async getStats(
    tenantId: string,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    const today = await resolveTenantLocalDate(this.prisma, tenantId);
    const inventoryScope = boardingNullableOrganizationScopeSql(
      Prisma.sql`organization_id`,
      scope,
    );
    const orderScope = boardingNullableOrganizationScopeSql(
      Prisma.sql`organization_id`,
      scope,
    );
    const [meals] = await requireAppliedSchema(
      'Boarding catering organization scope',
      PENDING_MIGRATION.BOARDING_ORGANIZATION_OWNERSHIP,
      () => {
        const effectiveMealPlans = effectiveMealPlansSql(
          tenantId,
          scope,
          Prisma.sql`public.meal_plan_school_overrides`,
        );
        return this.prisma.$queryRaw<
          Array<{
            daily_meals: bigint;
            scheduled_meals: bigint;
            low_stock: bigint;
            pending_orders: bigint;
          }>
        >(Prisma.sql`
      SELECT
        (SELECT count(*) FROM (${effectiveMealPlans}) effective_meal_plans
           WHERE date = ${today}::date) AS daily_meals,
        (SELECT count(*) FROM (${effectiveMealPlans}) effective_meal_plans
           WHERE date >= ${today}::date) AS scheduled_meals,
        (SELECT count(*) FROM public.kitchen_inventory
           WHERE tenant_id = ${tenantId}::uuid
             AND quantity <= COALESCE(reorder_level, 0)
             ${inventoryScope}) AS low_stock,
        (SELECT count(*) FROM public.food_orders
           WHERE tenant_id = ${tenantId}::uuid AND status = 'pending'
             ${orderScope}) AS pending_orders
    `);
      },
    );
    return {
      dailyMeals: Number(meals?.daily_meals ?? 0),
      scheduledMeals: Number(meals?.scheduled_meals ?? 0),
      lowStock: Number(meals?.low_stock ?? 0),
      pendingOrders: Number(meals?.pending_orders ?? 0),
    };
  }

  async listMealPlans(
    tenantId: string,
    limit = 14,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    const take = Math.min(Math.max(limit, 1), 100);
    return requireAppliedSchema(
      'Boarding catering organization scope',
      PENDING_MIGRATION.BOARDING_ORGANIZATION_OWNERSHIP,
      () => {
        const effectiveMealPlans = effectiveMealPlansSql(
          tenantId,
          scope,
          Prisma.sql`public.meal_plan_school_overrides`,
        );
        return this.prisma.$queryRaw(Prisma.sql`
      SELECT meal.*, organization.name AS organization_name
      FROM (${effectiveMealPlans}) meal
      LEFT JOIN public.organizations organization
        ON organization.id = meal.effective_organization_id
       AND organization.tenant_id = meal.tenant_id
      ORDER BY meal.date DESC, meal.meal_type ASC,
        meal.effective_organization_id NULLS FIRST
      LIMIT ${take}
    `);
      },
    );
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
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    const organizationId = boardingWriteOrganizationId(scope);
    const [row] = await requireAppliedSchema(
      'Boarding catering organization scope',
      PENDING_MIGRATION.BOARDING_ORGANIZATION_OWNERSHIP,
      () => {
        const targetTable = organizationId
          ? Prisma.sql`public.meal_plan_school_overrides`
          : Prisma.sql`public.meal_plans`;
        return this.prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
        INSERT INTO ${targetTable}
          (tenant_id, organization_id, date, meal_type, main_course, sides, dessert)
        VALUES
          (${tenantId}::uuid, ${organizationId}::uuid, ${data.date}::date, ${data.meal_type},
           ${data.main_course}, ${data.sides ?? null}, ${data.dessert ?? null})
        ON CONFLICT DO NOTHING
        RETURNING *, organization_id AS effective_organization_id,
          (organization_id IS NULL) AS is_global_default
      `);
      },
    );
    if (!row) {
      throw new ConflictException(
        'A meal plan already exists for this date and meal type',
      );
    }
    return row;
  }

  async listInventory(
    tenantId: string,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    const organizationScope = boardingNullableOrganizationScopeSql(
      Prisma.sql`organization_id`,
      scope,
    );
    return requireAppliedSchema(
      'Boarding catering organization scope',
      PENDING_MIGRATION.BOARDING_ORGANIZATION_OWNERSHIP,
      () =>
        this.prisma.$queryRaw(Prisma.sql`
      SELECT * FROM public.kitchen_inventory
      WHERE tenant_id = ${tenantId}::uuid
        ${organizationScope}
      ORDER BY name ASC
      LIMIT 500
    `),
    );
  }

  /** Aggregate real dietary requirements from live, scoped students. */
  async listDietaryRequirements(
    tenantId: string,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    const organizationScope = boardingOrganizationScopeSql(
      Prisma.sql`s.organization_id`,
      scope,
    );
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
        ${organizationScope}
        AND mr.special_dietary_requirements IS NOT NULL
        AND btrim(mr.special_dietary_requirements) <> ''
      GROUP BY btrim(mr.special_dietary_requirements)
      ORDER BY count DESC, type ASC
      LIMIT 100
    `);
    return rows.map((r) => ({ type: r.type, count: Number(r.count) }));
  }
}
