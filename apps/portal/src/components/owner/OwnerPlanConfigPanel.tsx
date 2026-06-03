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

export type PlanConfig = {
  features: Record<string, boolean>;
  parameters: Record<string, number>;
  addons: string[];
  cadence: "monthly" | "annual";
  institutionLevel: "primary" | "secondary" | "tvet" | "university";
  numSchools: number;
};

interface OwnerPlanConfigPanelProps {
  config: PlanConfig;
  setConfig: (config: PlanConfig) => void;
  features: Array<{ id: string; key: string; name: string; description: string; base_price: number | null; dependencies?: string[] }> | undefined;
  parameters: Array<{ id: string; key: string; name: string; description: string; unit: string }> | undefined;
  addons: Array<{ id: string; key: string; name: string; description: string; price: number }> | undefined;
}

export function OwnerPlanConfigPanel({ config, setConfig, features, parameters, addons }: OwnerPlanConfigPanelProps) {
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
  );
}
