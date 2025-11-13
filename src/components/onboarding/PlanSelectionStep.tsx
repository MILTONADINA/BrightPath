import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, Loader2, ChevronDown, ChevronUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client.ts";
import { useToast } from "@/hooks/use-toast";
import { PlanTemplate } from "@/types/common";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { GROUP_BASE_PRICES, STANDALONE_BASE_PRICES } from "@/lib/pricing/constants";
import { useCallback } from "react";

interface PlanSelectionStepProps {
  onNext: (planId: string, isCustom?: boolean) => void;
  onBack: () => void;
}

export function PlanSelectionStep({ onNext, onBack }: PlanSelectionStepProps) {
  const [plans, setPlans] = useState<PlanTemplate[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting] = useState(false);
  const [expandedPlan, setExpandedPlan] = useState<string | null>(null);
  interface FeatureLevel {
    feature_key: string;
    level: string;
    description?: string | null;
    [key: string]: unknown;
  }

  interface FeatureLevelsMap {
    [featureKey: string]: {
      [level: string]: FeatureLevel;
    };
  }

  const [featureLevels, setFeatureLevels] = useState<FeatureLevelsMap>({});
  interface GroupConfig {
    numberOfSchools: number;
    currency: string;
    schools: Array<{
      name: string;
      level: string;
      country: string;
      principalName: string;
      principalEmail: string;
      principalPhone: string;
    }>;
    configured_at?: string;
    totals?: {
      schools: number;
      students: number;
      staff: number;
    };
  }
  const [groupConfig, setGroupConfig] = useState<GroupConfig | null>(null);
  const [isGroup, setIsGroup] = useState(false);
  const [showAllPlans, setShowAllPlans] = useState(false);
  const { toast } = useToast();

  const loadPlans = useCallback(async () => {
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
  }, [toast]);

  const loadFeatureLevels = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('feature_levels')
        .select('feature_key, level, description, created_at');

      if (error) throw error;

      // Group by feature_key and level
      const levelsMap: FeatureLevelsMap = {};
      (data || []).forEach((item) => {
        if (!item.feature_key || !item.level) return;
        if (!levelsMap[item.feature_key]) {
          levelsMap[item.feature_key] = {};
        }
        levelsMap[item.feature_key][item.level] = item;
      });

      setFeatureLevels(levelsMap);
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error loading feature levels:", error);
    }
  }, []);

  const loadGroupConfiguration = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Determine if this onboarding is for a group based on auth metadata
      interface UserMetadata {
        setup_type?: string;
        [key: string]: unknown;
      }
      const setupType = (user.user_metadata as UserMetadata)?.setup_type;
      if (setupType === 'group') {
        setIsGroup(true);
      }

      // Load any saved group configuration from onboarding state (optional)
      const { data, error } = await supabase
        .from('onboarding_state')
        .select('metadata')
        .eq('user_id', user.id)
        .eq('persona', 'owner')
        .maybeSingle();

      if (error) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.warn("onboarding_state not found or error:", error);
        return;
      }

      interface OnboardingMetadata {
        group_configuration?: GroupConfig;
        [key: string]: unknown;
      }
      const metadata = data?.metadata as OnboardingMetadata;
      if (metadata?.group_configuration) {
        setGroupConfig(metadata.group_configuration);
      }
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error loading group configuration:", error);
    }
  };

  useEffect(() => {
    loadPlans();
    loadFeatureLevels();
    loadGroupConfiguration();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getPlanPrice = (plan: PlanTemplate): number => {
    const planKey = plan.name.toLowerCase() as keyof typeof STANDALONE_BASE_PRICES;

    // Use GROUP_BASE_PRICES when user selected the group route, otherwise standalone
    if (isGroup) {
      return (GROUP_BASE_PRICES as Record<string, number>)[planKey] || 0;
    } else {
      return (STANDALONE_BASE_PRICES as Record<string, number>)[planKey] || 0;
    }
  };

  const getFeatureDisplay = (featureKey: string, featureValue: string | number | boolean) => {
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

  const visiblePlans = showAllPlans ? plans : plans.slice(0, 2);
  const remainingPlansCount = plans.length - 2;

  return (
    <div className="space-y-6 sm:space-y-5 md:space-y-4">
      <div className="text-center">
        <h2 className="text-3xl sm:text-2xl md:text-xl font-bold">Choose Your Plan</h2>
        <p className="text-muted-foreground mt-2 text-base sm:text-sm md:text-xs">
          Select a plan that fits your {groupConfig ? 'organization' : 'school'}'s needs. You can upgrade anytime.
        </p>
        {groupConfig && (
          <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-primary/10 rounded-full">
            <Badge variant="secondary">
              {(groupConfig?.totals?.schools ?? 0)} schools · {(groupConfig?.totals?.students ?? 0).toLocaleString()} students · {(groupConfig?.totals?.staff ?? 0).toLocaleString()} staff
            </Badge>
            <span className="text-sm text-muted-foreground">
              Volume pricing applied
            </span>
          </div>
        )}
      </div>

      <div className="grid md:grid-cols-3 gap-6 sm:gap-5 md:gap-4 mt-8 sm:mt-7 md:mt-6">
        {/* Custom Plan Card */}
        <Card
          className={`cursor-pointer transition-all h-[400px] sm:h-[380px] md:h-[360px] flex flex-col touch-manipulation ${
            selectedPlan === "custom"
              ? "ring-2 ring-primary shadow-lg scale-[1.02]"
              : "hover:shadow-md hover:scale-[1.01]"
          }`}
          onClick={handleSelectCustom}
        >
          <CardHeader className="pb-3 sm:pb-2.5 md:pb-2 flex-shrink-0">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-primary text-lg sm:text-base md:text-sm">Build Custom Plan</CardTitle>
              {selectedPlan === "custom" && (
                <div className="h-6 w-6 rounded-full bg-primary flex items-center justify-center">
                  <Check className="h-4 w-4 text-primary-foreground" />
                </div>
              )}
            </div>
            <CardDescription className="text-xl font-bold mt-1">
              Flexible Pricing
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-between pt-0 overflow-y-auto custom-scrollbar">
            <div className="space-y-2">
              <div className="flex items-start gap-2">
                <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                <span className="text-sm">Choose specific features</span>
              </div>
              <div className="flex items-start gap-2">
                <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                <span className="text-sm">Set capacity limits</span>
              </div>
              <div className="flex items-start gap-2">
                <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                <span className="text-sm">Scale as you grow</span>
              </div>
            </div>

            <div className="mt-3 pt-3 border-t flex-shrink-0">
              <Badge variant="secondary" className="w-full justify-center text-xs">
                For unique needs
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* Existing Plans */}
        {visiblePlans.map((plan) => (
          <Card
            key={plan.id}
            className={`cursor-pointer transition-all h-[400px] flex flex-col ${
              selectedPlan === plan.id
                ? "ring-2 ring-primary shadow-lg scale-[1.02]"
                : "hover:shadow-md hover:scale-[1.01]"
            }`}
            onClick={() => handleSelectPlan(plan.id)}
          >
            <CardHeader className="pb-3 flex-shrink-0">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">{plan.name}</CardTitle>
                {selectedPlan === plan.id && (
                  <div className="h-6 w-6 rounded-full bg-primary flex items-center justify-center">
                    <Check className="h-4 w-4 text-primary-foreground" />
                  </div>
                )}
              </div>
              <CardDescription className="text-xl font-bold mt-1">
                {getPlanPrice(plan).toLocaleString()} KES
                <span className="text-xs font-normal text-muted-foreground"> /mo</span>
              </CardDescription>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col pt-0 min-h-0">
              <div className={`${expandedPlan === plan.id ? 'flex-1 overflow-y-auto custom-scrollbar' : 'flex-1'} space-y-2 pr-2`}>
                {Object.entries(plan.features).slice(0, 4).map(([key, value]) => {
                  const typedValue = value as string | number | boolean;
                  const display = getFeatureDisplay(key, typedValue);
                  return (
                    <div key={key} className="flex items-start gap-2">
                      <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                      <span className="text-sm">{display.name}</span>
                    </div>
                  );
                })}
                {Object.keys(plan.features).length > 4 && (
                  <Collapsible
                    open={expandedPlan === plan.id}
                    onOpenChange={(open) => setExpandedPlan(open ? plan.id : null)}
                  >
                    <CollapsibleContent className="space-y-2 mt-2">
                      {Object.entries(plan.features).slice(4).map(([key, value]) => {
                        const typedValue = value as string | number | boolean;
                        const display = getFeatureDisplay(key, typedValue);
                        return (
                          <div key={key} className="flex items-start gap-2">
                            <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                            <span className="text-sm">{display.name}</span>
                          </div>
                        );
                      })}
                    </CollapsibleContent>
                    <CollapsibleTrigger className="flex items-center gap-1 text-xs text-primary hover:underline w-full mt-2">
                      {expandedPlan === plan.id ? (
                        <>
                          <ChevronUp className="h-3 w-3" />
                          Show less
                        </>
                      ) : (
                        <>
                          <ChevronDown className="h-3 w-3" />
                          +{Object.keys(plan.features).length - 4} more features
                        </>
                      )}
                    </CollapsibleTrigger>
                  </Collapsible>
                )}
              </div>

              {Object.keys(plan.parameters).length > 0 && (
                <div className="mt-auto pt-3 border-t flex-shrink-0">
                  <div className="text-xs text-muted-foreground space-y-0.5">
                    {Object.entries(plan.parameters).map(([key, value]) => (
                      <div key={key} className="flex justify-between">
                        <span>{key.replace(/_/g, ' ')}</span>
                        <span className="font-medium text-foreground">{String(value)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        ))}

        {/* Show More Plans Button */}
        {!showAllPlans && plans.length > 2 && (
          <Card
            className="cursor-pointer transition-all h-[400px] flex items-center justify-center hover:shadow-md hover:scale-[1.01] bg-muted/30"
            onClick={() => setShowAllPlans(true)}
          >
            <CardContent className="text-center py-8">
              <ChevronDown className="h-8 w-8 text-primary mx-auto mb-2" />
              <p className="font-semibold">+{remainingPlansCount} more plan{remainingPlansCount > 1 ? 's' : ''}</p>
              <p className="text-sm text-muted-foreground mt-1">Click to view all</p>
            </CardContent>
          </Card>
        )}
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
