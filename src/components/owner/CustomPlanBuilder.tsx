import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Calculator, Package, Save } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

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

  // Fetch catalogs
  const { data: features } = useQuery({
    queryKey: ["feature-catalog"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("feature_catalog")
        .select(`
          id,
          key,
          name,
          description,
          feature_type,
          base_price,
          dependencies,
          created_at
        `)
        .order("name")
        .limit(200);
      if (error) throw error;
      return data;
    },
  });

  const { data: parameters } = useQuery({
    queryKey: ["parameter-catalog"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("parameter_catalog")
        .select(`
          id,
          key,
          name,
          description,
          unit,
          pricing_tiers,
          created_at
        `)
        .order("name")
        .limit(100);
      if (error) throw error;
      return data;
    },
  });

  const { data: addons } = useQuery({
    queryKey: ["addon-catalog"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("addon_catalog")
        .select(`
          id,
          key,
          name,
          description,
          price,
          unit,
          created_at
        `)
        .order("name")
        .limit(100);
      if (error) throw error;
      return data;
    },
  });

  const { data: pricingRules } = useQuery({
    queryKey: ["pricing-rules"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pricing_rules")
        .select("id, rule_type, config, effective_date, end_date")
        .lte("effective_date", new Date().toISOString())
        .or("end_date.is.null,end_date.gte." + new Date().toISOString());
      if (error) throw error;
      return data;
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
      const { error } = await supabase.from("plan_templates").insert({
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

      if (error) throw error;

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
    <div className="grid gap-6 sm:gap-5 md:gap-4 lg:grid-cols-3">
      {/* Configuration Panel */}
      <div className="lg:col-span-2 space-y-6 sm:space-y-5 md:space-y-4">
        {/* Features */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 sm:gap-1.5 text-xl sm:text-lg md:text-base">
              <Package className="h-5 w-5 sm:h-4 sm:w-4" />
              Features
            </CardTitle>
            <CardDescription className="text-sm sm:text-xs">Select capabilities for this plan</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 sm:space-y-3 md:space-y-2">
            {features?.map((feature) => (
              <div key={feature.id} className="flex items-start space-x-3">
                <Checkbox
                  id={feature.key}
                  checked={config.features[feature.key] || false}
                  onCheckedChange={() => toggleFeature(feature.key)}
                />
                <div className="flex-1">
                  <Label
                    htmlFor={feature.key}
                    className="text-sm font-medium cursor-pointer"
                  >
                    {feature.name}
                    {feature.base_price !== null && feature.base_price !== undefined && feature.base_price > 0 && (
                      <Badge variant="outline" className="ml-2">
                        +KES {Number(feature.base_price).toLocaleString()}
                      </Badge>
                    )}
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {feature.description}
                  </p>
                  {feature.dependencies && feature.dependencies.length > 0 && (
                    <p className="text-xs text-amber-600 mt-1">
                      Requires: {feature.dependencies.join(", ")}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Parameters */}
        <Card>
          <CardHeader>
            <CardTitle className="text-xl sm:text-lg md:text-base">Capacity Parameters</CardTitle>
            <CardDescription className="text-sm sm:text-xs">Set usage limits and quotas</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 sm:space-y-3 md:space-y-2">
            {parameters?.map((param) => (
              <div key={param.id} className="space-y-2">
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
                <p className="text-xs text-muted-foreground">
                  {param.description}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Add-ons */}
        <Card>
          <CardHeader>
            <CardTitle className="text-xl sm:text-lg md:text-base">Add-ons</CardTitle>
            <CardDescription className="text-sm sm:text-xs">Optional extras for enhanced capabilities</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 sm:space-y-3 md:space-y-2">
            {addons?.map((addon) => (
              <div key={addon.id} className="flex items-start space-x-3">
                <Checkbox
                  id={addon.key}
                  checked={config.addons.includes(addon.key)}
                  onCheckedChange={() => toggleAddon(addon.key)}
                />
                <div className="flex-1">
                  <Label
                    htmlFor={addon.key}
                    className="text-sm font-medium cursor-pointer"
                  >
                    {addon.name}
                    <Badge variant="outline" className="ml-2">
                      +KES {Number(addon.price).toLocaleString()}
                    </Badge>
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {addon.description}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Business Rules */}
        <Card>
          <CardHeader>
            <CardTitle>Business Rules</CardTitle>
            <CardDescription>Billing and organization settings</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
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
            </div>

            <div className="space-y-2">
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
                  <SelectItem value="primary">Primary (×1.00)</SelectItem>
                  <SelectItem value="secondary">Secondary (×1.05)</SelectItem>
                  <SelectItem value="tvet">TVET (×1.10)</SelectItem>
                  <SelectItem value="university">University (×1.20)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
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
                <p className="text-xs text-green-600">
                  Multi-school discount applied
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Pricing Summary */}
      <div className="space-y-6 sm:space-y-5 md:space-y-4">
        <Card className="sticky top-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 sm:gap-1.5 text-xl sm:text-lg md:text-base">
              <Calculator className="h-5 w-5 sm:h-4 sm:w-4" />
              Live Pricing
            </CardTitle>
            <CardDescription className="text-sm sm:text-xs">Calculated in real-time</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 sm:space-y-5 md:space-y-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Monthly</span>
                <span className="text-2xl font-bold">
                  KES {pricing.monthly.toLocaleString()}
                </span>
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Annual</span>
                <div className="text-right">
                  <div className="text-2xl font-bold">
                    KES {pricing.annual.toLocaleString()}
                  </div>
                  <div className="text-xs text-green-600">
                    Save KES{" "}
                    {(pricing.monthly * 12 - pricing.annual).toLocaleString()}
                  </div>
                </div>
              </div>
            </div>

            <Separator />

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="plan-name">Plan Template Name</Label>
                <Input
                  id="plan-name"
                  placeholder="Custom Enterprise Plan"
                  value={planName}
                  onChange={(e) => setPlanName(e.target.value)}
                />
              </div>

              <Button
                onClick={handleSaveTemplate}
                disabled={!planName}
                className="w-full"
              >
                <Save className="mr-2 h-4 w-4" />
                Save as Template
              </Button>
            </div>

            <div className="text-xs text-muted-foreground space-y-1">
              <p>• Pricing includes all discounts</p>
              <p>• Templates can be assigned to organizations</p>
              <p>• Prices are in {config.cadence === "annual" ? "annual" : "monthly"} terms</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
