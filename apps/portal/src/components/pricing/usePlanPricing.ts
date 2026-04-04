import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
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

export function usePlanPricing() {
  const navigate = useNavigate();
  const [planType, setPlanType] = useState<"standalone" | "group">("standalone");
  const [features, setFeatures] = useState<Record<string, boolean>>({});
  const [parameters, setParameters] = useState({
    seats: 500,
    storage: 50,
    schools: 2,
  });
  const [orgDetails, setOrgDetails] = useState({
    country: "KE",
    currency: "KES",
    level: "secondary",
  });

  const getPricing = () => {
    return planType === "group" ? GROUP_PRICING : STANDALONE_PRICING;
  };

  const getFeaturePricing = () => {
    return planType === "group" ? GROUP_FEATURE_PRICING : STANDALONE_FEATURE_PRICING;
  };

  const getCurrency = () => {
    const country = COUNTRIES.find(c => c.code === orgDetails.country);
    return country?.currency || "KES";
  };

  const calculatePrice = () => {
    let featureCost = 0;
    let capacityCost = 0;
    const pricing = getPricing();
    const featurePricing = getFeaturePricing();

    Object.entries(features).forEach(([key, enabled]) => {
      if (enabled && featurePricing[key as keyof typeof featurePricing]) {
        const price = featurePricing[key as keyof typeof featurePricing].price;
        if (typeof price === 'number' && isFinite(price) && price >= 0) {
          featureCost += price;
        }
      }
    });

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
  };

  const getPriceValidation = () => {
    const price = calculatePrice();
    const issues: string[] = [];

    const minPrice = planType === "standalone"
      ? PRICING_VALIDATION.minPriceStandalone
      : PRICING_VALIDATION.minPriceGroup;

    if (price.monthly < minPrice) {
      issues.push(`Price is below minimum (${getCurrency()} ${minPrice.toLocaleString()}/month)`);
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
        issues.push(`Group plan should cost at least ${getCurrency()} ${(minIndividualPriceTotal - maxDiscountTotal).toLocaleString()}/month for ${schoolCount} schools.`);
      }
    }

    return { valid: issues.length === 0, issues };
  };

  const handleFeatureToggle = (featureKey: string) => {
    setFeatures((prev) => ({ ...prev, [featureKey]: !prev[featureKey] }));
  };

  const handleParameterChange = (paramKey: string, value: string) => {
    const numValue = parseInt(value) || 0;
    const pricing = getPricing();
    const param = pricing[paramKey as keyof typeof pricing];
    if (param) {
      const clampedValue = Math.max(param.min, Math.min(param.max, numValue));
      setParameters((prev) => ({ ...prev, [paramKey]: clampedValue }));
    }
  };

  const handleContinue = () => {
    const validation = getPriceValidation();
    if (!validation.valid) {
      toast.error(validation.issues[0] || "Invalid pricing configuration");
      return;
    }

    const featurePricing = getFeaturePricing();
    const selectedFeatures = Object.entries(features)
      .filter(([_, enabled]) => enabled)
      .map(([key]) => featurePricing[key as keyof typeof featurePricing].name);

    const price = calculatePrice();

    navigate("/school-admin/signup", {
      state: {
        customPlan: {
          type: planType,
          features: selectedFeatures,
          parameters,
          orgDetails,
          estimatedPrice: price.monthly,
          estimatedAnnualPrice: price.annual,
          priceBreakdown: price.breakdown,
        },
      },
    });
  };

  return {
    planType, setPlanType,
    features,
    parameters,
    orgDetails, setOrgDetails,
    getPricing, getFeaturePricing, getCurrency,
    calculatePrice, getPriceValidation,
    handleFeatureToggle, handleParameterChange, handleContinue,
  };
}
