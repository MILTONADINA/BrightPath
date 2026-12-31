import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { Alert, Box } from "@mui/material";
import { useToast } from "@/hooks/useToast";
import {
  OwnerPlanConfigPanel,
  type AddonCatalogItem,
  type FeatureCatalogItem,
  type ParameterCatalogItem,
  type PlanConfig,
  type PricingRule,
} from "./OwnerPlanConfigPanel";
import { OwnerPlanPricingSummary } from "./OwnerPlanPricingSummary";
import { ErrorState } from "@/components/shared/ErrorState";
import { catalogPrice, inCurrencyUnit } from "./plan-money";
import {
  compareExactMoney,
  discountExactMoneyByPercent,
  multiplyExactMoneyByDecimal,
  multiplyExactMoneyByInteger,
  sumExactMoney,
} from "@/lib/exact-money";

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
    queryFn: async () => { const response = await backendApi.get<FeatureCatalogItem[]>('/feature-catalog'); return response.data; },
  });
  const { data: features } = featuresQuery;

  const parametersQuery = useQuery({
    queryKey: ["parameter-catalog"],
    queryFn: async () => { const response = await backendApi.get<ParameterCatalogItem[]>('/parameter-catalog'); return response.data; },
  });
  const { data: parameters } = parametersQuery;

  const addonsQuery = useQuery({
    queryKey: ["addon-catalog"],
    queryFn: async () => { const response = await backendApi.get<AddonCatalogItem[]>('/addon-catalog'); return response.data; },
  });
  const { data: addons } = addonsQuery;

  const pricingRulesQuery = useQuery({
    queryKey: ["pricing-rules"],
    queryFn: async () => { const response = await backendApi.get<PricingRule[]>('/pricing-rules'); return response.data; },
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

  /** One plan, one currency: choices in two are never added together. */
  const calculatePrice = () => {
    let basePrice = "0.00";
    const currencies = new Set<string>();

    Object.entries(config.features).forEach(([key, enabled]) => {
      if (enabled) {
        const feature = features?.find((f) => f.key === key);
        const price = feature && catalogPrice(feature.price_minor, feature.currency);
        if (feature && price) {
          currencies.add(feature.currency);
          basePrice = sumExactMoney([basePrice, price], "feature catalog price");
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
        if (compareExactMoney(tierCost, "0.00") === 1) currencies.add(seatParam.currency ?? "an unknown currency");
        basePrice = sumExactMoney([basePrice, tierCost], "seat pricing total");
      }
    }

    config.addons.forEach((addonKey) => {
      const addon = addons?.find((a) => a.key === addonKey);
      if (addon?.price) {
        currencies.add(addon.currency ?? "an unknown currency");
        basePrice = sumExactMoney([basePrice, addon.price], "addon price");
      }
    });

    const priced = [...currencies].sort();
    const [currency] = priced;
    if (priced.length !== 1 || !currency) return { priced };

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

    basePrice = inCurrencyUnit(basePrice, currency);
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
        annualPrice = inCurrencyUnit(discounted, currency);
      }
    }

    return { priced, currency, monthly: monthlyPrice, annual: annualPrice };
  };

  const unavailable = Object.keys(config.features).find(key => {
    if (!config.features[key]) return false;
    const feature = features?.find(item => item.key === key);
    return !feature || catalogPrice(feature.price_minor, feature.currency) === null;
  });
  if (unavailable) return <ErrorState title="No price yet"
    message={`${features?.find(feature => feature.key === unavailable)?.name ?? unavailable} cannot be included in a plan.`}
    retry={() => setConfig({ ...config, features: { ...config.features, [unavailable]: false } })} />;
  const pricing = calculatePrice();

  const handleSaveTemplate = async () => {
    if (!pricing.currency) return;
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
      {pricing.currency ? <OwnerPlanPricingSummary
        pricing={pricing}
        currency={pricing.currency}
        cadence={config.cadence}
        planName={planName}
        setPlanName={setPlanName}
        onSaveTemplate={() => { void handleSaveTemplate(); /* handleSaveTemplate catches its own errors */ }}
      /> : (
        <Alert severity={pricing.priced.length ? "warning" : "info"} sx={{ alignSelf: 'start' }}>
          {pricing.priced.length
            ? `These choices are priced in ${pricing.priced.join(" and ")}. A plan has one currency, so they have no total and cannot be saved together.`
            : "Choose a priced feature to see a total."}
        </Alert>
      )}
    </Box>
  );
}
