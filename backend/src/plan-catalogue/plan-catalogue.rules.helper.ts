import { BadRequestException } from '@nestjs/common';
import type {
  CreatePlanPricingRuleDto,
  PlanParameterTierDto,
} from './dto/plan-catalogue.dto';

/** PLC-3: tiers are whole ranges that never overlap. */
export function assertTiers(tiers: PlanParameterTierDto[]): void {
  const sorted = [...tiers].sort((a, b) => a.min - b.min);
  if (sorted.some((t, i) => t.max < t.min || t.min <= sorted[i - 1]?.max))
    throw new BadRequestException('PLAN_TIERS_OVERLAP');
}

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
const within = (value: unknown, min: number, max: number): boolean =>
  typeof value === 'number' && value >= min && value <= max;
const onlyKeys = (value: unknown, keys: string[]): boolean =>
  Object.keys(record(value)).sort().join() === [...keys].sort().join();

/** The shapes the plan builder reads; anything else is refused. */
export function assertRuleConfig(dto: CreatePlanPricingRuleDto): void {
  const { config } = dto;
  let valid: boolean;
  if (dto.rule_type === 'annual_prepay') {
    valid =
      onlyKeys(config, ['discount_pct']) && within(config.discount_pct, 0, 100);
  } else if (dto.rule_type === 'institution_multiplier') {
    const values = Object.values(config);
    valid = values.length > 0 && values.every((v) => within(v, 0, 10));
  } else {
    const tiers = config.tiers;
    valid =
      onlyKeys(config, ['tiers']) &&
      Array.isArray(tiers) &&
      tiers.length > 0 &&
      tiers.length <= 50 &&
      tiers.every(
        (tier: unknown) =>
          onlyKeys(tier, ['min_schools', 'max_schools', 'discount_pct']) &&
          within(record(tier).min_schools, 1, 1_000_000) &&
          within(record(tier).max_schools, 1, 1_000_000) &&
          within(record(tier).discount_pct, 0, 100),
      );
  }
  if (!valid) throw new BadRequestException('PLAN_RULE_CONFIG_INVALID');
}
