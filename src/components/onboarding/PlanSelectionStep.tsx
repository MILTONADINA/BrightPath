import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, Loader2, ChevronDown, ChevronUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { PlanTemplate } from "@/types/common";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

interface PlanSelectionStepProps {
  onNext: (planId: string, isCustom?: boolean) => void;
  onBack: () => void;
}

export function PlanSelectionStep({ onNext, onBack }: PlanSelectionStepProps) {
  const [plans, setPlans] = useState<PlanTemplate[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [expandedPlan, setExpandedPlan] = useState<string | null>(null);
  const [featureLevels, setFeatureLevels] = useState<Record<string, any>>({});
  const [groupConfig, setGroupConfig] = useState<any>(null);
  const { toast } = useToast();

  useEffect(() => {
    loadPlans();
    loadFeatureLevels();
    loadGroupConfiguration();
  }, []);

  const loadGroupConfiguration = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('onboarding_state')
        .select('metadata')
        .eq('user_id', user.id)
        .eq('persona', 'owner')
        .single();

      if (error) throw error;
      
      const metadata = data?.metadata as any;
      if (metadata?.group_configuration) {
        setGroupConfig(metadata.group_configuration);
      }
    } catch (error) {
      console.error("Error loading group configuration:", error);
    }
  };

  const calculateGroupPricing = (basePrice: number): number => {
    if (!groupConfig) return basePrice;

    const { totals } = groupConfig;
    const totalUsers = totals.students + totals.staff;
    
    // Volume-based pricing multipliers
    let multiplier = 1;
    
    // School count multiplier
    if (totals.schools >= 10) {
      multiplier *= totals.schools * 0.85; // 15% discount per school
    } else if (totals.schools >= 5) {
      multiplier *= totals.schools * 0.90; // 10% discount per school
    } else {
      multiplier *= totals.schools;
    }
    
    // User volume multiplier (base per-user cost)
    const perUserCost = totalUsers >= 5000 ? 0.8 : totalUsers >= 2000 ? 1 : totalUsers >= 1000 ? 1.2 : 1.5;
    multiplier *= perUserCost;
    
    return Math.round(basePrice * multiplier);
  };

  const getPlanPrice = (plan: PlanTemplate): number => {
    const basePrice = plan.pricing.base_monthly || plan.pricing.monthly || 0;
    return groupConfig ? calculateGroupPricing(basePrice) : basePrice;
  };

  const loadPlans = async () => {
    try {
      const { data, error } = await supabase
        .from('plan_templates')
        .select(`
          id,
          name,
          status,
          pricing,
          features,
          parameters,
          version,
          created_at,
          updated_at
        `)
        .eq('status', 'active')
        .order('pricing->monthly', { ascending: true })
        .limit(20);

      if (error) throw error;
      setPlans((data || []) as PlanTemplate[]);
    } catch (error) {
      toast({
        title: "Error loading plans",
        description: error instanceof Error ? error.message : "Failed to load plans",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const loadFeatureLevels = async () => {
    try {
      const { data, error } = await supabase
        .from('feature_levels')
        .select('*');

      if (error) throw error;
      
      // Group by feature_key and level
      const levelsMap: Record<string, any> = {};
      (data || []).forEach((item: any) => {
        if (!levelsMap[item.feature_key]) {
          levelsMap[item.feature_key] = {};
        }
        levelsMap[item.feature_key][item.level] = item;
      });
      
      setFeatureLevels(levelsMap);
    } catch (error) {
      console.error("Error loading feature levels:", error);
    }
  };

  const getFeatureDisplay = (featureKey: string, featureValue: any) => {
    if (typeof featureValue === 'string') {
      // It's a level
      const levelData = featureLevels[featureKey]?.[featureValue];
      return {
        name: levelData?.description || featureKey.replace(/_/g, ' '),
        level: featureValue,
        capabilities: levelData?.capabilities || []
      };
    }
    // Boolean or number
    return {
      name: featureKey.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()),
      level: featureValue === true ? 'included' : 'value',
      capabilities: [],
      value: typeof featureValue === 'number' ? featureValue : null
    };
  };

  const handleSelectPlan = (planId: string) => {
    setSelectedPlan(planId);
  };

  const handleSelectCustom = () => {
    setSelectedPlan("custom");
  };

  const handleContinue = () => {
    if (!selectedPlan) {
      toast({
        title: "Please select a plan",
        description: "You must choose a subscription plan to continue",
        variant: "destructive",
      });
      return;
    }
    onNext(selectedPlan, selectedPlan === "custom");
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold">Choose Your Plan</h2>
        <p className="text-muted-foreground mt-2">
          Select a plan that fits your {groupConfig ? 'organization' : 'school'}'s needs. You can upgrade anytime.
        </p>
        {groupConfig && (
          <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-primary/10 rounded-full">
            <Badge variant="secondary">
              {groupConfig.totals.schools} schools · {groupConfig.totals.students.toLocaleString()} students · {groupConfig.totals.staff.toLocaleString()} staff
            </Badge>
            <span className="text-sm text-muted-foreground">
              Volume pricing applied
            </span>
          </div>
        )}
      </div>

      <div className="grid md:grid-cols-3 gap-6 mt-8">
        {/* Custom Plan Card */}
        <Card
          className={`cursor-pointer transition-all ${
            selectedPlan === "custom"
              ? "ring-2 ring-primary shadow-lg scale-[1.02]"
              : "hover:shadow-md hover:scale-[1.01]"
          }`}
          onClick={handleSelectCustom}
        >
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-primary">Build Custom Plan</CardTitle>
              {selectedPlan === "custom" && (
                <div className="h-6 w-6 rounded-full bg-primary flex items-center justify-center">
                  <Check className="h-4 w-4 text-primary-foreground" />
                </div>
              )}
            </div>
            <CardDescription className="text-2xl font-bold mt-2">
              Flexible Pricing
              <span className="text-sm font-normal text-muted-foreground block mt-1">
                Pay for what you need
              </span>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <h4 className="font-semibold text-sm">Customize Everything:</h4>
              <div className="flex items-start gap-2">
                <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                <span className="text-sm">Choose specific features you need</span>
              </div>
              <div className="flex items-start gap-2">
                <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                <span className="text-sm">Set your own capacity limits</span>
              </div>
              <div className="flex items-start gap-2">
                <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                <span className="text-sm">Scale as you grow</span>
              </div>
              <div className="flex items-start gap-2">
                <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                <span className="text-sm">No unnecessary extras</span>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t">
              <Badge variant="secondary" className="w-full justify-center">
                Recommended for unique needs
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* Existing Plans */}
        {plans.map((plan) => (
          <Card
            key={plan.id}
            className={`cursor-pointer transition-all ${
              selectedPlan === plan.id
                ? "ring-2 ring-primary shadow-lg scale-[1.02]"
                : "hover:shadow-md hover:scale-[1.01]"
            }`}
            onClick={() => handleSelectPlan(plan.id)}
          >
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>{plan.name}</CardTitle>
                {selectedPlan === plan.id && (
                  <div className="h-6 w-6 rounded-full bg-primary flex items-center justify-center">
                    <Check className="h-4 w-4 text-primary-foreground" />
                  </div>
                )}
              </div>
              <CardDescription className="text-2xl font-bold mt-2">
                {getPlanPrice(plan).toLocaleString()} KES
                <span className="text-sm font-normal text-muted-foreground">
                  /month
                </span>
                {groupConfig && (
                  <div className="text-xs text-muted-foreground font-normal mt-1">
                    Base: {(plan.pricing.base_monthly || plan.pricing.monthly || 0).toLocaleString()} KES
                  </div>
                )}
              </CardDescription>
              {(plan.pricing.base_annual || plan.pricing.annual) && (
                <p className="text-sm text-muted-foreground">
                  or {calculateGroupPricing(plan.pricing.base_annual || plan.pricing.annual || 0).toLocaleString()} KES/year
                  {groupConfig && " (volume discount)"}
                </p>
              )}
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {/* Features Section */}
                <div className="space-y-3">
                  <h4 className="font-semibold text-sm">Features:</h4>
                  <div className="space-y-2">
                    {Object.entries(plan.features).map(([key, value]) => {
                      const display = getFeatureDisplay(key, value);
                      return (
                        <div key={key}>
                          <div className="flex items-start gap-2">
                            <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-medium">{display.name}</span>
                                {display.level !== 'included' && display.level !== 'value' && (
                                  <Badge variant="secondary" className="text-xs capitalize">
                                    {display.level}
                                  </Badge>
                                )}
                                {display.value !== null && (
                                  <span className="text-xs text-muted-foreground">
                                    ({display.value})
                                  </span>
                                )}
                              </div>
                              
                              {/* Show capabilities if available */}
                              {display.capabilities.length > 0 && (
                                <Collapsible 
                                  open={expandedPlan === `${plan.id}-${key}`}
                                  onOpenChange={(open) => setExpandedPlan(open ? `${plan.id}-${key}` : null)}
                                  className="mt-1"
                                >
                                  <CollapsibleTrigger className="flex items-center gap-1 text-xs text-primary hover:underline">
                                    {expandedPlan === `${plan.id}-${key}` ? (
                                      <>
                                        <ChevronUp className="h-3 w-3" />
                                        Hide details
                                      </>
                                    ) : (
                                      <>
                                        <ChevronDown className="h-3 w-3" />
                                        Show capabilities
                                      </>
                                    )}
                                  </CollapsibleTrigger>
                                  <CollapsibleContent className="mt-1">
                                    <ul className="pl-4 space-y-1">
                                      {display.capabilities.map((cap: string, idx: number) => (
                                        <li key={idx} className="text-xs text-muted-foreground">
                                          • {cap.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase())}
                                        </li>
                                      ))}
                                    </ul>
                                  </CollapsibleContent>
                                </Collapsible>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Parameters Section */}
                {Object.keys(plan.parameters).length > 0 && (
                  <div className="pt-4 border-t">
                    <h4 className="font-semibold text-sm mb-2">Capacity & Limits:</h4>
                    <div className="space-y-2">
                      {Object.entries(plan.parameters).map(([key, value]) => (
                        <div key={key} className="text-sm flex justify-between">
                          <span className="text-muted-foreground">
                            {key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}:
                          </span>
                          <span className="font-medium">{String(value)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {plans.length === 0 && (
        <div className="text-center py-12">
          <p className="text-muted-foreground">No plans available at this time.</p>
          <p className="text-sm text-muted-foreground mt-2">
            Please contact support for assistance.
          </p>
        </div>
      )}

      <div className="flex justify-between pt-6">
        <Button variant="outline" onClick={onBack}>
          Back
        </Button>
        <Button onClick={handleContinue} disabled={!selectedPlan || isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Processing...
            </>
          ) : (
            "Continue"
          )}
        </Button>
      </div>
    </div>
  );
}
