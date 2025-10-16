import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { CheckCircle2 } from "lucide-react";

const FEATURE_PRICING = {
  advanced_analytics: { name: "Advanced Analytics", price: 5000, included: false },
  mobile_money: { name: "Mobile Money Integration", price: 3000, included: false },
  sms_notifications: { name: "SMS Notifications", price: 2000, included: false },
  whatsapp_integration: { name: "WhatsApp Integration", price: 2500, included: false },
  custom_reports: { name: "Custom Reports", price: 4000, included: false },
  api_access: { name: "API Access", price: 6000, included: false },
  priority_support: { name: "Priority Support", price: 3500, included: false },
  dedicated_account_manager: { name: "Dedicated Account Manager", price: 8000, included: false },
};

const PARAMETER_PRICING = {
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

export function CustomPlanBuilder() {
  const navigate = useNavigate();
  const [planType, setPlanType] = useState<"standalone" | "group">("standalone");
  const [features, setFeatures] = useState<Record<string, boolean>>({});
  const [parameters, setParameters] = useState({
    seats: 500,
    storage: 50,
  });

  const calculatePrice = () => {
    let total = 0;

    // Add feature costs
    Object.entries(features).forEach(([key, enabled]) => {
      if (enabled && FEATURE_PRICING[key as keyof typeof FEATURE_PRICING]) {
        total += FEATURE_PRICING[key as keyof typeof FEATURE_PRICING].price;
      }
    });

    // Add parameter costs
    Object.entries(parameters).forEach(([key, value]) => {
      const param = PARAMETER_PRICING[key as keyof typeof PARAMETER_PRICING];
      if (param) {
        total += param.basePrice + Math.floor(value / param.step) * param.pricePerUnit;
      }
    });

    return total;
  };

  const handleFeatureToggle = (featureKey: string) => {
    setFeatures((prev) => ({
      ...prev,
      [featureKey]: !prev[featureKey],
    }));
  };

  const handleParameterChange = (paramKey: string, value: string) => {
    const numValue = parseInt(value) || 0;
    const param = PARAMETER_PRICING[paramKey as keyof typeof PARAMETER_PRICING];
    
    if (param) {
      const clampedValue = Math.max(param.min, Math.min(param.max, numValue));
      setParameters((prev) => ({
        ...prev,
        [paramKey]: clampedValue,
      }));
    }
  };

  const handleContinue = () => {
    const selectedFeatures = Object.entries(features)
      .filter(([_, enabled]) => enabled)
      .map(([key]) => FEATURE_PRICING[key as keyof typeof FEATURE_PRICING].name);

    // Navigate to signup with custom plan data
    navigate("/school-admin/signup", {
      state: {
        customPlan: {
          type: planType,
          features: selectedFeatures,
          parameters,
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
          {Object.entries(FEATURE_PRICING).map(([key, feature]) => (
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
                    +KES {feature.price.toLocaleString()}/month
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
          {Object.entries(PARAMETER_PRICING).map(([key, param]) => (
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
              <p className="text-sm text-muted-foreground mt-2">
                Base: KES {param.basePrice.toLocaleString()} + KES {param.pricePerUnit}/{param.step} {param.unit}
              </p>
            </Card>
          ))}
        </div>
      </div>

      {/* Price Summary */}
      <Card className="p-6 bg-muted/50">
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-4 border-b">
            <h4 className="text-lg font-semibold">Estimated Monthly Cost</h4>
            <div className="text-right">
              <div className="text-3xl font-bold">
                KES {estimatedPrice.toLocaleString()}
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
                  .map(([key]) => (
                    <li key={key} className="flex items-center gap-2 text-sm">
                      <CheckCircle2 className="h-3 w-3 text-success" />
                      {FEATURE_PRICING[key as keyof typeof FEATURE_PRICING].name}
                    </li>
                  ))}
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
