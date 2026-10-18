import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "sonner";
import { COUNTRIES, SCHOOL_LEVELS } from "@/lib/pricing/constants";
import { Box } from "@mui/material";
import {
  calculatePrice,
  getPriceValidation,
  getPricing,
  getFeaturePricing,
  getCurrency,
  type PlanParameters,
  type OrgDetails,
} from "./PlanPricingLogic";
import { PlanPriceSummary } from "./PlanPriceSummary";
import { formatExactMoneyForDisplay } from "@/lib/exact-money-display";

const displayMoney = (value: string) => formatExactMoneyForDisplay(value) ?? "unavailable";

export function CustomPlanBuilder() {
  const navigate = useNavigate();
  const [planType, setPlanType] = useState<"standalone" | "group">("standalone");
  const [features, setFeatures] = useState<Record<string, boolean>>({});
  const [parameters, setParameters] = useState<PlanParameters>({
    seats: 500,
    storage: 50,
    schools: 2,
  });
  const [orgDetails, setOrgDetails] = useState<OrgDetails>({
    country: "KE",
    currency: "KES",
    level: "secondary",
  });

  const currency = getCurrency(orgDetails.country);

  const handleFeatureToggle = (featureKey: string) => {
    setFeatures((prev) => ({ ...prev, [featureKey]: !prev[featureKey] }));
  };

  const handleParameterChange = (paramKey: string, value: string) => {
    const numValue = parseInt(value) || 0;
    const pricing = getPricing(planType);
    const param = pricing[paramKey as keyof typeof pricing];
    if (param) {
      const clampedValue = Math.max(param.min, Math.min(param.max, numValue));
      setParameters((prev) => ({ ...prev, [paramKey]: clampedValue }));
    }
  };

  const handleContinue = () => {
    const price = calculatePrice(planType, features, parameters, orgDetails);
    const validation = getPriceValidation(planType, price, parameters, currency);
    if (!validation.valid) {
      toast.error(validation.issues[0] || "Invalid pricing configuration");
      return;
    }

    const featurePricingMap = getFeaturePricing(planType);
    const selectedFeatures = Object.entries(features)
      .filter(([_, enabled]) => enabled)
      .map(([key]) => featurePricingMap[key as keyof typeof featurePricingMap].name);

    void navigate("/school-admin/signup", { // void: router navigation does not reject unhandled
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

  const price = calculatePrice(planType, features, parameters, orgDetails);
  const priceValidation = getPriceValidation(planType, price, parameters, currency);
  const featurePricingMap = getFeaturePricing(planType);
  const pricingParams = getPricing(planType);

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
          {Object.entries(featurePricingMap).map(([key, feature]) => (
            <Card key={key} sx={{ p: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                <Checkbox id={key} checked={features[key] || false} onCheckedChange={() => handleFeatureToggle(key)} />
                <Box sx={{ flex: 1 }}>
                  <Label htmlFor={key} sx={{ cursor: 'pointer', fontWeight: 500 }}>{feature.name}</Label>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
                    +{currency} {displayMoney(feature.price)}/month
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
          {Object.entries(pricingParams)
            .filter(([key]) => key !== "schools" || planType === "group")
            .map(([key, param]) => (
              <Card key={key} sx={{ p: 2 }}>
                <Label htmlFor={key} sx={{ fontWeight: 500 }}>{param.name}</Label>
                <Box sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Input id={key} type="number" min={param.min} max={param.max} step={param.step}
                    value={parameters[key as keyof typeof parameters]}
                    onChange={(e) => handleParameterChange(key, e.target.value)} sx={{ width: 128 }} />
                  <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{param.unit}</Box>
                </Box>
                {key !== "schools" && (
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 1 }}>
                    Base: {currency} {displayMoney(param.basePrice)} + {currency} {displayMoney(param.pricePerUnit)}/{param.step} {param.unit}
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
            <select id="country" value={orgDetails.country}
              onChange={(e) => {
                const country = COUNTRIES.find(c => c.code === e.target.value);
                setOrgDetails((prev) => ({ ...prev, country: e.target.value, currency: country?.currency || "KES" }));
              }}>
              {COUNTRIES.map(country => (
                <option key={country.code} value={country.code}>{country.name} ({country.currency})</option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="level" sx={{ fontWeight: 500 }}>School Level</Label>
            <select id="level" value={orgDetails.level}
              onChange={(e) => setOrgDetails((prev) => ({ ...prev, level: e.target.value }))}>
              {SCHOOL_LEVELS.map(level => (
                <option key={level.value} value={level.value}>{level.label}</option>
              ))}
            </select>
          </div>
        </Box>
      </Card>

      <PlanPriceSummary
        price={price}
        priceValidation={priceValidation}
        currency={currency}
        orgLevel={orgDetails.level}
        features={features}
        getFeaturePricing={() => featurePricingMap}
        onContinue={handleContinue}
      />
    </Box>
  );
}
