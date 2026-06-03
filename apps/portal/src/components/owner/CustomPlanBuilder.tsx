import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { Box } from "@mui/material";
import { useToast } from "@/hooks/useToast";
import { OwnerPlanConfigPanel, type PlanConfig } from "./OwnerPlanConfigPanel";
import { OwnerPlanPricingSummary } from "./OwnerPlanPricingSummary";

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

  const { data: features } = useQuery({
    queryKey: ["feature-catalog"],
    queryFn: async () => { const response = await backendApi.get('/feature-catalog'); return response.data; },
  });

  const { data: parameters } = useQuery({
    queryKey: ["parameter-catalog"],
    queryFn: async () => { const response = await backendApi.get('/parameter-catalog'); return response.data; },
  });

  const { data: addons } = useQuery({
    queryKey: ["addon-catalog"],
    queryFn: async () => { const response = await backendApi.get('/addon-catalog'); return response.data; },
  });

  const { data: pricingRules } = useQuery({
    queryKey: ["pricing-rules"],
    queryFn: async () => { const response = await backendApi.get('/pricing-rules'); return response.data; },
  });

  const calculatePrice = () => {
    let basePrice = 0;

    Object.entries(config.features).forEach(([key, enabled]) => {
      if (enabled) {
        const feature = features?.find((f) => f.key === key);
        if (feature?.base_price !== null && feature?.base_price !== undefined) {
          basePrice += Number(feature.base_price);
        }
      }
    });

    interface PricingTier { min: number; max: number; price_per_unit: number; }
    const seatParam = parameters?.find((p) => p.key === "max_seats");
    if (seatParam?.pricing_tiers && config.parameters.max_seats) {
      const tiers = (seatParam.pricing_tiers as PricingTier[]) || [];
      const tier = tiers.find(
        (t) => config.parameters.max_seats >= t.min && config.parameters.max_seats <= t.max
      );
      if (tier) basePrice += config.parameters.max_seats * tier.price_per_unit;
    }

    config.addons.forEach((addonKey) => {
      const addon = addons?.find((a) => a.key === addonKey);
      if (addon?.price) basePrice += Number(addon.price);
    });

    interface InstitutionMultipliers { [key: string]: number; }
    const institutionRule = pricingRules?.find((r) => r.rule_type === "institution_multiplier");
    if (institutionRule?.config) {
      const multipliers = (institutionRule.config as InstitutionMultipliers) || {};
      const multiplier = multipliers[config.institutionLevel] || 1.0;
      basePrice *= multiplier;
    }

    interface MultiSchoolTier { min_schools: number; max_schools: number; discount_pct: number; }
    interface MultiSchoolConfig { tiers: MultiSchoolTier[]; }
    if (config.numSchools > 1) {
      const multiSchoolRule = pricingRules?.find((r) => r.rule_type === "multi_school");
      if (multiSchoolRule?.config) {
        const multiSchoolConfig = (multiSchoolRule.config as MultiSchoolConfig) || { tiers: [] };
        const tier = multiSchoolConfig.tiers.find(
          (t) => config.numSchools >= t.min_schools && config.numSchools <= t.max_schools
        );
        if (tier) basePrice *= 1 - tier.discount_pct / 100;
      }
    }

    const monthlyPrice = basePrice;
    let annualPrice = basePrice * 12;

    interface AnnualConfig { discount_pct: number; }
    if (config.cadence === "annual") {
      const annualRule = pricingRules?.find((r) => r.rule_type === "annual_prepay");
      if (annualRule?.config) {
        const annualConfig = (annualRule.config as AnnualConfig) || { discount_pct: 0 };
        annualPrice *= 1 - annualConfig.discount_pct / 100;
      }
    }

    return { monthly: Math.round(monthlyPrice), annual: Math.round(annualPrice) };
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
      />
      <OwnerPlanPricingSummary
        pricing={pricing}
        cadence={config.cadence}
        planName={planName}
        setPlanName={setPlanName}
        onSaveTemplate={handleSaveTemplate}
      />
    </Box>
  );
}
