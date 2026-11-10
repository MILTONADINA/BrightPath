import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { Box } from "@mui/material";
import { useToast } from "@/hooks/useToast";
import { OwnerPlanConfigPanel, type PlanConfig } from "./OwnerPlanConfigPanel";
import { OwnerPlanPricingSummary } from "./OwnerPlanPricingSummary";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  discountExactMoneyByPercent,
  multiplyExactMoneyByDecimal,
  multiplyExactMoneyByInteger,
  sumExactMoney,
} from "@/lib/exact-money";

// Catalog entries read from the owner pricing endpoints below (shapes match OwnerPlanConfigPanel props).
interface FeatureCatalogEntry {
  id: string;
  key: string;
  name: string;
  description: string;
  base_price: string | null;
  dependencies?: string[];
}

interface ParameterCatalogEntry {
  id: string;
  key: string;
  name: string;
  description: string;
  unit: string;
  pricing_tiers?: unknown;
}

interface AddonCatalogEntry {
  id: string;
  key: string;
  name: string;
  description: string;
  price: string;
}

interface PricingRuleEntry {
  rule_type: string;
  config?: Record<string, unknown>;
}

export function CustomPlanBuilder() {
  const { toast } = useToast();
  const [planName, setPlanName] = useState("");
  const [config, setConfig] = useState<PlanConfig>({
    features: {},
    parameters: { max_seats: 500 },
    addons: [],
    cadence: "monthly",
    institutionLevel: "secondary",
    numSchools: 1,
  });

  const featuresQuery = useQuery({
    queryKey: ["feature-catalog"],
    queryFn: async () => { const response = await backendApi.get<FeatureCatalogEntry[]>('/feature-catalog'); return response.data; },
  });
  const { data: features } = featuresQuery;

  const parametersQuery = useQuery({
    queryKey: ["parameter-catalog"],
    queryFn: async () => { const response = await backendApi.get<ParameterCatalogEntry[]>('/parameter-catalog'); return response.data; },
  });
  const { data: parameters } = parametersQuery;

  const addonsQuery = useQuery({
    queryKey: ["addon-catalog"],
    queryFn: async () => { const response = await backendApi.get<AddonCatalogEntry[]>('/addon-catalog'); return response.data; },
  });
  const { data: addons } = addonsQuery;

  const pricingRulesQuery = useQuery({
    queryKey: ["pricing-rules"],
    queryFn: async () => { const response = await backendApi.get<PricingRuleEntry[]>('/pricing-rules'); return response.data; },
  });
  const { data: pricingRules } = pricingRulesQuery;

  const queries = [featuresQuery, parametersQuery, addonsQuery, pricingRulesQuery];
  const catalogError = queries.find((query) => query.error)?.error;
  if (catalogError) {
    return (
      <ErrorState
        error={catalogError}
        title="Plan pricing is unavailable"
        message="The builder cannot calculate or save a plan until every pricing catalogue has loaded."
        retry={() => { void Promise.all(queries.map((query) => query.refetch())); }}
      />
    );
  }
  if (queries.some((query) => query.isLoading)) {
    return <Box role="status" sx={{ p: 3, textAlign: "center" }}>Loading plan pricing…</Box>;
  }

  const calculatePrice = () => {
    let basePrice = "0.00";

    Object.entries(config.features).forEach(([key, enabled]) => {
      if (enabled) {
        const feature = features?.find((f) => f.key === key);
        if (feature?.base_price !== null && feature?.base_price !== undefined) {
          basePrice = sumExactMoney([basePrice, feature.base_price], "feature catalog price");
        }
      }
    });

    interface PricingTier { min: number; max: number; price_per_unit: string; }
    const seatParam = parameters?.find((p) => p.key === "max_seats");
    if (seatParam?.pricing_tiers && config.parameters.max_seats) {
      const tiers = (seatParam.pricing_tiers as PricingTier[]) || [];
      const tier = tiers.find(
        (t) => config.parameters.max_seats >= t.min && config.parameters.max_seats <= t.max
      );
      if (tier) {
        const tierCost = multiplyExactMoneyByInteger(
          tier.price_per_unit,
          config.parameters.max_seats,
        );
        if (tierCost === null) throw new Error("Invalid seat pricing tier");
        basePrice = sumExactMoney([basePrice, tierCost], "seat pricing total");
      }
    }

    config.addons.forEach((addonKey) => {
      const addon = addons?.find((a) => a.key === addonKey);
      if (addon?.price) basePrice = sumExactMoney([basePrice, addon.price], "addon price");
    });

    interface InstitutionMultipliers { [key: string]: number; }
    const institutionRule = pricingRules?.find((r) => r.rule_type === "institution_multiplier");
    if (institutionRule?.config) {
      const multipliers = (institutionRule.config as InstitutionMultipliers) || {};
      const multiplier = multipliers[config.institutionLevel] || 1.0;
      const adjusted = multiplyExactMoneyByDecimal(basePrice, multiplier);
      if (adjusted === null) throw new Error("Invalid institution price multiplier");
      basePrice = adjusted;
    }

    interface MultiSchoolTier { min_schools: number; max_schools: number; discount_pct: number; }
    type MultiSchoolConfig = { tiers: MultiSchoolTier[] };
    if (config.numSchools > 1) {
      const multiSchoolRule = pricingRules?.find((r) => r.rule_type === "multi_school");
      if (multiSchoolRule?.config) {
        const multiSchoolConfig = (multiSchoolRule.config as MultiSchoolConfig) || { tiers: [] };
        const tier = multiSchoolConfig.tiers.find(
          (t) => config.numSchools >= t.min_schools && config.numSchools <= t.max_schools
        );
        if (tier) {
          const discounted = discountExactMoneyByPercent(basePrice, tier.discount_pct);
          if (discounted === null) throw new Error("Invalid multi-school discount");
          basePrice = discounted;
        }
      }
    }

    const monthlyPrice = basePrice;
    let annualPrice = multiplyExactMoneyByInteger(basePrice, 12);
    if (annualPrice === null) throw new Error("Invalid annual plan price");

    type AnnualConfig = { discount_pct: number };
    if (config.cadence === "annual") {
      const annualRule = pricingRules?.find((r) => r.rule_type === "annual_prepay");
      if (annualRule?.config) {
        const annualConfig = (annualRule.config as AnnualConfig) || { discount_pct: 0 };
        const discounted = discountExactMoneyByPercent(
          annualPrice,
          annualConfig.discount_pct,
        );
        if (discounted === null) throw new Error("Invalid annual prepay discount");
        annualPrice = discounted;
      }
    }

    return { monthly: monthlyPrice, annual: annualPrice };
  };

  const pricing = calculatePrice();

  const handleSaveTemplate = async () => {
    try {
      await backendApi.post('/plan-templates', {
        name: planName,
        version: 1,
        status: "draft",
        features: config.features,
        parameters: config.parameters,
        pricing: { base_monthly: pricing.monthly, base_annual: pricing.annual },
      });
      toast({ title: "Plan template saved", description: "Custom plan has been saved as a template" });
      setPlanName("");
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to save template",
        variant: "destructive",
      });
    }
  };

  return (
    <Box sx={{ display: 'grid', gap: { xs: 3, sm: 2.5, md: 2 }, gridTemplateColumns: { lg: 'repeat(3, 1fr)' } }}>
      <OwnerPlanConfigPanel
        config={config}
        setConfig={setConfig}
        features={features}
        parameters={parameters}
        addons={addons}
        pricingRules={pricingRules}
      />
      <OwnerPlanPricingSummary
        pricing={pricing}
        cadence={config.cadence}
        planName={planName}
        setPlanName={setPlanName}
        onSaveTemplate={() => { void handleSaveTemplate(); /* handleSaveTemplate catches its own errors */ }}
      />
    </Box>
  );
}
