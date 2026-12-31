import type { PrismaService } from '../prisma/prisma.service';
import type {
  PlanCatalogueEntryDto,
  PlanCatalogueKind,
} from './dto/plan-catalogue.dto';
import {
  addonView,
  featureView,
  parameterView,
  ruleView,
} from './plan-catalogue.view.helper';

export interface CatalogueTable {
  find(id: string): Promise<PlanCatalogueEntryDto | null>;
  page(take: number, after?: string): Promise<PlanCatalogueEntryDto[]>;
  setActive(id: string, active: boolean): Promise<void>;
}

const paging = (after?: string) => ({
  where: after ? { id: { gt: after } } : {},
  orderBy: { id: 'asc' as const },
});

/** The four global catalogues (no tenant column) behind one shape. */
export function catalogueTable(
  prisma: Pick<
    PrismaService,
    | 'plan_feature_catalog'
    | 'plan_parameter_catalog'
    | 'plan_addon_catalog'
    | 'plan_pricing_rules'
  >,
  kind: PlanCatalogueKind,
): CatalogueTable {
  switch (kind) {
    case 'features': {
      const t = prisma.plan_feature_catalog;
      return {
        find: async (id) => {
          const row = await t.findFirst({ where: { id } });
          return row && featureView(row);
        },
        page: async (take, after) =>
          (await t.findMany({ ...paging(after), take })).map(featureView),
        setActive: async (id, is_active) => {
          await t.updateMany({ where: { id }, data: { is_active } });
        },
      };
    }
    case 'parameters': {
      const t = prisma.plan_parameter_catalog;
      return {
        find: async (id) => {
          const row = await t.findFirst({ where: { id } });
          return row && parameterView(row);
        },
        page: async (take, after) =>
          (await t.findMany({ ...paging(after), take })).map(parameterView),
        setActive: async (id, is_active) => {
          await t.updateMany({ where: { id }, data: { is_active } });
        },
      };
    }
    case 'addons': {
      const t = prisma.plan_addon_catalog;
      return {
        find: async (id) => {
          const row = await t.findFirst({ where: { id } });
          return row && addonView(row);
        },
        page: async (take, after) =>
          (await t.findMany({ ...paging(after), take })).map(addonView),
        setActive: async (id, is_active) => {
          await t.updateMany({ where: { id }, data: { is_active } });
        },
      };
    }
    case 'pricing-rules': {
      const t = prisma.plan_pricing_rules;
      return {
        find: async (id) => {
          const row = await t.findFirst({ where: { id } });
          return row && ruleView(row);
        },
        page: async (take, after) =>
          (await t.findMany({ ...paging(after), take })).map(ruleView),
        setActive: async (id, is_active) => {
          await t.updateMany({ where: { id }, data: { is_active } });
        },
      };
    }
  }
}
