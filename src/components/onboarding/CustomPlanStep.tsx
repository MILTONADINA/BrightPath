import { useState } from "react";
import InfoIcon from "@mui/icons-material/Info";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/useToast";
import { Box } from "@mui/material";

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
    <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 2 } }}>
      <Box sx={{ textAlign: 'center' }}>
        <Box component="h2" sx={{ fontSize: { md: '1.25rem' }, fontWeight: 700 }}>Build Your Custom Plan</Box>
        <Box component="p" sx={{ color: 'text.secondary', mt: 1, fontSize: { sm: '0.875rem' } }}>
          Select the features and capacity you need. Pay only for what you use.
        </Box>
        <Box sx={{ mt: { sm: 1.5 }, display: 'inline-flex', alignItems: 'center', gap: { sm: 0.75 }, px: { sm: 1.5 }, py: { sm: 0.75 }, borderRadius: 2, bgcolor: 'action.selected' }}>
          <InfoIcon sx={{ height: { sm: 12 }, width: { sm: 12 }, color: 'primary.main' }} />
          <Box component="span" sx={{ fontSize: { sm: '0.75rem' }, fontWeight: 500 }}>Base platform fee: 2,000 KES/month</Box>
        </Box>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(2, 1fr)' }, gap: { md: 2 } }}>
        {/* Features Section */}
        <Card>
          <CardHeader>
            <CardTitle sx={{ fontSize: { md: '1rem' } }}>Features</CardTitle>
            <CardDescription sx={{ fontSize: { sm: '0.75rem' } }}>Select the modules you need</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 1 } }}>
            {Object.entries(FEATURE_PRICING).map(([key, config]) => (
              <Box key={key} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
                  <Checkbox
                    id={key}
                    checked={features[key as keyof typeof features]}
                    onCheckedChange={() => handleFeatureToggle(key as keyof typeof features)}
                    disabled={config.included}
                  />
                  <Label
                    htmlFor={key}
                    sx={{ cursor: 'pointer', color: config.included ? 'text.secondary' : 'inherit' }}
                  >
                    {config.name}
                  </Label>
                </Box>
                <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
                  {config.included ? 'Included' : `+${config.price.toLocaleString()} KES`}
                </Box>
              </Box>
            ))}
          </CardContent>
        </Card>

        {/* Parameters Section */}
        <Card>
          <CardHeader>
            <CardTitle sx={{ fontSize: { md: '1rem' } }}>Capacity & Limits</CardTitle>
            <CardDescription sx={{ fontSize: { sm: '0.75rem' } }}>Configure your usage limits</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 1 } }}>
            {Object.entries(PARAMETER_PRICING).map(([key, config]) => (
              <Box key={key} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Label htmlFor={key}>{config.name}</Label>
                  <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {config.pricePerUnit > 0 && `${config.pricePerUnit} KES per unit`}
                  </Box>
                </Box>
                <Input
                  id={key}
                  type="number"
                  min="0"
                  value={parameters[key as keyof typeof parameters]}
                  onChange={(e) => handleParameterChange(key as keyof typeof parameters, e.target.value)}
                />
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  Cost: {(config.basePrice + (parameters[key as keyof typeof parameters] * config.pricePerUnit)).toLocaleString()} KES
                </Box>
              </Box>
            ))}
          </CardContent>
        </Card>
      </Box>

      {/* Price Summary */}
      <Card sx={{ borderColor: 'primary.main', border: '1px solid', bgcolor: 'action.hover' }}>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {/* Breakdown */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <Box component="span" sx={{ color: 'text.secondary' }}>Base Platform Fee</Box>
                <Box component="span" sx={{ fontWeight: 500 }}>2,000 KES</Box>
              </Box>
              
              {Object.entries(features).some(([key, enabled]) => 
                enabled && !FEATURE_PRICING[key as keyof typeof FEATURE_PRICING].included
              ) && (
                <>
                  <Box sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'text.secondary', textTransform: 'uppercase', mt: 1.5 }}>Selected Features</Box>
                  {Object.entries(features).map(([key, enabled]) => {
                    const config = FEATURE_PRICING[key as keyof typeof FEATURE_PRICING];
                    if (enabled && !config.included) {
                      return (
                        <Box key={key} sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                          <Box component="span" sx={{ color: 'text.secondary' }}>{config.name}</Box>
                          <Box component="span" sx={{ fontWeight: 500 }}>+{config.price.toLocaleString()} KES</Box>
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
                    const config = PARAMETER_PRICING[key as keyof typeof PARAMETER_PRICING];
                    const cost = config.basePrice + (value * config.pricePerUnit);
                    if (cost > 0) {
                      return (
                        <Box key={key} sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                          <Box component="span" sx={{ color: 'text.secondary' }}>
                            {config.name} ({value} units)
                          </Box>
                          <Box component="span" sx={{ fontWeight: 500 }}>+{cost.toLocaleString()} KES</Box>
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
                    {estimatedPrice.toLocaleString()} KES
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>per month</Box>
                </Box>
              </Box>
            </Box>
          </Box>
        </CardContent>
      </Card>

      <Box sx={{ display: 'flex', justifyContent: 'space-between', pt: 3 }}>
        <Button variant="outline" onClick={onBack}>
          Back
        </Button>
        <Button onClick={handleContinue}>
          Continue to Payment
        </Button>
      </Box>
    </Box>
  );
}
