import { useState } from "react";
import InfoIcon from "@mui/icons-material/Info";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

interface CustomPlanStepProps {
  onNext: (planConfig: CustomPlanConfig) => void;
  onBack: () => void;
}

export interface CustomPlanConfig {
  features: {
    core_sis: boolean;
    email_comms: boolean;
    sms_comms: boolean;
    fees_billing: boolean;
    mobile_money: boolean;
    exam_pdfs: boolean;
    library: boolean;
    assignments: boolean;
    advanced_timetable: boolean;
    multi_school: boolean;
    whatsapp: boolean;
    advanced_analytics: boolean;
    api_access: boolean;
    white_label: boolean;
  };
  parameters: {
    max_seats: number;
    storage_gb: number;
    sms_quota: number;
    whatsapp_quota: number;
  };
  estimatedPrice: number;
}

const FEATURE_PRICING: Record<string, { name: string; price: number; included?: boolean }> = {
  core_sis: { name: "Student Information System", price: 0, included: true },
  email_comms: { name: "Email Communications", price: 0, included: true },
  sms_comms: { name: "SMS Communications", price: 1000, included: false },
  fees_billing: { name: "Fees & Billing", price: 2000, included: false },
  mobile_money: { name: "Mobile Money Integration", price: 3000, included: false },
  exam_pdfs: { name: "Exam PDF Generation", price: 1500, included: false },
  library: { name: "Library Management", price: 1000, included: false },
  assignments: { name: "Assignments & Homework", price: 1000, included: false },
  advanced_timetable: { name: "Advanced Timetabling", price: 2500, included: false },
  multi_school: { name: "Multi-School Management", price: 5000, included: false },
  whatsapp: { name: "WhatsApp Integration", price: 2000, included: false },
  advanced_analytics: { name: "Advanced Analytics", price: 3000, included: false },
  api_access: { name: "API Access", price: 4000, included: false },
  white_label: { name: "White Label Branding", price: 5000, included: false },
};

const PARAMETER_PRICING = {
  max_seats: { name: "Student Seats", basePrice: 3000, pricePerUnit: 10 },
  storage_gb: { name: "Storage (GB)", basePrice: 500, pricePerUnit: 50 },
  sms_quota: { name: "SMS Quota", basePrice: 0, pricePerUnit: 1 },
  whatsapp_quota: { name: "WhatsApp Quota", basePrice: 0, pricePerUnit: 2 },
};

