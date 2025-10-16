import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { CheckCircle2 } from "lucide-react";

// Feature pricing differs: group plans have higher feature costs
const STANDALONE_FEATURE_PRICING = {
  advanced_analytics: { name: "Advanced Analytics", price: 5000, included: false },
  mobile_money: { name: "Mobile Money Integration", price: 3000, included: false },
  sms_notifications: { name: "SMS Notifications", price: 2000, included: false },
  whatsapp_integration: { name: "WhatsApp Integration", price: 2500, included: false },
  custom_reports: { name: "Custom Reports", price: 4000, included: false },
  api_access: { name: "API Access", price: 6000, included: false },
  priority_support: { name: "Priority Support", price: 3500, included: false },
  dedicated_account_manager: { name: "Dedicated Account Manager", price: 8000, included: false },
};

const GROUP_FEATURE_PRICING = {
  advanced_analytics: { name: "Advanced Analytics", price: 15000, included: false },
  mobile_money: { name: "Mobile Money Integration", price: 9000, included: false },
  sms_notifications: { name: "SMS Notifications", price: 6000, included: false },
  whatsapp_integration: { name: "WhatsApp Integration", price: 7500, included: false },
  custom_reports: { name: "Custom Reports", price: 12000, included: false },
  api_access: { name: "API Access", price: 18000, included: false },
  priority_support: { name: "Priority Support", price: 10500, included: false },
  dedicated_account_manager: { name: "Dedicated Account Manager", price: 24000, included: false },
};

// Pricing differs: group plans are 3x more expensive
const STANDALONE_PRICING = {
  seats: {
    name: "Student Capacity",
    basePrice: 10000,
    pricePerUnit: 15,
    unit: "students",
    min: 100,
    max: 10000,
    step: 50,
  },
  storage: {
    name: "Storage",
    basePrice: 2000,
    pricePerUnit: 500,
    unit: "GB",
    min: 10,
    max: 1000,
    step: 10,
  },
};

const GROUP_PRICING = {
  seats: {
    name: "Student Capacity",
    basePrice: 30000,
    pricePerUnit: 45,
    unit: "students",
    min: 100,
    max: 10000,
    step: 50,
  },
  storage: {
    name: "Storage",
    basePrice: 6000,
    pricePerUnit: 1500,
    unit: "GB",
    min: 10,
    max: 1000,
    step: 10,
  },
  schools: {
    name: "Number of Schools",
    basePrice: 0,
    pricePerUnit: 0,
    unit: "schools",
    min: 2,
    max: 100,
    step: 1,
  },
};

// Countries with their currencies
const COUNTRIES = [
  { code: "KE", name: "Kenya", currency: "KES" },
  { code: "UG", name: "Uganda", currency: "UGX" },
  { code: "TZ", name: "Tanzania", currency: "TZS" },
  { code: "RW", name: "Rwanda", currency: "RWF" },
  { code: "NG", name: "Nigeria", currency: "NGN" },
  { code: "GH", name: "Ghana", currency: "GHS" },
  { code: "ZA", name: "South Africa", currency: "ZAR" },
];

// School levels from the system
const SCHOOL_LEVELS = [
  { value: "primary", label: "Primary School" },
  { value: "secondary", label: "Secondary School" },
  { value: "tvet", label: "TVET (Technical & Vocational)" },
  { value: "university", label: "University" },
];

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
        featureCost += featurePricing[key as keyof typeof featurePricing].price;
      }
    });

    // Calculate capacity costs (seats + storage)
    Object.entries(parameters).forEach(([key, value]) => {
      if (key === "schools") return; // handled as multiplier for group plans
      const param = pricing[key as keyof typeof pricing];
      if (param) {
        const cost = param.basePrice + Math.floor((value as number) / param.step) * param.pricePerUnit;
        capacityCost += cost;
      }
    });

    // For group plans, multiply capacity costs by number of schools
    const schoolCount = Math.max(1, parameters.schools || 1);
    const totalCapacityCost = planType === "group" ? capacityCost * schoolCount : capacityCost;

    return featureCost + totalCapacityCost;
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
    const featurePricing = getFeaturePricing();
    const selectedFeatures = Object.entries(features)
      .filter(([_, enabled]) => enabled)
      .map(([key]) => featurePricing[key as keyof typeof featurePricing].name);

    // Navigate to signup with custom plan data
    navigate("/school-admin/signup", {
      state: {
        customPlan: {
          type: planType,
          features: selectedFeatures,
          parameters,
          orgDetails,
          estimatedPrice: calculatePrice(),
        },
      },
    });
  };

  const estimatedPrice = calculatePrice();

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

      {/* Price Summary */}
      <Card className="p-6 bg-muted/50">
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-4 border-b">
            <h4 className="text-lg font-semibold">Estimated Monthly Cost</h4>
            <div className="text-right">
              <div className="text-3xl font-bold">
                {getCurrency()} {estimatedPrice.toLocaleString()}
              </div>
              <p className="text-sm text-muted-foreground">per month</p>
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
            size="lg" 
            className="w-full"
            onClick={handleContinue}
          >
            Continue to Sign Up
          </Button>
        </div>
      </Card>
    </div>
  );
}
