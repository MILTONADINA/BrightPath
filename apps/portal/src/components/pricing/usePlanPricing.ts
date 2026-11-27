import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { COUNTRIES } from "@/lib/pricing/constants";
import {
  calculatePrice as calculatePlanPrice,
  getCurrency as getCountryCurrency,
  getFeaturePricing as getPlanFeaturePricing,
  getPriceValidation as validatePlanPrice,
  getPricing as getPlanPricing,
  type OrgDetails,
  type PlanParameters,
} from "./PlanPricingLogic";

/** State adapter for the shared exact plan-pricing engine. */
export function usePlanPricing() {
  const navigate = useNavigate();
  const [planType, setPlanType] = useState<"standalone" | "group">("standalone");
  const [features, setFeatures] = useState<Record<string, boolean>>({});
  const [parameters, setParameters] = useState<PlanParameters>({
    seats: 500,
    storage: 50,
    schools: 2,
  });
  const [orgDetails, setOrgDetails] = useState<OrgDetails>({
    country: "KE",
    currency: "KES",
    level: "secondary",
  });

  const getPricing = () => getPlanPricing(planType);
  const getFeaturePricing = () => getPlanFeaturePricing(planType);
  const getCurrency = () => getCountryCurrency(orgDetails.country);
  const calculatePrice = () => calculatePlanPrice(planType, features, parameters, orgDetails);
  const getPriceValidation = () => (
    validatePlanPrice(planType, calculatePrice(), parameters, getCurrency())
  );

  const handleFeatureToggle = (featureKey: string) => {
    setFeatures((previous) => ({ ...previous, [featureKey]: !previous[featureKey] }));
  };

  const handleParameterChange = (parameterKey: string, value: string) => {
    const parsed = Number.parseInt(value, 10); // justified: dimensionless capacity input
    const numericValue = Number.isNaN(parsed) ? 0 : parsed;
    const config = getPricing()[parameterKey];
    if (!config) return;
    const clamped = Math.max(config.min, Math.min(config.max, numericValue));
    setParameters((previous) => ({ ...previous, [parameterKey]: clamped }));
  };

  const handleContinue = () => {
    const validation = getPriceValidation();
    if (!validation.valid) {
      toast.error(validation.issues[0] || "Invalid pricing configuration");
      return;
    }

    const featurePricing = getFeaturePricing();
    const selectedFeatures = Object.entries(features)
      .filter(([, enabled]) => enabled)
      .flatMap(([key]) => featurePricing[key]?.name ?? []);
    const price = calculatePrice();

    void navigate("/school-admin/signup", { // void: router navigation does not reject unhandled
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
    planType,
    setPlanType,
    features,
    parameters,
    orgDetails,
    setOrgDetails,
    getPricing,
    getFeaturePricing,
    getCurrency,
    calculatePrice,
    getPriceValidation,
    handleFeatureToggle,
    handleParameterChange,
    handleContinue,
    countries: COUNTRIES,
  };
}
