/**
 * Pricing summary sidebar for owner CustomPlanBuilder
 */
import CalculateIcon from "@mui/icons-material/Calculate";
import SaveIcon from "@mui/icons-material/Save";
import { Box } from "@mui/material";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { multiplyExactMoneyByInteger, subtractExactMoney } from "@/lib/exact-money";
import { PLAN_CATALOG_CURRENCY } from "@/lib/platform-billing";
import { formatCurrency } from "@/lib/utils";

interface OwnerPlanPricingSummaryProps {
  pricing: { monthly: string; annual: string };
  cadence: string;
  planName: string;
  setPlanName: (name: string) => void;
  onSaveTemplate: () => void;
}

export function OwnerPlanPricingSummary({
  pricing,
  cadence,
  planName,
  setPlanName,
  onSaveTemplate,
}: OwnerPlanPricingSummaryProps) {
  return (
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
                {formatCurrency(pricing.monthly, PLAN_CATALOG_CURRENCY)}
              </Box>
            </Box>
            <Separator />
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Annual</Box>
              <Box sx={{ textAlign: 'right' }}>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                  {formatCurrency(pricing.annual, PLAN_CATALOG_CURRENCY)}
                </Box>
                <Box sx={{ fontSize: '0.75rem', color: 'success.main' }}>
                  Save {formatCurrency(
                    subtractExactMoney(
                      multiplyExactMoneyByInteger(pricing.monthly, 12),
                      pricing.annual,
                    ) ?? "0.00",
                    PLAN_CATALOG_CURRENCY,
                  )}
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
              onClick={onSaveTemplate}
              disabled={!planName}
              sx={{ width: '100%' }}
            >
              <SaveIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Save as Template
            </Button>
          </Box>

          <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            <p>- Prices use the published {PLAN_CATALOG_CURRENCY} catalog</p>
            <p>- Pricing includes all discounts</p>
            <p>- Templates can be assigned to organizations</p>
            <p>- Prices are in {cadence === "annual" ? "annual" : "monthly"} terms</p>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
