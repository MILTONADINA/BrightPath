/**
 * Exact pricing calculation and validation for CustomPlanBuilder.
 *
 * Catalog money remains canonical decimal text. Every multiplication, sum,
 * discount, and comparison is performed through bigint minor-unit helpers;
 * components may format the resulting strings, but must not calculate with
 * presentation numbers.
 */
import {
  COUNTRIES,
  GROUP_BASE_PRICES,
  GROUP_FEATURE_PRICING,
  GROUP_PRICING,
  INSTITUTION_LEVEL_MULTIPLIERS,
  PRICING_VALIDATION,
  STANDALONE_BASE_PRICES,
  STANDALONE_FEATURE_PRICING,
  STANDALONE_PRICING,
} from "@/lib/pricing/constants";
import {
  compareExactMoney,
  discountExactMoneyByPercent,
  multiplyExactMoneyByDecimal,
  multiplyExactMoneyByInteger,
  sumExactMoney,
  toExactMoneyString,
} from "@/lib/exact-money";
import { formatExactMoneyForDisplay } from "@/lib/exact-money-display";

export interface PlanParameters {
  seats: number;
  storage: number;
  schools: number;
}

export interface OrgDetails {
  country: string;
  currency: string;
  level: string;
}

export interface PriceBreakdown {
  featureCost: string;
  capacityCost: string;
  levelMultiplier: string;
  subtotal: string;
  annualDiscount: string;
}

export interface PriceResult {
  monthly: string;
  annual: string;
  breakdown: PriceBreakdown;
}

export interface PriceValidation {
  valid: boolean;
  issues: string[];
}

export interface FeaturePrice {
  readonly name: string;
  readonly price: string;
  readonly included: boolean;
}

export interface CapacityPrice {
  readonly name: string;
  readonly basePrice: string;
  readonly pricePerUnit: string;
  readonly unit: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
}

type PricingTable = Readonly<Record<string, CapacityPrice>>;
type FeaturePricingTable = Readonly<Record<string, FeaturePrice>>;

const ANNUAL_DISCOUNT_PERCENT = "10";

function requireMoney(value: string | null, field: string): string {
  if (value === null) throw new Error(`Invalid exact pricing value: ${field}`);
  return value;
}

function requireCount(value: number, field: string, minimum = 0): number {
  if (!Number.isSafeInteger(value) || value < minimum) {
    throw new Error(`${field} must be a safe integer of at least ${minimum}`);
  }
  return value;
}

function capacityPrice(config: CapacityPrice, count: number, field: string): string {
  const safeCount = requireCount(count, field);
  const steps = Math.floor(safeCount / config.step); // justified: bounded dimensionless capacity quotient
  const variable = requireMoney(
    multiplyExactMoneyByInteger(config.pricePerUnit, steps),
    `${field} unit price`,
  );
  return sumExactMoney([config.basePrice, variable], `${field} capacity price`);
}

function exactMinimum(values: readonly string[], field: string): string {
  if (values.length === 0) throw new Error(`${field} catalog is empty`);
  return values.reduce((minimum, candidate) => {
    const comparison = compareExactMoney(candidate, minimum);
    if (comparison === null) throw new Error(`${field} catalog contains invalid money`);
    return comparison < 0 ? candidate : minimum;
  });
}

function isLessThan(left: string, right: string, field: string): boolean {
  const comparison = compareExactMoney(left, right);
  if (comparison === null) throw new Error(`Invalid exact pricing comparison: ${field}`);
  return comparison < 0;
}

function displayMoney(value: string): string {
  return formatExactMoneyForDisplay(value) ?? "unavailable";
}

export function getPricing(planType: "standalone" | "group"): PricingTable {
  return planType === "group" ? GROUP_PRICING : STANDALONE_PRICING;
}

export function getFeaturePricing(planType: "standalone" | "group"): FeaturePricingTable {
  return planType === "group" ? GROUP_FEATURE_PRICING : STANDALONE_FEATURE_PRICING;
}

export function getCurrency(country: string): string {
  return COUNTRIES.find(candidate => candidate.code === country)?.currency ?? "KES";
}

