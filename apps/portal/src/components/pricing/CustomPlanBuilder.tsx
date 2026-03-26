import { useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "sonner";
import {
  STANDALONE_FEATURE_PRICING,
  GROUP_FEATURE_PRICING,
  STANDALONE_PRICING,
  GROUP_PRICING,
  COUNTRIES,
  SCHOOL_LEVELS,
  STANDALONE_BASE_PRICES,
  GROUP_BASE_PRICES,
  INSTITUTION_LEVEL_MULTIPLIERS,
  PRICING_VALIDATION,
} from "@/lib/pricing/constants";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Box } from "@mui/material";

export function CustomPlanBuilder() {
  const navigate = useNavigate();
  const [planType, setPlanType] = useState<"standalone" | "group">("standalone");
  const [features, setFeatures] = useState<Record<string, boolean>>({});
  const [parameters, setParameters] = useState({
    seats: 500,
    storage: 50,
    schools: 2,
  });
  const [orgDetails, setOrgDetails] = useState({
    country: "KE",
    currency: "KES",
    level: "secondary",
  });

  // Get pricing based on plan type
  const getPricing = () => {
    return planType === "group" ? GROUP_PRICING : STANDALONE_PRICING;
  };

  const getFeaturePricing = () => {
    return planType === "group" ? GROUP_FEATURE_PRICING : STANDALONE_FEATURE_PRICING;
  };

  const getCurrency = () => {
    const country = COUNTRIES.find(c => c.code === orgDetails.country);
    return country?.currency || "KES";
  };

  const calculatePrice = () => {
    let featureCost = 0;
    let capacityCost = 0;
    const pricing = getPricing();
    const featurePricing = getFeaturePricing();

    // Add feature costs (different for group vs standalone)
    Object.entries(features).forEach(([key, enabled]) => {
      if (enabled && featurePricing[key as keyof typeof featurePricing]) {
        const price = featurePricing[key as keyof typeof featurePricing].price;
        if (typeof price === 'number' && isFinite(price) && price >= 0) {
          featureCost += price;
        }
      }
    });

    // Calculate capacity costs (seats + storage)
    let seatCost = 0;
    let storageCost = 0;

    Object.entries(parameters).forEach(([key, value]) => {
      if (key === "schools") return; // handled separately for group plans
      const param = pricing[key as keyof typeof pricing];
      if (param) {
        const numValue = Math.max(0, Math.floor(Number(value) || 0)); // Ensure non-negative integer
        const cost = param.basePrice + Math.floor(numValue / param.step) * param.pricePerUnit;
        if (isFinite(cost) && cost >= 0) {
          if (key === "seats") {
            seatCost = cost;
          } else if (key === "storage") {
            storageCost = cost;
          }
          capacityCost += cost;
        }
      }
    });

    // For group plans, apply multi-school discount to seat component only
    const schoolCount = Math.max(1, Math.floor(Number(parameters.schools) || 1)); // Ensure valid integer
    let totalCapacityCost = capacityCost;

    if (planType === "group" && schoolCount > 1) {
      // Multi-school discount: 5% per additional school (max 20% discount)
      const discountPercent = Math.min(0.2, Math.max(0, (schoolCount - 1) * 0.05));
      const seatDiscount = seatCost * discountPercent;
      const discountedSeatCost = Math.max(0, seatCost - seatDiscount);

      // Apply discount only to seat component, multiply by school count
      totalCapacityCost = (discountedSeatCost + storageCost) * schoolCount;
    } else if (planType === "group") {
      totalCapacityCost = capacityCost * schoolCount;
    }

    // Ensure all costs are finite and non-negative
    featureCost = Math.max(0, isFinite(featureCost) ? featureCost : 0);
    totalCapacityCost = Math.max(0, isFinite(totalCapacityCost) ? totalCapacityCost : 0);

    // Apply institution level multiplier
    const levelMultiplier = INSTITUTION_LEVEL_MULTIPLIERS[orgDetails.level as keyof typeof INSTITUTION_LEVEL_MULTIPLIERS] || 1.0;
    const subtotal = Math.max(0, (featureCost + totalCapacityCost) * levelMultiplier);

    // Apply annual discount if applicable (10% discount for annual billing)
    // Note: This is for display only, actual billing handled separately
    const annualDiscount = 0.10;
    const annualPrice = Math.max(0, subtotal * 12 * (1 - annualDiscount));

    return {
      monthly: subtotal,
      annual: annualPrice,
      breakdown: {
        featureCost,
        capacityCost: totalCapacityCost,
        levelMultiplier,
        subtotal,
        annualDiscount,
      }
    };
  };

  const getPriceValidation = () => {
    const price = calculatePrice();
    const issues: string[] = [];

    // Check minimum price floor
    const minPrice = planType === "standalone"
      ? PRICING_VALIDATION.minPriceStandalone
      : PRICING_VALIDATION.minPriceGroup;

    if (price.monthly < minPrice) {
      issues.push(`Price is below minimum (${getCurrency()} ${minPrice.toLocaleString()}/month)`);
    }

    // Check against individual plan pricing
    if (planType === "standalone") {
      const basePrices = Object.values(STANDALONE_BASE_PRICES);
      const minIndividualPrice = Math.min(...basePrices);
      const maxDiscount = minIndividualPrice * (PRICING_VALIDATION.maxDiscountPercent / 100);

      if (price.monthly < minIndividualPrice - maxDiscount) {
        issues.push(`Custom plan is too cheap. Maximum discount is ${PRICING_VALIDATION.maxDiscountPercent}% from individual plans.`);
      }
    } else if (planType === "group") {
      const basePrices = Object.values(GROUP_BASE_PRICES);
      const minIndividualPrice = Math.min(...basePrices);
      const maxDiscount = minIndividualPrice * (PRICING_VALIDATION.maxDiscountPercent / 100);

      if (price.monthly < minIndividualPrice - maxDiscount) {
        issues.push(`Custom plan is too cheap. Maximum discount is ${PRICING_VALIDATION.maxDiscountPercent}% from individual plans.`);
      }

      // Validate that group plan makes sense vs sum of individual plans
      const schoolCount = Math.max(1, parameters.schools || 1);
      const minIndividualPriceTotal = minIndividualPrice * schoolCount;
      const maxDiscountTotal = minIndividualPriceTotal * (PRICING_VALIDATION.maxDiscountPercent / 100);

      if (price.monthly < minIndividualPriceTotal - maxDiscountTotal) {
        issues.push(`Group plan should cost at least ${getCurrency()} ${(minIndividualPriceTotal - maxDiscountTotal).toLocaleString()}/month for ${schoolCount} schools.`);
      }
    }

    return {
      valid: issues.length === 0,
      issues,
    };
  };

  const handleFeatureToggle = (featureKey: string) => {
    setFeatures((prev) => ({
      ...prev,
      [featureKey]: !prev[featureKey],
    }));
  };

  const handleParameterChange = (paramKey: string, value: string) => {
    const numValue = parseInt(value) || 0;
    const pricing = getPricing();
    const param = pricing[paramKey as keyof typeof pricing];

    if (param) {
      const clampedValue = Math.max(param.min, Math.min(param.max, numValue));
      setParameters((prev) => ({
        ...prev,
        [paramKey]: clampedValue,
      }));
    }
  };

  const handleContinue = () => {
    const validation = getPriceValidation();
    if (!validation.valid) {
      toast.error(validation.issues[0] || "Invalid pricing configuration");
      return;
    }

    const featurePricing = getFeaturePricing();
    const selectedFeatures = Object.entries(features)
      .filter(([_, enabled]) => enabled)
      .map(([key]) => featurePricing[key as keyof typeof featurePricing].name);

    const price = calculatePrice();

    // Navigate to signup with custom plan data
    navigate("/school-admin/signup", {
      state: {
        customPlan: {
          type: planType,
          features: selectedFeatures,
          parameters,
          orgDetails,
          estimatedPrice: price.monthly,
          estimatedAnnualPrice: price.annual,
          priceBreakdown: price.breakdown,
        },
      },
    });
  };

  const price = calculatePrice();
  const priceValidation = getPriceValidation();

  return (
    <Box sx={{ mt: 2, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Plan Type Selection */}
      <Card sx={{ p: 2 }}>
        <Label sx={{ fontSize: '1rem', fontWeight: 600, mb: 1.5, display: 'block' }}>Plan Type</Label>
        <RadioGroup value={planType} onValueChange={(value) => setPlanType(value as "standalone" | "group")}>
          <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1, mb: 1 }}>
            <RadioGroupItem value="standalone" id="standalone" />
            <Label htmlFor="standalone" sx={{ cursor: 'pointer', fontWeight: 400 }}>
              Standalone School - For individual schools
            </Label>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
            <RadioGroupItem value="group" id="group" />
            <Label htmlFor="group" sx={{ cursor: 'pointer', fontWeight: 400 }}>
              Group/Network - For school groups and networks
            </Label>
          </Box>
        </RadioGroup>
      </Card>

      {/* Features Selection */}
      <div>
        <Box component="h4" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 2 }}>Select Features</Box>
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
          {Object.entries(getFeaturePricing()).map(([key, feature]) => (
            <Card key={key} sx={{ p: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                <Checkbox
                  id={key}
                  checked={features[key] || false}
                  onCheckedChange={() => handleFeatureToggle(key)}
                />
                <Box sx={{ flex: 1 }}>
                  <Label htmlFor={key} sx={{ cursor: 'pointer', fontWeight: 500 }}>
                    {feature.name}
                  </Label>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
                    +{getCurrency()} {feature.price.toLocaleString()}/month
                  </Box>
                </Box>
              </Box>
            </Card>
          ))}
        </Box>
      </div>

      {/* Capacity Parameters */}
      <div>
        <Box component="h4" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 2 }}>Capacity Limits</Box>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
          {Object.entries(getPricing())
            .filter(([key]) => key !== "schools" || planType === "group")
            .map(([key, param]) => (
              <Card key={key} sx={{ p: 2 }}>
                <Label htmlFor={key} sx={{ fontWeight: 500 }}>
                  {param.name}
                </Label>
                <Box sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Input
                    id={key}
                    type="number"
                    min={param.min}
                    max={param.max}
                    step={param.step}
                    value={parameters[key as keyof typeof parameters]}
                    onChange={(e) => handleParameterChange(key, e.target.value)}
                    sx={{ width: 128 }}
                  />
                  <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{param.unit}</Box>
                </Box>
                {key !== "schools" && (
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 1 }}>
                    Base: {getCurrency()} {param.basePrice.toLocaleString()} + {getCurrency()} {param.pricePerUnit}/{param.step} {param.unit}
                  </Box>
                )}
              </Card>
            ))}
        </Box>
      </div>

      {/* Organization Details */}
      <Card sx={{ p: 2 }}>
        <Label sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 2, display: 'block' }}>Organization Details</Label>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
          <div>
            <Label htmlFor="country" sx={{ fontWeight: 500 }}>Country</Label>
            <select
              id="country"
              sx={{ mt: 1, width: '100%', border: 1, borderColor: 'divider', borderRadius: 1, p: 1, bgcolor: 'background.default', color: 'text.primary' }}
              value={orgDetails.country}
              onChange={(e) => {
                const country = COUNTRIES.find(c => c.code === e.target.value);
                setOrgDetails((prev) => ({
                  ...prev,
                  country: e.target.value,
                  currency: country?.currency || "KES"
                }));
              }}
            >
              {COUNTRIES.map(country => (
                <option key={country.code} value={country.code}>
                  {country.name} ({country.currency})
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="level" sx={{ fontWeight: 500 }}>School Level</Label>
            <select
              id="level"
              sx={{ mt: 1, width: '100%', border: 1, borderColor: 'divider', borderRadius: 1, p: 1, bgcolor: 'background.default', color: 'text.primary' }}
              value={orgDetails.level}
              onChange={(e) => setOrgDetails((prev) => ({ ...prev, level: e.target.value }))}
            >
              {SCHOOL_LEVELS.map(level => (
                <option key={level.value} value={level.value}>
                  {level.label}
                </option>
              ))}
            </select>
          </div>
        </Box>
      </Card>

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
                {getCurrency()} {price.monthly.toLocaleString()}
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
                  {getCurrency()} {price.annual.toLocaleString()}
                </Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {getCurrency()} {(price.annual / 12).toLocaleString()}/month
                </Box>
              </Box>
            </Box>
          </Box>

          {/* Price Breakdown */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
            <Box component="p" sx={{ fontWeight: 500 }}>Price Breakdown:</Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1, color: 'text.secondary' }}>
              <div>Features:</div>
              <Box sx={{ textAlign: 'right' }}>{getCurrency()} {price.breakdown.featureCost.toLocaleString()}</Box>
              <div>Capacity:</div>
              <Box sx={{ textAlign: 'right' }}>{getCurrency()} {price.breakdown.capacityCost.toLocaleString()}</Box>
              <div>Subtotal:</div>
              <Box sx={{ textAlign: 'right' }}>{getCurrency()} {(price.breakdown.featureCost + price.breakdown.capacityCost).toLocaleString()}</Box>
              <div>
                {orgDetails.level.charAt(0).toUpperCase() + orgDetails.level.slice(1)} Level ({price.breakdown.levelMultiplier}x):
              </div>
              <Box sx={{ textAlign: 'right' }}>{getCurrency()} {price.monthly.toLocaleString()}</Box>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Selected Features:</Box>
            {Object.entries(features).filter(([_, enabled]) => enabled).length > 0 ? (
              <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                {Object.entries(features)
                  .filter(([_, enabled]) => enabled)
                  .map(([key]) => {
                    const featurePricing = getFeaturePricing();
                    return (
                      <Box component="li" key={key} sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem' }}>
                        <CheckCircleIcon sx={{ height: 12, width: 12, color: 'success.main' }} />
                        {featurePricing[key as keyof typeof featurePricing].name}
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
            onClick={handleContinue}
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
    </Box>
  );
}
