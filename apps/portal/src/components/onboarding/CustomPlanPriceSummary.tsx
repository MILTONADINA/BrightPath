import InfoIcon from "@mui/icons-material/Info";
import { Card, CardContent } from "@/components/ui/card";
import { Box } from "@mui/material";

interface FeaturePricing {
  name: string;
  price: number; // justified: non-authoritative whole-KES safe-integer onboarding estimate; no value is persisted or charged.
  included?: boolean;
}

interface ParameterPricing {
  name: string;
  basePrice: number; // justified: authored whole-KES safe-integer quote constant, never a Decimal wire value.
  pricePerUnit: number; // justified: authored whole-KES safe-integer quote constant multiplied only by integer capacity.
}

interface CustomPlanPriceSummaryProps {
  features: Record<string, boolean>;
  parameters: Record<string, number>;
  featurePricing: Record<string, FeaturePricing>;
  parameterPricing: Record<string, ParameterPricing>;
  estimatedPrice: number; // justified: presentation-only whole-KES safe-integer estimate; backend pricing remains authoritative.
  currency: string;
}

export function CustomPlanPriceSummary({
  features,
  parameters,
  featurePricing,
  parameterPricing,
  estimatedPrice,
  currency,
}: CustomPlanPriceSummaryProps) {
  return (
    <Card sx={{ borderColor: 'primary.main', border: '1px solid', bgcolor: 'action.hover' }}>
      <CardContent sx={{ pt: 3 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {/* Breakdown */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>Base Platform Fee</Box>
              <Box component="span" sx={{ fontWeight: 500 }}>2,000 {currency}</Box>
            </Box>

            {Object.entries(features).some(([key, enabled]) =>
              enabled && !featurePricing[key]?.included
            ) && (
              <>
                <Box sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'text.secondary', textTransform: 'uppercase', mt: 1.5 }}>Selected Features</Box>
                {Object.entries(features).map(([key, enabled]) => {
                  const config = featurePricing[key];
                  if (enabled && config && !config.included) {
                    return (
                      <Box key={key} sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                        <Box component="span" sx={{ color: 'text.secondary' }}>{config.name}</Box>
                        <Box component="span" sx={{ fontWeight: 500 }}>+{config.price.toLocaleString()} {currency}</Box>
                      </Box>
                    );
                  }
                  return null;
                })}
              </>
            )}

            {Object.values(parameters).some(v => v > 0) && (
              <>
                <Box sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'text.secondary', textTransform: 'uppercase', mt: 1.5 }}>Capacity Charges</Box>
                {Object.entries(parameters).map(([key, value]) => {
                  const config = parameterPricing[key];
                  if (!config) return null;
                  const cost = config.basePrice + (value * config.pricePerUnit);
                  if (cost > 0) {
                    return (
                      <Box key={key} sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                        <Box component="span" sx={{ color: 'text.secondary' }}>
                          {config.name} ({value} units)
                        </Box>
                        <Box component="span" sx={{ fontWeight: 500 }}>+{cost.toLocaleString()} {currency}</Box>
                      </Box>
                    );
                  }
                  return null;
                })}
              </>
            )}
          </Box>

          <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <Box component="h3" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>Total Monthly Cost</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5, display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <InfoIcon sx={{ height: 12, width: 12 }} />
                  Subject to approval and final negotiation
                </Box>
              </div>
              <Box sx={{ textAlign: 'right' }}>
                <Box component="p" sx={{ fontSize: '2.25rem', fontWeight: 700, color: 'primary.main' }}>
                  {estimatedPrice.toLocaleString()} {currency}
                </Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>per month</Box>
              </Box>
            </Box>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
