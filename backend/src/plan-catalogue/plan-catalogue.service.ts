import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type {
  CreatePlanAddonDto,
  CreatePlanFeatureDto,
  CreatePlanParameterDto,
  CreatePlanPricingRuleDto,
  PlanCatalogueEntryDto,
  PlanCatalogueKind,
  PlanCataloguePageDto,
} from './dto/plan-catalogue.dto';
import { assertRuleConfig, assertTiers } from './plan-catalogue.rules.helper';
import { catalogueTable } from './plan-catalogue.tables.helper';
import {
  addonView,
  featureView,
  parameterView,
  ruleView,
  sameContent,
} from './plan-catalogue.view.helper';

/**
 * Feature 93 PLC-2 and PLC-3. Entries are created inactive, never edited and
 * never deleted. The tables are global, so `audit_logs` (tenant required) has
 * no sink for them: each change is written to the service log.
 */
@Injectable()
export class PlanCatalogueService {
  private readonly logger = new Logger(PlanCatalogueService.name);

  constructor(private readonly prisma: PrismaService) {}

  createFeature(dto: CreatePlanFeatureDto, by: string) {
    const data = {
      id: dto.id,
      key: dto.key,
      name: dto.name,
      description: dto.description ?? null,
      category: dto.category ?? null,
      base_price: new Prisma.Decimal(dto.base_price),
      is_active: false,
    };
    return this.create('features', by, featureView(data), () =>
      this.prisma.plan_feature_catalog.create({ data }),
    );
  }

  createParameter(dto: CreatePlanParameterDto, by: string) {
    assertTiers(dto.pricing_tiers);
    const tiers = dto.pricing_tiers.map((t) => ({
      min: t.min,
      max: t.max,
      price_per_unit: t.price_per_unit,
    }));
    const data = {
      id: dto.id,
      key: dto.key,
      name: dto.name,
      unit: dto.unit ?? null,
      pricing_tiers: tiers,
      is_active: false,
    };
    return this.create('parameters', by, parameterView(data), () =>
      this.prisma.plan_parameter_catalog.create({ data }),
    );
  }

  createAddon(dto: CreatePlanAddonDto, by: string) {
    const data = {
      id: dto.id,
      key: dto.key,
      name: dto.name,
      description: dto.description ?? null,
      price: new Prisma.Decimal(dto.price),
      is_active: false,
    };
    return this.create('addons', by, addonView(data), () =>
      this.prisma.plan_addon_catalog.create({ data }),
    );
  }

  createPricingRule(dto: CreatePlanPricingRuleDto, by: string) {
    assertRuleConfig(dto);
    const data = {
      id: dto.id,
      rule_type: dto.rule_type,
      config: dto.config as Prisma.InputJsonObject,
      is_active: false,
    };
    const wanted = ruleView({
      ...data,
      config: data.config as Prisma.JsonValue,
    });
    return this.create('pricing-rules', by, wanted, () =>
      this.prisma.plan_pricing_rules.create({ data }),
    );
  }

  async list(
    kind: PlanCatalogueKind,
    limit = 25,
    after?: string,
  ): Promise<PlanCataloguePageDto> {
    const rows = await catalogueTable(this.prisma, kind).page(limit + 1, after);
    const items = rows.slice(0, limit);
    return {
      pagination: 'LIVE_KEYSET',
      items,
      next_after: rows.length > limit ? items[items.length - 1].id : null,
    };
  }

  async setActive(
    kind: PlanCatalogueKind,
    id: string,
    active: boolean,
    by: string,
  ): Promise<PlanCatalogueEntryDto> {
    const entry = await this.prisma.$transaction(async (tx) => {
      const table = catalogueTable(tx, kind);
      const found = await table.find(id);
      if (!found) throw new NotFoundException('Plan catalogue entry not found');
      if (active && kind === 'pricing-rules') {
        // PLC-2: the builder reads the first rule of a type, so only one is on.
        await tx.$executeRaw(
          Prisma.sql`SELECT pg_advisory_xact_lock(hashtext(${`plan-rule:${found.rule_type}`}))`,
        );
        const other = await tx.plan_pricing_rules.findFirst({
          where: {
            rule_type: found.rule_type,
            is_active: true,
            id: { not: id },
          },
          select: { id: true },
        });
        if (other) throw new ConflictException('PLAN_RULE_TYPE_ALREADY_ACTIVE');
      }
      await table.setActive(id, active);
      return { ...found, is_active: active };
    });
    this.logger.log(
      `${active ? 'activated' : 'retired'} ${kind} ${id} by ${by}`,
    );
    return entry;
  }

  /** A repeat with the same content answers the stored entry. */
  private async create(
    kind: PlanCatalogueKind,
    by: string,
    wanted: PlanCatalogueEntryDto,
    write: () => Promise<unknown>,
  ): Promise<PlanCatalogueEntryDto> {
    try {
      await write();
    } catch (error) {
      if (
        !(error instanceof Prisma.PrismaClientKnownRequestError) ||
        error.code !== 'P2002'
      )
        throw error;
      const stored = await catalogueTable(this.prisma, kind).find(wanted.id);
      if (!stored || !sameContent(stored, wanted))
        throw new ConflictException('PLAN_ENTRY_CONFLICT');
      return stored;
    }
    this.logger.log(`created ${kind} ${wanted.id} by ${by}`);
    return wanted;
  }
}
