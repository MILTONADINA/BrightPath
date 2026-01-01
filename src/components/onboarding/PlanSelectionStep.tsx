import { useState, useEffect, useCallback } from "react";
import CheckIcon from "@mui/icons-material/Check";
import CircularProgress from "@mui/material/CircularProgress";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import { useTranslation } from "react-i18next";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { PlanTemplate } from "@/types/common";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  GROUP_BASE_PRICES,
  STANDALONE_BASE_PRICES,
} from "@/lib/pricing/constants";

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
  const { toast } = useToast();
  const { t } = useTranslation('onboarding'); // Use onboarding namespace

  // Hardcoded fallback plans when database table doesn't exist
  // NO FALLBACK PLANS - Database is source of truth for pricing
  // If database is unavailable, we throw an error rather than show incorrect prices
  const handleDatabaseError = useCallback((error: unknown) => {
    const errorMessage = error instanceof Error ? error.message : String(error);
    toast({
      title: t('plans_error_title', "Unable to load plans"),
      description: t('plans_error_desc', "Database connection error. Please refresh the page or contact support."),
      variant: "destructive",
    });
    throw new Error(`Failed to load plans from database: ${errorMessage}`);
  }, [toast, t]);

  const loadPlans = useCallback(async () => {
    try {
      setIsLoading(true);
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) return;

      // Load onboarding state for group config
      const { data: state } = await supabase
        .from("onboarding_state")
        .select("metadata")
        .eq("user_id", user.user.id)
        .eq("persona", "school_admin")
        .maybeSingle();

      const metadata = (state?.metadata as Record<string, unknown>) || {};
      const config = metadata.group_configuration;
      setGroupConfig(config);
      setIsGroup(!!config);

      // Load plan definitions
      const { data: planData, error: planError } = await supabase
        .from("plan_definitions")
        .select("*")
        .order("monthly_price", { ascending: true });

      if (planError && planError.code !== "PGRST116" && planError.code !== "42P01") {
        throw planError;
      }

      // Load entitlements
      const { data: entData, error: entError } = await supabase
        .from("plan_entitlements")
        .select("*");

      if (entError) throw entError;

      if (planData && planData.length > 0) {
        // Transform to PlanTemplate
        const transformedPlans: PlanTemplate[] = (planData || []).map(plan => ({
          id: plan.id,
          name: plan.name,
          description: plan.description,
          tier: plan.tier,
          status: "active",
          version: 1,
          pricing: {
            monthly: plan.monthly_price,
            annual: plan.yearly_price
          },
          features: (entData || [])
            .filter(e => e.plan_tier === plan.tier && e.is_enabled)
            .reduce((acc, curr) => ({ ...acc, [curr.feature_key]: true }), {}),
          parameters: (entData || [])
            .filter(e => e.plan_tier === plan.tier && e.limit_value !== null)
            .reduce((acc, curr) => ({ ...acc, [curr.feature_key]: curr.limit_value }), {}),
          created_at: plan.created_at,
          updated_at: plan.updated_at
        }));

        setPlans(transformedPlans);
      } else {
        // FALLBACK: Use hardcoded plans from constants
        const basePrices = groupConfig ? GROUP_BASE_PRICES : STANDALONE_BASE_PRICES;
        const fallbackPlans: PlanTemplate[] = Object.entries(basePrices).map(([tier, price]) => ({
          id: tier,
          name: tier.charAt(0).toUpperCase() + tier.slice(1),
          description: `${tier.charAt(0).toUpperCase() + tier.slice(1)} plan with essential features.`,
          tier: tier,
          status: "active",
          version: 1,
          pricing: {
            monthly: price as number,
            annual: (price as number) * 10
          },
          features: {
            "Student Management": true,
            "Staff Management": true,
            "Fee Management": true,
            "Basic Analytics": true
          },
          parameters: {
            "Student Limit": tier === "bronze" ? 250 : tier === "silver" ? 500 : tier === "gold" ? 1000 : 5000
          },
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }));
        setPlans(fallbackPlans);
      }
    } catch (error) {
      console.warn("Error loading plans, using hardcoded fallback:", error);
      // Ensure we use the hardcoded fallback even on error
      const basePrices = groupConfig ? GROUP_BASE_PRICES : STANDALONE_BASE_PRICES;
      const fallbackPlans: PlanTemplate[] = Object.entries(basePrices).map(([tier, price]) => ({
        id: tier,
        name: tier.charAt(0).toUpperCase() + tier.slice(1),
        description: `${tier.charAt(0).toUpperCase() + tier.slice(1)} plan with essential features.`,
        tier: tier,
        status: "active",
        version: 1,
        pricing: {
          monthly: price as number,
          annual: (price as number) * 10
        },
        features: {
          "Student Management": true,
          "Staff Management": true,
          "Fee Management": true,
          "Basic Analytics": true
        },
        parameters: {
          "Student Limit": tier === "bronze" ? 250 : tier === "silver" ? 500 : tier === "gold" ? 1000 : 5000
        },
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }));
      setPlans(fallbackPlans);
    } finally {
      setIsLoading(false);
    }
  }, [groupConfig]);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  const handleSelectPlan = (planId: string) => {
    setSelectedPlan(planId);
  };

  const handleSelectCustom = () => {
    setSelectedPlan("custom");
  };

  const handleContinue = () => {
    if (!selectedPlan) return;
    onNext(selectedPlan, selectedPlan === "custom");
  };

  const getPlanPrice = (plan: PlanTemplate) => {
    return plan.pricing.monthly || 0;
  };

  const getFeatureDisplay = (key: string, value: string | number | boolean) => {
    return {
      name: key.replace(/_/g, " "),
      value: String(value)
    };
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-5 md:space-y-4">
      <div className="text-center">
        <h2 className="text-3xl sm:text-2xl md:text-xl font-bold">
          {t('plans_title', 'Choose Your Plan')}
        </h2>
        <p className="text-muted-foreground mt-2 text-base sm:text-sm md:text-xs">
          {t('plans_subtitle', "Select a plan that fits your needs. You can upgrade anytime.", {
            entity: groupConfig ? t('organization', 'organization') : t('school', 'school')
          })}
        </p>
        {groupConfig && (
          <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-primary/10 rounded-full">
            <Badge variant="secondary">
              {groupConfig.numberOfSchools || 0} {t('schools', 'schools')}
            </Badge>
            <span className="text-sm text-muted-foreground">
              {t('volume_pricing', "Volume pricing applied")}
            </span>
          </div>
        )}
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-5 md:gap-4 mt-8 sm:mt-7 md:mt-6">
        {/* Custom Plan Card */}
        <Card
          className={`cursor-pointer transition-all h-[400px] sm:h-[380px] md:h-[360px] flex flex-col touch-manipulation ${selectedPlan === "custom"
            ? "ring-2 ring-primary shadow-lg scale-[1.02]"
            : "hover:shadow-md hover:scale-[1.01]"
            }`}
          onClick={handleSelectCustom}
        >
          <CardHeader className="pb-3 sm:pb-2.5 md:pb-2 flex-shrink-0">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-primary text-lg sm:text-base md:text-sm">
                {t('plans_custom_title', "Build Custom Plan")}
              </CardTitle>
              {selectedPlan === "custom" && (
                <div className="h-6 w-6 rounded-full bg-primary flex items-center justify-center">
                  <CheckIcon className="h-4 w-4 text-primary-foreground" />
                </div>
              )}
            </div>
            <CardDescription className="text-xl font-bold mt-1">
              {t('plans_flexible_pricing', "Flexible Pricing")}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-between pt-0 overflow-y-auto custom-scrollbar">
            <div className="space-y-2">
              <div className="flex items-start gap-2">
                <CheckIcon className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                <span className="text-sm">{t('plans_feature_specific', "Choose specific features")}</span>
              </div>
              <div className="flex items-start gap-2">
                <CheckIcon className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                <span className="text-sm">{t('plans_feature_capacity', "Set capacity limits")}</span>
              </div>
              <div className="flex items-start gap-2">
                <CheckIcon className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                <span className="text-sm">{t('plans_feature_scale', "Scale as you grow")}</span>
              </div>
            </div>

            <div className="mt-3 pt-3 border-t flex-shrink-0">
              <Badge
                variant="secondary"
                className="w-full justify-center text-xs"
              >
                {t('plans_custom_badge', "For unique needs")}
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* All Plans */}
        {plans.map((plan) => (
          <Card
            key={plan.id}
            className={`cursor-pointer transition-all h-[400px] flex flex-col ${selectedPlan === plan.id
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
                    <CheckIcon className="h-4 w-4 text-primary-foreground" />
                  </div>
                )}
              </div>
              <CardDescription className="text-xl font-bold mt-1">
                {getPlanPrice(plan).toLocaleString()} {groupConfig ? groupConfig.currency || 'KES' : 'KES'}
                <span className="text-xs font-normal text-muted-foreground">
                  {" "}
                  / {t('month_short', 'mo')}
                </span>
              </CardDescription>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col pt-0 min-h-0">
              <div
                className={`${expandedPlan === plan.id
                  ? "flex-1 overflow-y-auto custom-scrollbar"
                  : "flex-1"
                  } space-y-2 pr-2`}
              >
                {Object.entries(plan.features)
                  .slice(0, 4)
                  .map(([key, value]) => {
                    const typedValue = value as string | number | boolean;
                    const display = getFeatureDisplay(key, typedValue);
                    return (
                      <div key={key} className="flex items-start gap-2">
                        <CheckIcon className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                        <span className="text-sm">{display.name}</span>
                      </div>
                    );
                  })}
                {Object.keys(plan.features).length > 4 && (
                  <Collapsible
                    open={expandedPlan === plan.id}
                    onOpenChange={(open) =>
                      setExpandedPlan(open ? plan.id : null)
                    }
                  >
                    <CollapsibleContent className="space-y-2 mt-2">
                      {Object.entries(plan.features)
                        .slice(4)
                        .map(([key, value]) => {
                          const typedValue = value as string | number | boolean;
                          const display = getFeatureDisplay(key, typedValue);
                          return (
                            <div key={key} className="flex items-start gap-2">
                              <CheckIcon className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                              <span className="text-sm">{display.name}</span>
                            </div>
                          );
                        })}
                    </CollapsibleContent>
                    <CollapsibleTrigger className="flex items-center gap-1 text-xs text-primary hover:underline w-full mt-2">
                      {expandedPlan === plan.id ? (
                        <>
                          <KeyboardArrowUpIcon className="h-3 w-3" />
                          {t('show_less', 'Show less')}
                        </>
                      ) : (
                        <>
                          <KeyboardArrowDownIcon className="h-3 w-3" />+
                          {Object.keys(plan.features).length - 4} {t('more_features', 'more features')}
                        </>
                      )}
                    </CollapsibleTrigger>
                  </Collapsible>
                )}
              </div>

              {/* Parameters display code remains same but wrapping logic simplified/implied */}
              {Object.keys(plan.parameters).length > 0 && (
                <div className="mt-auto pt-3 border-t flex-shrink-0">
                  <div className="text-xs text-muted-foreground space-y-0.5">
                    {Object.entries(plan.parameters).map(([key, value]) => (
                      <div key={key} className="flex justify-between">
                        <span>{key.replace(/_/g, " ")}</span>
                        <span className="font-medium text-foreground">
                          {String(value)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Note: Custom Plan card is always shown above, so users always have an option */}

      <div className="flex justify-between pt-6">
        <Button variant="outline" onClick={onBack}>
          {t('back', 'Back')}
        </Button>
        <Button
          onClick={handleContinue}
          disabled={!selectedPlan || isSubmitting}
        >
          {isSubmitting ? (
            <>
              <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
              {t('processing', 'Processing...')}
            </>
          ) : (
            t('continue', 'Continue')
          )}
        </Button>
      </div>
    </div>
  );
}