export function CustomPlanStep({ onNext, onBack }: CustomPlanStepProps) {
  const [features, setFeatures] = useState({
    core_sis: true,
    email_comms: true,
    sms_comms: false,
    fees_billing: false,
    mobile_money: false,
    exam_pdfs: false,
    library: false,
    assignments: false,
    advanced_timetable: false,
    multi_school: false,
    whatsapp: false,
    advanced_analytics: false,
    api_access: false,
    white_label: false,
  });

  const [parameters, setParameters] = useState({
    max_seats: 200,
    storage_gb: 10,
    sms_quota: 0,
    whatsapp_quota: 0,
  });

  const { toast } = useToast();

  const calculatePrice = () => {
    let total = 0;

    // Base platform fee
    const BASE_FEE = 2000;
    total += BASE_FEE;

    // Add feature prices
    Object.entries(features).forEach(([key, enabled]) => {
      if (enabled) {
        const featureConfig = FEATURE_PRICING[key as keyof typeof FEATURE_PRICING];
        if (!featureConfig.included) {
          total += featureConfig.price;
        }
      }
    });

    // Add parameter prices
    Object.entries(parameters).forEach(([key, value]) => {
      const pricing = PARAMETER_PRICING[key as keyof typeof PARAMETER_PRICING];
      total += pricing.basePrice + (value * pricing.pricePerUnit);
    });

    return total;
  };

  const handleFeatureToggle = (feature: keyof typeof features) => {
    if (feature === 'core_sis' || feature === 'email_comms') {
      toast({
        title: "Required Feature",
        description: "This feature is required and cannot be disabled",
        variant: "destructive",
      });
      return;
    }
    setFeatures(prev => ({ ...prev, [feature]: !prev[feature] }));
  };

  const handleParameterChange = (param: keyof typeof parameters, value: string) => {
    const numValue = parseInt(value) || 0;
    setParameters(prev => ({ ...prev, [param]: numValue }));
  };

  const handleContinue = () => {
    if (parameters.max_seats < 50) {
      toast({
        title: "Invalid Configuration",
        description: "Minimum 50 student seats required",
        variant: "destructive",
      });
      return;
    }

    const config: CustomPlanConfig = {
      features,
      parameters,
      estimatedPrice: calculatePrice(),
    };

    onNext(config);
  };

  const estimatedPrice = calculatePrice();

  return (
    <div className="space-y-6 sm:space-y-5 md:space-y-4">
      <div className="text-center">
        <h2 className="text-3xl sm:text-2xl md:text-xl font-bold">Build Your Custom Plan</h2>
        <p className="text-muted-foreground mt-2 text-base sm:text-sm">
          Select the features and capacity you need. Pay only for what you use.
        </p>
        <div className="mt-4 sm:mt-3 inline-flex items-center gap-2 sm:gap-1.5 px-4 sm:px-3 py-2 sm:py-1.5 bg-primary/10 rounded-full">
          <InfoIcon className="h-4 w-4 sm:h-3 sm:w-3 text-primary" />
          <span className="text-sm sm:text-xs font-medium">Base platform fee: 2,000 KES/month</span>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6 sm:gap-5 md:gap-4">
        {/* Features Section */}
        <Card>
          <CardHeader>
            <CardTitle className="text-xl sm:text-lg md:text-base">Features</CardTitle>
            <CardDescription className="text-sm sm:text-xs">Select the modules you need</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 sm:space-y-3 md:space-y-2">
            {Object.entries(FEATURE_PRICING).map(([key, config]) => (
              <div key={key} className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id={key}
                    checked={features[key as keyof typeof features]}
                    onCheckedChange={() => handleFeatureToggle(key as keyof typeof features)}
                    disabled={config.included}
                  />
                  <Label
                    htmlFor={key}
                    className={`cursor-pointer ${config.included ? 'text-muted-foreground' : ''}`}
                  >
                    {config.name}
                  </Label>
                </div>
                <span className="text-sm font-medium">
                  {config.included ? 'Included' : `+${config.price.toLocaleString()} KES`}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Parameters Section */}
        <Card>
          <CardHeader>
            <CardTitle className="text-xl sm:text-lg md:text-base">Capacity & Limits</CardTitle>
            <CardDescription className="text-sm sm:text-xs">Configure your usage limits</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 sm:space-y-3 md:space-y-2">
            {Object.entries(PARAMETER_PRICING).map(([key, config]) => (
              <div key={key} className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor={key}>{config.name}</Label>
                  <span className="text-sm text-muted-foreground">
                    {config.pricePerUnit > 0 && `${config.pricePerUnit} KES per unit`}
                  </span>
                </div>
                <Input
                  id={key}
                  type="number"
                  min="0"
                  value={parameters[key as keyof typeof parameters]}
                  onChange={(e) => handleParameterChange(key as keyof typeof parameters, e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Cost: {(config.basePrice + (parameters[key as keyof typeof parameters] * config.pricePerUnit)).toLocaleString()} KES
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Price Summary */}
      <Card className="border-primary bg-primary/5">
        <CardContent className="pt-6">
          <div className="space-y-4">
            {/* Breakdown */}
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Base Platform Fee</span>
                <span className="font-medium">2,000 KES</span>
              </div>
              
              {Object.entries(features).some(([key, enabled]) => 
                enabled && !FEATURE_PRICING[key as keyof typeof FEATURE_PRICING].included
              ) && (
                <>
                  <div className="text-xs font-semibold text-muted-foreground uppercase mt-3">Selected Features</div>
                  {Object.entries(features).map(([key, enabled]) => {
                    const config = FEATURE_PRICING[key as keyof typeof FEATURE_PRICING];
                    if (enabled && !config.included) {
                      return (
                        <div key={key} className="flex justify-between text-sm">
                          <span className="text-muted-foreground">{config.name}</span>
                          <span className="font-medium">+{config.price.toLocaleString()} KES</span>
                        </div>
                      );
                    }
                    return null;
                  })}
                </>
              )}
              
              {Object.values(parameters).some(v => v > 0) && (
                <>
                  <div className="text-xs font-semibold text-muted-foreground uppercase mt-3">Capacity Charges</div>
                  {Object.entries(parameters).map(([key, value]) => {
                    const config = PARAMETER_PRICING[key as keyof typeof PARAMETER_PRICING];
                    const cost = config.basePrice + (value * config.pricePerUnit);
                    if (cost > 0) {
                      return (
                        <div key={key} className="flex justify-between text-sm">
                          <span className="text-muted-foreground">
                            {config.name} ({value} units)
                          </span>
                          <span className="font-medium">+{cost.toLocaleString()} KES</span>
                        </div>
                      );
                    }
                    return null;
                  })}
                </>
              )}
            </div>

            <div className="border-t pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-2xl font-bold">Total Monthly Cost</h3>
                  <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                    <InfoIcon className="h-3 w-3" />
                    Subject to approval and final negotiation
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-4xl font-bold text-primary">
                    {estimatedPrice.toLocaleString()} KES
                  </p>
                  <p className="text-xs text-muted-foreground">per month</p>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-between pt-6">
        <Button variant="outline" onClick={onBack}>
          Back
        </Button>
        <Button onClick={handleContinue}>
          Continue to Payment
        </Button>
      </div>
    </div>
  );
}
