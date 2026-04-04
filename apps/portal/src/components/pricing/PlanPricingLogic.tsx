/**
 * Pricing calculation logic and validation for CustomPlanBuilder
 */
import {
  STANDALONE_FEATURE_PRICING,
  GROUP_FEATURE_PRICING,
  STANDALONE_PRICING,
  GROUP_PRICING,
  COUNTRIES,
  STANDALONE_BASE_PRICES,
  GROUP_BASE_PRICES,
  INSTITUTION_LEVEL_MULTIPLIERS,
  PRICING_VALIDATION,
} from "@/lib/pricing/constants";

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
  featureCost: number;
  capacityCost: number;
  levelMultiplier: number;
  subtotal: number;
  annualDiscount: number;
}

export interface PriceResult {
  monthly: number;
  annual: number;
  breakdown: PriceBreakdown;
}

export interface PriceValidation {
  valid: boolean;
  issues: string[];
}

export function getPricing(planType: "standalone" | "group") {
  return planType === "group" ? GROUP_PRICING : STANDALONE_PRICING;
}

export function getFeaturePricing(planType: "standalone" | "group") {
  return planType === "group" ? GROUP_FEATURE_PRICING : STANDALONE_FEATURE_PRICING;
}

export function getCurrency(country: string) {
  const found = COUNTRIES.find(c => c.code === country);
  return found?.currency || "KES";
}

export function calculatePrice(
  planType: "standalone" | "group",
  features: Record<string, boolean>,
  parameters: PlanParameters,
  orgDetails: OrgDetails
): PriceResult {
  let featureCost = 0;
  let capacityCost = 0;
  const pricing = getPricing(planType);
  const featurePricingMap = getFeaturePricing(planType);

  // Add feature costs
  Object.entries(features).forEach(([key, enabled]) => {
    if (enabled && featurePricingMap[key as keyof typeof featurePricingMap]) {
      const price = featurePricingMap[key as keyof typeof featurePricingMap].price;
      if (typeof price === 'number' && isFinite(price) && price >= 0) {
        featureCost += price;
      }
    }
  });

  // Calculate capacity costs
  let seatCost = 0;
  let storageCost = 0;

  Object.entries(parameters).forEach(([key, value]) => {
    if (key === "schools") return;
    const param = pricing[key as keyof typeof pricing];
    if (param) {
      const numValue = Math.max(0, Math.floor(Number(value) || 0));
      const cost = param.basePrice + Math.floor(numValue / param.step) * param.pricePerUnit;
      if (isFinite(cost) && cost >= 0) {
        if (key === "seats") seatCost = cost;
        else if (key === "storage") storageCost = cost;
        capacityCost += cost;
      }
    }
  });

  const schoolCount = Math.max(1, Math.floor(Number(parameters.schools) || 1));
  let totalCapacityCost = capacityCost;

  if (planType === "group" && schoolCount > 1) {
    const discountPercent = Math.min(0.2, Math.max(0, (schoolCount - 1) * 0.05));
    const seatDiscount = seatCost * discountPercent;
    const discountedSeatCost = Math.max(0, seatCost - seatDiscount);
    totalCapacityCost = (discountedSeatCost + storageCost) * schoolCount;
  } else if (planType === "group") {
    totalCapacityCost = capacityCost * schoolCount;
  }

  featureCost = Math.max(0, isFinite(featureCost) ? featureCost : 0);
  totalCapacityCost = Math.max(0, isFinite(totalCapacityCost) ? totalCapacityCost : 0);

  const levelMultiplier = INSTITUTION_LEVEL_MULTIPLIERS[orgDetails.level as keyof typeof INSTITUTION_LEVEL_MULTIPLIERS] || 1.0;
  const subtotal = Math.max(0, (featureCost + totalCapacityCost) * levelMultiplier);

  const annualDiscount = 0.10;
  const annualPrice = Math.max(0, subtotal * 12 * (1 - annualDiscount));

  return {
    monthly: subtotal,
    annual: annualPrice,
    breakdown: {
      featureCost,
      capacityCost: totalCapacityCost,
      levelMultiplier,
      subtotal,
      annualDiscount,
    }
  };
}

export function getPriceValidation(
  planType: "standalone" | "group",
  price: PriceResult,
  parameters: PlanParameters,
  currency: string
): PriceValidation {
  const issues: string[] = [];

  const minPrice = planType === "standalone"
    ? PRICING_VALIDATION.minPriceStandalone
    : PRICING_VALIDATION.minPriceGroup;

  if (price.monthly < minPrice) {
    issues.push(`Price is below minimum (${currency} ${minPrice.toLocaleString()}/month)`);
  }

  if (planType === "standalone") {
    const basePrices = Object.values(STANDALONE_BASE_PRICES);
    const minIndividualPrice = Math.min(...basePrices);
    const maxDiscount = minIndividualPrice * (PRICING_VALIDATION.maxDiscountPercent / 100);
    if (price.monthly < minIndividualPrice - maxDiscount) {
      issues.push(`Custom plan is too cheap. Maximum discount is ${PRICING_VALIDATION.maxDiscountPercent}% from individual plans.`);
    }
  } else if (planType === "group") {
    const basePrices = Object.values(GROUP_BASE_PRICES);
    const minIndividualPrice = Math.min(...basePrices);
    const maxDiscount = minIndividualPrice * (PRICING_VALIDATION.maxDiscountPercent / 100);
    if (price.monthly < minIndividualPrice - maxDiscount) {
      issues.push(`Custom plan is too cheap. Maximum discount is ${PRICING_VALIDATION.maxDiscountPercent}% from individual plans.`);
    }
    const schoolCount = Math.max(1, parameters.schools || 1);
    const minIndividualPriceTotal = minIndividualPrice * schoolCount;
    const maxDiscountTotal = minIndividualPriceTotal * (PRICING_VALIDATION.maxDiscountPercent / 100);
    if (price.monthly < minIndividualPriceTotal - maxDiscountTotal) {
      issues.push(`Group plan should cost at least ${currency} ${(minIndividualPriceTotal - maxDiscountTotal).toLocaleString()}/month for ${schoolCount} schools.`);
    }
  }

  return { valid: issues.length === 0, issues };
}
