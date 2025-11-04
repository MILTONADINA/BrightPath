import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { CheckCircle2, AlertCircle } from "lucide-react";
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
import { AlertCircle } from "lucide-react";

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
    <div className="mt-4 space-y-6">
      {/* Plan Type Selection */}
      <Card className="p-4">
        <Label className="text-base font-semibold mb-3 block">Plan Type</Label>
        <RadioGroup value={planType} onValueChange={(value) => setPlanType(value as "standalone" | "group")}>
          <div className="flex items-center space-x-2 mb-2">
            <RadioGroupItem value="standalone" id="standalone" />
            <Label htmlFor="standalone" className="cursor-pointer font-normal">
              Standalone School - For individual schools
            </Label>
          </div>
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="group" id="group" />
            <Label htmlFor="group" className="cursor-pointer font-normal">
              Group/Network - For school groups and networks
            </Label>
          </div>
        </RadioGroup>
      </Card>

      {/* Features Selection */}
      <div>
        <h4 className="text-lg font-semibold mb-4">Select Features</h4>
        <div className="grid gap-3 md:grid-cols-2">
          {Object.entries(getFeaturePricing()).map(([key, feature]) => (
            <Card key={key} className="p-4">
              <div className="flex items-start gap-3">
                <Checkbox
                  id={key}
                  checked={features[key] || false}
                  onCheckedChange={() => handleFeatureToggle(key)}
                />
                <div className="flex-1">
                  <Label htmlFor={key} className="cursor-pointer font-medium">
                    {feature.name}
                  </Label>
                  <p className="text-sm text-muted-foreground mt-1">
                    +{getCurrency()} {feature.price.toLocaleString()}/month
                  </p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>

      {/* Capacity Parameters */}
      <div>
        <h4 className="text-lg font-semibold mb-4">Capacity Limits</h4>
        <div className="grid gap-4 md:grid-cols-2">
          {Object.entries(getPricing())
            .filter(([key]) => key !== "schools" || planType === "group")
            .map(([key, param]) => (
              <Card key={key} className="p-4">
                <Label htmlFor={key} className="font-medium">
                  {param.name}
                </Label>
                <div className="mt-2 flex items-center gap-2">
                  <Input
                    id={key}
                    type="number"
                    min={param.min}
                    max={param.max}
                    step={param.step}
                    value={parameters[key as keyof typeof parameters]}
                    onChange={(e) => handleParameterChange(key, e.target.value)}
                    className="w-32"
                  />
                  <span className="text-sm text-muted-foreground">{param.unit}</span>
                </div>
                {key !== "schools" && (
                  <p className="text-sm text-muted-foreground mt-2">
                    Base: {getCurrency()} {param.basePrice.toLocaleString()} + {getCurrency()} {param.pricePerUnit}/{param.step} {param.unit}
                  </p>
                )}
              </Card>
            ))}
        </div>
      </div>

      {/* Organization Details */}
      <Card className="p-4">
        <Label className="text-lg font-semibold mb-4 block">Organization Details</Label>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <Label htmlFor="country" className="font-medium">Country</Label>
            <select
              id="country"
              className="mt-2 w-full border rounded-md p-2 bg-background text-foreground"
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
            <Label htmlFor="level" className="font-medium">School Level</Label>
            <select
              id="level"
              className="mt-2 w-full border rounded-md p-2 bg-background text-foreground"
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
        </div>
      </Card>

      {/* Price Validation Warnings */}
      {!priceValidation.valid && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            <p className="font-medium mb-1">Pricing Validation Issues:</p>
            <ul className="list-disc list-inside text-sm space-y-1">
              {priceValidation.issues.map((issue, idx) => (
                <li key={idx}>{issue}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {/* Price Summary */}
      <Card className="p-6 bg-muted/50">
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-4 border-b">
            <h4 className="text-lg font-semibold">Estimated Monthly Cost</h4>
            <div className="text-right">
              <div className="text-3xl font-bold">
                {getCurrency()} {price.monthly.toLocaleString()}
              </div>
              <p className="text-sm text-muted-foreground">per month</p>
            </div>
          </div>

          {/* Annual Pricing */}
          <div className="pb-4 border-b">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Annual Billing (Save 10%)</p>
                <p className="text-sm text-muted-foreground">Billed annually</p>
              </div>
              <div className="text-right">
                <div className="text-xl font-bold">
                  {getCurrency()} {price.annual.toLocaleString()}
                </div>
                <p className="text-sm text-muted-foreground">
                  {getCurrency()} {(price.annual / 12).toLocaleString()}/month
                </p>
              </div>
            </div>
          </div>

          {/* Price Breakdown */}
          <div className="space-y-2 text-sm">
            <p className="font-medium">Price Breakdown:</p>
            <div className="grid grid-cols-2 gap-2 text-muted-foreground">
              <div>Features:</div>
              <div className="text-right">{getCurrency()} {price.breakdown.featureCost.toLocaleString()}</div>
              <div>Capacity:</div>
              <div className="text-right">{getCurrency()} {price.breakdown.capacityCost.toLocaleString()}</div>
              <div>Subtotal:</div>
              <div className="text-right">{getCurrency()} {(price.breakdown.featureCost + price.breakdown.capacityCost).toLocaleString()}</div>
              <div>
                {orgDetails.level.charAt(0).toUpperCase() + orgDetails.level.slice(1)} Level ({price.breakdown.levelMultiplier}x):
              </div>
              <div className="text-right">{getCurrency()} {price.monthly.toLocaleString()}</div>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">Selected Features:</p>
            {Object.entries(features).filter(([_, enabled]) => enabled).length > 0 ? (
              <ul className="space-y-1">
                {Object.entries(features)
                  .filter(([_, enabled]) => enabled)
                  .map(([key]) => {
                    const featurePricing = getFeaturePricing();
                    return (
                      <li key={key} className="flex items-center gap-2 text-sm">
                        <CheckCircle2 className="h-3 w-3 text-success" />
                        {featurePricing[key as keyof typeof featurePricing].name}
                      </li>
                    );
                  })}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No additional features selected</p>
            )}
          </div>

          <Button
            className="w-full mt-3 flex-shrink-0"
            onClick={handleContinue}
            disabled={!priceValidation.valid}
          >
            Continue to Sign Up
          </Button>

          {!priceValidation.valid && (
            <p className="text-xs text-muted-foreground text-center mt-2">
              Please adjust your plan configuration to meet pricing requirements
            </p>
          )}
        </div>
      </Card>
    </div>
  );
}
