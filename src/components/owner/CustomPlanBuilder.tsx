import { useState } from "react";
import CalculateIcon from "@mui/icons-material/Calculate";
import InventoryIcon from "@mui/icons-material/Inventory";
import SaveIcon from "@mui/icons-material/Save";
import { useQuery } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { Box } from "@mui/material";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/useToast";

type PlanConfig = {
  features: Record<string, boolean>;
  parameters: Record<string, number>;
  addons: string[];
  cadence: "monthly" | "annual";
  institutionLevel: "primary" | "secondary" | "tvet" | "university";
  numSchools: number;
};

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
    queryFn: async () => {
      const response = await backendApi.get('/feature-catalog');
      return response.data;
    },
  });

  const { data: parameters } = useQuery({
    queryKey: ["parameter-catalog"],
    queryFn: async () => {
      const response = await backendApi.get('/parameter-catalog');
      return response.data;
    },
  });

  const { data: addons } = useQuery({
    queryKey: ["addon-catalog"],
    queryFn: async () => {
      const response = await backendApi.get('/addon-catalog');
      return response.data;
    },
  });

  const { data: pricingRules } = useQuery({
    queryKey: ["pricing-rules"],
    queryFn: async () => {
      const response = await backendApi.get('/pricing-rules');
      return response.data;
    },
  });

  // Calculate pricing
  const calculatePrice = () => {
    let basePrice = 0;

    // Add feature prices
    Object.entries(config.features).forEach(([key, enabled]) => {
      if (enabled) {
        const feature = features?.find((f) => f.key === key);
        if (feature?.base_price !== null && feature?.base_price !== undefined) {
          basePrice += Number(feature.base_price);
        }
      }
    });

    // Add parameter prices (simplified - should use tiers)
    interface PricingTier { min: number; max: number; price_per_unit: number; }
    const seatParam = parameters?.find((p) => p.key === "max_seats");
    if (seatParam?.pricing_tiers && config.parameters.max_seats) {
      const tiers = (seatParam.pricing_tiers as PricingTier[]) || [];
      const tier = tiers.find(
        (t) =>
          config.parameters.max_seats >= t.min &&
          config.parameters.max_seats <= t.max
      );
      if (tier) {
        basePrice += config.parameters.max_seats * tier.price_per_unit;
      }
    }

    // Add addon prices
    config.addons.forEach((addonKey) => {
      const addon = addons?.find((a) => a.key === addonKey);
      if (addon?.price) {
        basePrice += Number(addon.price);
      }
    });

    // Apply institution level multiplier
    interface InstitutionMultipliers { [key: string]: number; }
    const institutionRule = pricingRules?.find(
      (r) => r.rule_type === "institution_multiplier"
    );
    if (institutionRule?.config) {
      const multipliers = (institutionRule.config as InstitutionMultipliers) || {};
      const multiplier = multipliers[config.institutionLevel] || 1.0;
      basePrice *= multiplier;
    }

    // Apply multi-school discount
    interface MultiSchoolTier { min_schools: number; max_schools: number; discount_pct: number; }
    interface MultiSchoolConfig { tiers: MultiSchoolTier[]; }
    if (config.numSchools > 1) {
      const multiSchoolRule = pricingRules?.find(
        (r) => r.rule_type === "multi_school"
      );
      if (multiSchoolRule?.config) {
        const multiSchoolConfig = (multiSchoolRule.config as MultiSchoolConfig) || { tiers: [] };
        const tier = multiSchoolConfig.tiers.find(
          (t) =>
            config.numSchools >= t.min_schools &&
            config.numSchools <= t.max_schools
        );
        if (tier) {
          basePrice *= 1 - tier.discount_pct / 100;
        }
      }
    }

    const monthlyPrice = basePrice;
    let annualPrice = basePrice * 12;

    // Apply annual discount
    interface AnnualConfig { discount_pct: number; }
    if (config.cadence === "annual") {
      const annualRule = pricingRules?.find(
        (r) => r.rule_type === "annual_prepay"
      );
      if (annualRule?.config) {
        const annualConfig = (annualRule.config as AnnualConfig) || { discount_pct: 0 };
        annualPrice *= 1 - annualConfig.discount_pct / 100;
      }
    }

    return {
      monthly: Math.round(monthlyPrice),
      annual: Math.round(annualPrice),
    };
  };

  const pricing = calculatePrice();

  const toggleFeature = (key: string) => {
    setConfig({
      ...config,
      features: { ...config.features, [key]: !config.features[key] },
    });
  };

  const toggleAddon = (key: string) => {
    setConfig({
      ...config,
      addons: config.addons.includes(key)
        ? config.addons.filter((k) => k !== key)
        : [...config.addons, key],
    });
  };

  const handleSaveTemplate = async () => {
    try {
      await backendApi.post('/plan-templates', {
        name: planName,
        version: 1,
        status: "draft",
        features: config.features,
        parameters: config.parameters,
        pricing: {
          base_monthly: pricing.monthly,
          base_annual: pricing.annual,
        },
      });

      toast({
        title: "Plan template saved",
        description: "Custom plan has been saved as a template",
      });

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
      {/* Configuration Panel */}
      <Box sx={{ gridColumn: { lg: 'span 2' }, display: 'flex', flexDirection: 'column', gap: { xs: 3, sm: 2.5, md: 2 } }}>
        {/* Features */}
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 0.75 }, fontSize: { xs: '1.25rem', sm: '1.125rem', md: '1rem' } }}>
              <InventoryIcon sx={{ height: { xs: 20, sm: 16 }, width: { xs: 20, sm: 16 } }} />
              Features
            </CardTitle>
            <CardDescription sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' } }}>Select capabilities for this plan</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 2, sm: 1.5, md: 1 } }}>
            {features?.map((feature) => (
              <Box key={feature.id} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                <Checkbox
                  id={feature.key}
                  checked={config.features[feature.key] || false}
                  onCheckedChange={() => toggleFeature(feature.key)}
                />
                <Box sx={{ flex: 1 }}>
                  <Label
                    htmlFor={feature.key}
                    sx={{ fontSize: '0.875rem', fontWeight: 500, cursor: 'pointer' }}
                  >
                    {feature.name}
                    {feature.base_price !== null && feature.base_price !== undefined && feature.base_price > 0 && (
                      <Badge variant="outline" sx={{ ml: 1 }}>
                        +KES {Number(feature.base_price).toLocaleString()}
                      </Badge>
                    )}
                  </Label>
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    {feature.description}
                  </Box>
                  {feature.dependencies && feature.dependencies.length > 0 && (
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'warning.dark', mt: 0.5 }}>
                      Requires: {feature.dependencies.join(", ")}
                    </Box>
                  )}
                </Box>
              </Box>
            ))}
          </CardContent>
        </Card>

        {/* Parameters */}
        <Card>
          <CardHeader>
            <CardTitle sx={{ fontSize: { xs: '1.25rem', sm: '1.125rem', md: '1rem' } }}>Capacity Parameters</CardTitle>
            <CardDescription sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' } }}>Set usage limits and quotas</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 2, sm: 1.5, md: 1 } }}>
            {parameters?.map((param) => (
              <Box key={param.id} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor={param.key}>
                  {param.name} ({param.unit})
                </Label>
                <Input
                  id={param.key}
                  type="number"
                  value={config.parameters[param.key] || 0}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      parameters: {
                        ...config.parameters,
                        [param.key]: parseInt(e.target.value) || 0,
                      },
                    })
                  }
                />
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  {param.description}
                </Box>
              </Box>
            ))}
          </CardContent>
        </Card>

        {/* Add-ons */}
        <Card>
          <CardHeader>
            <CardTitle sx={{ fontSize: { xs: '1.25rem', sm: '1.125rem', md: '1rem' } }}>Add-ons</CardTitle>
            <CardDescription sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' } }}>Optional extras for enhanced capabilities</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 2, sm: 1.5, md: 1 } }}>
            {addons?.map((addon) => (
              <Box key={addon.id} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                <Checkbox
                  id={addon.key}
                  checked={config.addons.includes(addon.key)}
                  onCheckedChange={() => toggleAddon(addon.key)}
                />
                <Box sx={{ flex: 1 }}>
                  <Label
                    htmlFor={addon.key}
                    sx={{ fontSize: '0.875rem', fontWeight: 500, cursor: 'pointer' }}
                  >
                    {addon.name}
                    <Badge variant="outline" sx={{ ml: 1 }}>
                      +KES {Number(addon.price).toLocaleString()}
                    </Badge>
                  </Label>
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    {addon.description}
                  </Box>
                </Box>
              </Box>
            ))}
          </CardContent>
        </Card>

        {/* Business Rules */}
        <Card>
          <CardHeader>
            <CardTitle>Business Rules</CardTitle>
            <CardDescription>Billing and organization settings</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Billing Cadence</Label>
              <Select
                value={config.cadence}
                onValueChange={(value: "monthly" | "annual") =>
                  setConfig({ ...config, cadence: value })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="annual">Annual (15% discount)</SelectItem>
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Institution Level</Label>
              <Select
                value={config.institutionLevel}
                onValueChange={(
                  value: "primary" | "secondary" | "tvet" | "university"
                ) => setConfig({ ...config, institutionLevel: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="primary">Primary (x1.00)</SelectItem>
                  <SelectItem value="secondary">Secondary (x1.05)</SelectItem>
                  <SelectItem value="tvet">TVET (x1.10)</SelectItem>
                  <SelectItem value="university">University (x1.20)</SelectItem>
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Number of Schools</Label>
              <Input
                type="number"
                min="1"
                value={config.numSchools}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    numSchools: parseInt(e.target.value) || 1,
                  })
                }
              />
              {config.numSchools > 1 && (
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'success.main' }}>
                  Multi-school discount applied
                </Box>
              )}
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Pricing Summary */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 3, sm: 2.5, md: 2 } }}>
        <Card sx={{ position: 'sticky', top: 16 }}>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 0.75 }, fontSize: { xs: '1.25rem', sm: '1.125rem', md: '1rem' } }}>
              <CalculateIcon sx={{ height: { xs: 20, sm: 16 }, width: { xs: 20, sm: 16 } }} />
              Live Pricing
            </CardTitle>
            <CardDescription sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' } }}>Calculated in real-time</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 3, sm: 2.5, md: 2 } }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Monthly</Box>
                <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                  KES {pricing.monthly.toLocaleString()}
                </Box>
              </Box>
              <Separator />
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Annual</Box>
                <Box sx={{ textAlign: 'right' }}>
                  <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                    KES {pricing.annual.toLocaleString()}
                  </Box>
                  <Box sx={{ fontSize: '0.75rem', color: 'success.main' }}>
                    Save KES{" "}
                    {(pricing.monthly * 12 - pricing.annual).toLocaleString()}
                  </Box>
                </Box>
              </Box>
            </Box>

            <Separator />

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="plan-name">Plan Template Name</Label>
                <Input
                  id="plan-name"
                  placeholder="Custom Enterprise Plan"
                  value={planName}
                  onChange={(e) => setPlanName(e.target.value)}
                />
              </Box>

              <Button
                onClick={handleSaveTemplate}
                disabled={!planName}
                sx={{ width: '100%' }}
              >
                <SaveIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Save as Template
              </Button>
            </Box>

            <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              <p>- Pricing includes all discounts</p>
              <p>- Templates can be assigned to organizations</p>
              <p>- Prices are in {config.cadence === "annual" ? "annual" : "monthly"} terms</p>
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}
