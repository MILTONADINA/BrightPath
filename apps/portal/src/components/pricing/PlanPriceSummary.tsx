/**
 * Price summary card for CustomPlanBuilder
 */
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Box } from "@mui/material";
import { divideExactMoneyByInteger, sumExactMoney } from "@/lib/exact-money";
import { formatExactMoneyForDisplay } from "@/lib/exact-money-display";
import type { PriceResult, PriceValidation } from "./PlanPricingLogic";

interface PlanPriceSummaryProps {
  price: PriceResult;
  priceValidation: PriceValidation;
  currency: string;
  orgLevel: string;
  features: Record<string, boolean>;
  getFeaturePricing: () => Readonly<Record<string, { name: string; price: string }>>;
  onContinue: () => void;
}

function money(value: unknown): string {
  return formatExactMoneyForDisplay(value) ?? "unavailable";
}

export function PlanPriceSummary({
  price,
  priceValidation,
  currency,
  orgLevel,
  features,
  getFeaturePricing,
  onContinue,
}: PlanPriceSummaryProps) {
  const annualMonthly = divideExactMoneyByInteger(price.annual, 12);
  const preMultiplierSubtotal = sumExactMoney(
    [price.breakdown.featureCost, price.breakdown.capacityCost],
    "plan summary subtotal",
  );

  return (
    <>
      {/* Price Validation Warnings */}
      {!priceValidation.valid && (
        <Alert variant="destructive">
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            <Box component="p" sx={{ fontWeight: 500, mb: 0.5 }}>Pricing Validation Issues:</Box>
            <Box component="ul" sx={{ listStyleType: 'disc', listStylePosition: 'inside', fontSize: '0.875rem', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              {priceValidation.issues.map((issue, idx) => (
                <li key={idx}>{issue}</li>
              ))}
            </Box>
          </AlertDescription>
        </Alert>
      )}

      {/* Price Summary */}
      <Card sx={{ p: 3, bgcolor: 'action.hover' }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pb: 2, borderBottom: 1, borderColor: 'divider' }}>
            <Box component="h4" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Estimated Monthly Cost</Box>
            <Box sx={{ textAlign: 'right' }}>
              <Box sx={{ fontSize: '1.875rem', fontWeight: 700 }}>
                {currency} {money(price.monthly)}
              </Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>per month</Box>
            </Box>
          </Box>

          {/* Annual Pricing */}
          <Box sx={{ pb: 2, borderBottom: 1, borderColor: 'divider' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <Box component="p" sx={{ fontWeight: 500 }}>Annual Billing (Save 10%)</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Billed annually</Box>
              </div>
              <Box sx={{ textAlign: 'right' }}>
                <Box sx={{ fontSize: '1.25rem', fontWeight: 700 }}>
                  {currency} {money(price.annual)}
                </Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {currency} {money(annualMonthly)}/month
                </Box>
              </Box>
            </Box>
          </Box>

          {/* Price Breakdown */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
            <Box component="p" sx={{ fontWeight: 500 }}>Price Breakdown:</Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1, color: 'text.secondary' }}>
              <div>Features:</div>
              <Box sx={{ textAlign: 'right' }}>{currency} {money(price.breakdown.featureCost)}</Box>
              <div>Capacity:</div>
              <Box sx={{ textAlign: 'right' }}>{currency} {money(price.breakdown.capacityCost)}</Box>
              <div>Subtotal:</div>
              <Box sx={{ textAlign: 'right' }}>{currency} {money(preMultiplierSubtotal)}</Box>
              <div>
                {orgLevel.charAt(0).toUpperCase() + orgLevel.slice(1)} Level ({price.breakdown.levelMultiplier}x):
              </div>
              <Box sx={{ textAlign: 'right' }}>{currency} {money(price.monthly)}</Box>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Selected Features:</Box>
            {Object.entries(features).filter(([_, enabled]) => enabled).length > 0 ? (
              <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                {Object.entries(features)
                  .filter(([_, enabled]) => enabled)
                  .map(([key]) => {
                    const featurePricingMap = getFeaturePricing();
                    return (
                      <Box component="li" key={key} sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem' }}>
                        <CheckCircleIcon sx={{ height: 12, width: 12, color: 'success.main' }} />
                        {featurePricingMap[key as keyof typeof featurePricingMap]?.name}
                      </Box>
                    );
                  })}
              </Box>
            ) : (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>No additional features selected</Box>
            )}
          </Box>

          <Button
            sx={{ width: '100%', mt: 1.5, flexShrink: 0 }}
            onClick={onContinue}
            disabled={!priceValidation.valid}
          >
            Continue to Sign Up
          </Button>

          {!priceValidation.valid && (
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', textAlign: 'center', mt: 1 }}>
              Please adjust your plan configuration to meet pricing requirements
            </Box>
          )}
        </Box>
      </Card>
    </>
  );
}
