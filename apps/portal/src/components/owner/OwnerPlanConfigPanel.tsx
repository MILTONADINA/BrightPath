/**
 * Configuration panel (features, parameters, addons, business rules) for owner CustomPlanBuilder
 */
import InventoryIcon from "@mui/icons-material/Inventory";
import { Box } from "@mui/material";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { compareExactMoney } from "@/lib/exact-money";
import { formatExactMoneyForDisplay } from "@/lib/exact-money-display";

export type PlanConfig = {
  features: Record<string, boolean>;
  parameters: Record<string, number>;
  addons: string[];
  cadence: "monthly" | "annual";
  institutionLevel: "primary" | "secondary" | "tvet" | "university";
  numSchools: number;
};

export interface FeatureCatalogItem { id: string; key: string; name: string; description: string; base_price: string | null; dependencies?: string[] }
export interface ParameterCatalogItem { id: string; key: string; name: string; description: string; unit: string; pricing_tiers?: unknown }
export interface AddonCatalogItem { id: string; key: string; name: string; description: string; price: string }
export interface PricingRule { rule_type: string; config?: Record<string, unknown> }

interface OwnerPlanConfigPanelProps {
  config: PlanConfig;
  setConfig: (config: PlanConfig) => void;
  features: FeatureCatalogItem[] | undefined;
  parameters: ParameterCatalogItem[] | undefined;
  addons: AddonCatalogItem[] | undefined;
  pricingRules?: PricingRule[];
}

export function OwnerPlanConfigPanel({ config, setConfig, features, parameters, addons, pricingRules }: OwnerPlanConfigPanelProps) {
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

  const institutionConfig = pricingRules?.find((rule) => rule.rule_type === "institution_multiplier")?.config;
  const multiplierFor = (level: PlanConfig["institutionLevel"]): number | undefined => {
    const value = institutionConfig?.[level];
    return typeof value === "number" && Number.isFinite(value) ? value : undefined;
  };
  const annualConfig = pricingRules?.find((rule) => rule.rule_type === "annual_prepay")?.config;
  const annualDiscount = typeof annualConfig?.discount_pct === "number"
    ? annualConfig.discount_pct
    : undefined;
  const optionLabel = (name: string, level: PlanConfig["institutionLevel"]) => {
    const multiplier = multiplierFor(level);
    return multiplier === undefined ? name : `${name} (x${multiplier.toFixed(2)})`;
  };

  return (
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
                disabled={feature.base_price == null}
                checked={config.features[feature.key] || false}
                onCheckedChange={() => toggleFeature(feature.key)}
              />
              <Box sx={{ flex: 1 }}>
                <Label
                  htmlFor={feature.key}
                  sx={{ fontSize: '0.875rem', fontWeight: 500, cursor: 'pointer' }}
                >
                  {feature.name}
                  {feature.base_price == null && <Badge>No price yet</Badge>}
                  {feature.base_price !== null && feature.base_price !== undefined && compareExactMoney(feature.base_price, "0.00") === 1 && (
                    <Badge variant="outline" sx={{ ml: 1 }}>
                      +{formatExactMoneyForDisplay(feature.base_price) ?? "Amount unavailable"}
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
                    +{formatExactMoneyForDisplay(addon.price) ?? "Amount unavailable"}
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
              onValueChange={(value) => {
                if (value === "monthly" || value === "annual") {
                  setConfig({ ...config, cadence: value });
                }
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="monthly">Monthly</SelectItem>
                <SelectItem value="annual">
                  {annualDiscount === undefined ? "Annual" : `Annual (${annualDiscount}% discount)`}
                </SelectItem>
              </SelectContent>
            </Select>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Institution Level</Label>
            <Select
              value={config.institutionLevel}
              onValueChange={(value) => {
                if (
                  value === "primary" || value === "secondary" ||
                  value === "tvet" || value === "university"
                ) {
                  setConfig({ ...config, institutionLevel: value });
                }
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="primary">{optionLabel("Primary", "primary")}</SelectItem>
                <SelectItem value="secondary">{optionLabel("Secondary", "secondary")}</SelectItem>
                <SelectItem value="tvet">{optionLabel("TVET", "tvet")}</SelectItem>
                <SelectItem value="university">{optionLabel("University", "university")}</SelectItem>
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
  );
}
