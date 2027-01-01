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
import { discountMinor, fromMinor, multiplyMinor, unitsCost } from "./plan-money";
import { LEDGER_MINOR_EXPONENT, minorToDecimal } from "@/lib/api/financial/finance-adjustments/money";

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
    const currencies = new Set<string>();
    const chosen = Object.entries(config.features).flatMap(([key, enabled]) => {
      const feature = enabled ? features?.find((f) => f.key === key) : undefined;
      if (!feature || fromMinor(feature.price_minor, feature.currency) === null) return [];
      currencies.add(feature.currency);
      return [BigInt(feature.price_minor)];
    });

    interface PricingTier { min: number; max: number; price_per_unit: string; }
    const seats = config.parameters.max_seats;
    const seatParam = parameters?.find((p) => p.key === "max_seats");
    const tier = seats
      ? (seatParam?.pricing_tiers as PricingTier[] | undefined)?.find((t) => seats >= t.min && seats <= t.max)
      : undefined;
    if (tier && /[1-9]/.test(tier.price_per_unit)) currencies.add(seatParam?.currency ?? "an unknown currency");

    const chosenAddons = config.addons.flatMap((addonKey) => {
      const addon = addons?.find((a) => a.key === addonKey);
      if (!addon?.price) return [];
      currencies.add(addon.currency ?? "an unknown currency");
      return [addon.price];
    });

    const priced = [...currencies].sort();
    const [currency] = priced;
    if (priced.length !== 1 || !currency || LEDGER_MINOR_EXPONENT[currency] === undefined) return { priced };

    let total = chosen.reduce((sum, price) => sum + price, 0n);
    if (tier && /[1-9]/.test(tier.price_per_unit)) total += unitsCost(tier.price_per_unit, seats, currency);
    total = chosenAddons.reduce((sum, price) => sum + unitsCost(price, 1, currency), total);

    interface InstitutionMultipliers { [key: string]: number; }
    const institutionRule = pricingRules?.find((r) => r.rule_type === "institution_multiplier");
    if (institutionRule?.config) {
      const multipliers = institutionRule.config as InstitutionMultipliers;
      total = multiplyMinor(total, multipliers[config.institutionLevel] || 1);
    }

    interface MultiSchoolTier { min_schools: number; max_schools: number; discount_pct: number; }
    if (config.numSchools > 1) {
      const rule = pricingRules?.find((r) => r.rule_type === "multi_school");
      const discount = (rule?.config as { tiers?: MultiSchoolTier[] } | undefined)?.tiers?.find(
        (t) => config.numSchools >= t.min_schools && config.numSchools <= t.max_schools,
      );
      if (discount) total = discountMinor(total, discount.discount_pct);
    }

    let annual = total * 12n;
    const annualRule = config.cadence === "annual"
      ? pricingRules?.find((r) => r.rule_type === "annual_prepay")
      : undefined;
    if (annualRule?.config) annual = discountMinor(annual, (annualRule.config as { discount_pct: number }).discount_pct);

    const text = (minor: bigint) => minorToDecimal(minor.toString(), LEDGER_MINOR_EXPONENT[currency]!);
    return {
      priced, currency, monthly: text(total), annual: text(annual),
      minor: { base_monthly_minor: total.toString(), base_annual_minor: annual.toString() },
    };
  };

  const unavailable = Object.keys(config.features).find(key => {
    if (!config.features[key]) return false;
    const feature = features?.find(item => item.key === key);
    return !feature || fromMinor(feature.price_minor, feature.currency) === null;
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
        currency: pricing.currency,
        pricing: pricing.minor,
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