export function calculatePrice(
  planType: "standalone" | "group",
  features: Record<string, boolean>,
  parameters: PlanParameters,
  orgDetails: OrgDetails,
): PriceResult {
  const country = COUNTRIES.find(candidate => candidate.code === orgDetails.country);
  if (!country || country.currency !== orgDetails.currency) {
    throw new Error("Pricing country and currency must match the supported catalog");
  }

  const pricing = getPricing(planType);
  const featurePricing = getFeaturePricing(planType);
  const enabledFeaturePrices = Object.entries(features).flatMap(([key, enabled]) => {
    const feature = featurePricing[key];
    if (!enabled) return [];
    if (!feature) throw new Error(`Unsupported pricing feature: ${key}`);
    return [feature.price];
  });
  const featureCost = sumExactMoney(enabledFeaturePrices, "feature pricing");
  const seatCost = capacityPrice(pricing.seats, parameters.seats, "seats");
  const storageCost = capacityPrice(pricing.storage, parameters.storage, "storage");
  const schoolCount = requireCount(parameters.schools, "schools", 1);

  let capacityCost = sumExactMoney([seatCost, storageCost], "capacity pricing");
  if (planType === "group") {
    const discountPercent = Math.min(20, (schoolCount - 1) * 5); // justified: dimensionless whole-percent group discount
    const discountedSeatCost = requireMoney(
      discountExactMoneyByPercent(seatCost, String(discountPercent)),
      "group seat discount",
    );
    capacityCost = requireMoney(
      multiplyExactMoneyByInteger(
        sumExactMoney([discountedSeatCost, storageCost], "per-school capacity pricing"),
        schoolCount,
      ),
      "group capacity pricing",
    );
  }

  const levelMultiplier = INSTITUTION_LEVEL_MULTIPLIERS[
    orgDetails.level as keyof typeof INSTITUTION_LEVEL_MULTIPLIERS
  ];
  if (!levelMultiplier) {
    throw new Error(`Unsupported institution level: ${orgDetails.level}`);
  }
  const preMultiplierSubtotal = sumExactMoney([featureCost, capacityCost], "pricing subtotal");
  const monthly = requireMoney(
    multiplyExactMoneyByDecimal(preMultiplierSubtotal, levelMultiplier),
    "institution level price",
  );
  const annualBeforeDiscount = requireMoney(
    multiplyExactMoneyByInteger(monthly, 12),
    "annual price",
  );
  const annual = requireMoney(
    discountExactMoneyByPercent(annualBeforeDiscount, ANNUAL_DISCOUNT_PERCENT),
    "annual discount",
  );

  return {
    monthly,
    annual,
    breakdown: {
      featureCost,
      capacityCost,
      levelMultiplier,
      subtotal: monthly,
      annualDiscount: ANNUAL_DISCOUNT_PERCENT,
    },
  };
}

export function getPriceValidation(
  planType: "standalone" | "group",
  price: PriceResult,
  parameters: PlanParameters,
  currency: string,
): PriceValidation {
  if (!/^[A-Z]{3}$/.test(currency)) {
    throw new Error("Pricing validation requires an ISO currency code");
  }
  const issues: string[] = [];
  const minimum = planType === "standalone"
    ? PRICING_VALIDATION.minPriceStandalone
    : PRICING_VALIDATION.minPriceGroup;
  if (isLessThan(price.monthly, minimum, "minimum monthly price")) {
    issues.push(`Price is below minimum (${currency} ${displayMoney(minimum)}/month)`);
  }

  const catalog = planType === "standalone" ? STANDALONE_BASE_PRICES : GROUP_BASE_PRICES;
  const minimumIndividual = exactMinimum(Object.values(catalog), `${planType} base price`);
  const discountedMinimum = requireMoney(
    discountExactMoneyByPercent(minimumIndividual, PRICING_VALIDATION.maxDiscountPercent),
    "maximum custom-plan discount",
  );
  if (isLessThan(price.monthly, discountedMinimum, "discounted individual price")) {
    issues.push(
      `Custom plan is too cheap. Maximum discount is ${PRICING_VALIDATION.maxDiscountPercent}% from individual plans.`,
    );
  }

  if (planType === "group") {
    const schoolCount = requireCount(parameters.schools, "schools", 1);
    const groupMinimum = requireMoney(
      multiplyExactMoneyByInteger(discountedMinimum, schoolCount),
      "group minimum price",
    );
    if (isLessThan(price.monthly, groupMinimum, "group minimum monthly price")) {
      issues.push(
        `Group plan should cost at least ${currency} ${displayMoney(groupMinimum)}/month for ${schoolCount} schools.`,
      );
    }
  }

  // Reject caller-supplied result objects whose price fields are malformed.
  toExactMoneyString(price.monthly, "monthly price");
  toExactMoneyString(price.annual, "annual price");
  return { valid: issues.length === 0, issues };
}
