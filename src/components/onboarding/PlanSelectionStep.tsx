import { useState, useEffect, useCallback } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, Loader2, ChevronDown, ChevronUp } from "lucide-react";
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
  const [showAllPlans, setShowAllPlans] = useState(false);
  const { toast } = useToast();

  // Hardcoded fallback plans when database table doesn't exist
  const getFallbackPlans = useCallback((forGroup: boolean): PlanTemplate[] => {
    const now = new Date().toISOString();
    const standalonePlans: PlanTemplate[] = [
      {
        id: "bronze",
        name: "Bronze",
        status: "active",
        tier: "basic",
        version: 1,
        pricing: { monthly: 30000, annual: 324000 },
        features: {
          student_management: true,
          attendance: true,
          basic_reports: true,
          email_notifications: true,
        },
        parameters: { max_students: 500, max_staff: 50, storage_gb: 10 },
        created_at: now,
        updated_at: now,
      },
      {
        id: "silver",
        name: "Silver",
        status: "active",
        tier: "standard",
        version: 1,
        pricing: { monthly: 50000, annual: 540000 },
        features: {
          student_management: true,
          attendance: true,
          basic_reports: true,
          email_notifications: true,
          sms_notifications: true,
          fee_management: true,
          gradebook: true,
        },
        parameters: { max_students: 1000, max_staff: 100, storage_gb: 25 },
        created_at: now,
        updated_at: now,
      },
      {
        id: "gold",
        name: "Gold",
        status: "active",
        tier: "advanced",
        version: 1,
        pricing: { monthly: 90000, annual: 972000 },
        features: {
          student_management: true,
          attendance: true,
          basic_reports: true,
          email_notifications: true,
          sms_notifications: true,
          fee_management: true,
          gradebook: true,
          mobile_money: true,
          advanced_analytics: true,
          custom_reports: true,
        },
        parameters: { max_students: 2500, max_staff: 250, storage_gb: 50 },
        created_at: now,
        updated_at: now,
      },
      {
        id: "platinum",
        name: "Platinum",
        status: "active",
        tier: "enterprise",
        version: 1,
        pricing: { monthly: 150000, annual: 1620000 },
        features: {
          student_management: true,
          attendance: true,
          basic_reports: true,
          email_notifications: true,
          sms_notifications: true,
          fee_management: true,
          gradebook: true,
          mobile_money: true,
          advanced_analytics: true,
          custom_reports: true,
          whatsapp_integration: true,
          api_access: true,
          priority_support: true,
        },
        parameters: { max_students: 10000, max_staff: 1000, storage_gb: 200 },
        created_at: now,
        updated_at: now,
      },
    ];

    const groupPlans: PlanTemplate[] = [
      {
        id: "bronze-group",
        name: "Bronze (Group)",
        status: "active",
        tier: "basic",
        version: 1,
        pricing: { monthly: 90000, annual: 972000 },
        features: {
          student_management: true,
          attendance: true,
          basic_reports: true,
          email_notifications: true,
          multi_school: true,
          network_dashboard: true,
        },
        parameters: {
          max_students: 1500,
          max_staff: 150,
          max_schools: 5,
          storage_gb: 30,
        },
        created_at: now,
        updated_at: now,
      },
      {
        id: "silver-group",
        name: "Silver (Group)",
        status: "active",
        tier: "standard",
        version: 1,
        pricing: { monthly: 150000, annual: 1620000 },
        features: {
          student_management: true,
          attendance: true,
          basic_reports: true,
          email_notifications: true,
          sms_notifications: true,
          fee_management: true,
          multi_school: true,
          network_dashboard: true,
        },
        parameters: {
          max_students: 3000,
          max_staff: 300,
          max_schools: 10,
          storage_gb: 75,
        },
        created_at: now,
        updated_at: now,
      },
      {
        id: "gold-group",
        name: "Gold (Group)",
        status: "active",
        tier: "advanced",
        version: 1,
        pricing: { monthly: 250000, annual: 2700000 },
        features: {
          student_management: true,
          attendance: true,
          basic_reports: true,
          email_notifications: true,
          sms_notifications: true,
          fee_management: true,
          mobile_money: true,
          advanced_analytics: true,
          multi_school: true,
          network_dashboard: true,
          centralized_billing: true,
        },
        parameters: {
          max_students: 7500,
          max_staff: 750,
          max_schools: 25,
          storage_gb: 150,
        },
        created_at: now,
        updated_at: now,
      },
      {
        id: "platinum-group",
        name: "Platinum (Group)",
        status: "active",
        tier: "enterprise",
        version: 1,
        pricing: { monthly: 350000, annual: 3780000 },
        features: {
          student_management: true,
          attendance: true,
          basic_reports: true,
          email_notifications: true,
          sms_notifications: true,
          fee_management: true,
          mobile_money: true,
          advanced_analytics: true,
          whatsapp_integration: true,
          api_access: true,
          priority_support: true,
          multi_school: true,
          network_dashboard: true,
          centralized_billing: true,
        },
        parameters: {
          max_students: 30000,
          max_staff: 3000,
          max_schools: 100,
          storage_gb: 500,
        },
        created_at: now,
        updated_at: now,
      },
    ];

    return forGroup ? groupPlans : standalonePlans;
  }, []);

  const loadPlans = useCallback(async () => {
    try {
      // Query plan_templates from the database - now has proper schema
      const { data, error } = await supabase
        .from("plan_templates")
        .select(
          `
          id,
          name,
          description,
          status,
          tier,
          pricing,
          features,
          parameters,
          version,
          is_group_plan,
          created_at,
          updated_at
        `
        )
        .eq("status", "active")
        .eq("is_group_plan", isGroup)
        .order("pricing->monthly", { ascending: true });

      if (error) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.warn(
          "Error loading plans from database, using fallback:",
          error
        );
        setPlans(getFallbackPlans(isGroup));
      } else if (!data || data.length === 0) {
        // No plans in database, use fallback
        setPlans(getFallbackPlans(isGroup));
      } else {
        // Map database data to PlanTemplate format
        const mappedPlans: PlanTemplate[] = data.map((plan) => ({
          id: plan.id,
          name: plan.name,
          status: (plan.status as "active" | "draft" | "archived") || "active",
          version: plan.version || 1,
          pricing: (plan.pricing as { monthly?: number; annual?: number }) || {
            monthly: 0,
            annual: 0,
          },
          features: (plan.features as Record<string, boolean>) || {},
          parameters:
            (plan.parameters as Record<string, number | string>) || {},
          created_at: plan.created_at || new Date().toISOString(),
          updated_at: plan.updated_at || new Date().toISOString(),
        }));
        setPlans(mappedPlans);
      }
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to load plans:", error);
      setPlans(getFallbackPlans(isGroup));
    } finally {
      setIsLoading(false);
    }
  }, [getFallbackPlans, isGroup]);

  const loadFeatureLevels = useCallback(async () => {
    try {
      // feature_levels table columns: id, feature_key, tier, is_enabled, limit_value, created_at
      // No 'description' column exists - we'll use the data we have
      const { data, error } = await supabase
        .from("feature_levels")
        .select("id, feature_key, tier, is_enabled, limit_value, created_at");

      if (error || !data) {
        // Silently fail - table may not exist or have data
        return;
      }

      // Group by feature_key and tier
      const levelsMap: FeatureLevelsMap = {};
      data.forEach((item) => {
        if (!item.feature_key || !item.tier) return;
        if (!levelsMap[item.feature_key]) {
          levelsMap[item.feature_key] = {};
        }
        levelsMap[item.feature_key][item.tier] = {
          feature_key: item.feature_key,
          level: item.tier, // map 'tier' to 'level' for UI compatibility
          description: null,
        };
      });

      setFeatureLevels(levelsMap);
    } catch {
      // Silently fail - features will show with basic formatting
    }
  }, []);

  const loadGroupConfiguration = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      // Determine if this onboarding is for a group based on auth metadata
      interface UserMetadata {
        setup_type?: string;
        [key: string]: unknown;
      }
      const setupType = (user.user_metadata as UserMetadata)?.setup_type;
      if (setupType === "group") {
        setIsGroup(true);
      }

      // Load any saved group configuration from onboarding state (optional)
      const { data, error } = await supabase
        .from("onboarding_state")
        .select("metadata")
        .eq("user_id", user.id)
        .eq("persona", "school_admin")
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

      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.info("PlanSelectionStep: Onboarding metadata loaded", {
        hasGroupConfig: !!metadata?.group_configuration,
        setupType,
        isGroup: metadata?.group_configuration ? true : setupType === "group",
      });

      if (metadata?.group_configuration) {
        setGroupConfig(metadata.group_configuration);
        setIsGroup(true); // Ensure plans are loaded for group context if config exists
        prodConsole.info("PlanSelectionStep: Set isGroup=true from metadata");
      }
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error loading group configuration:", error);
    }
  }, []);

  useEffect(() => {
    loadPlans();
    loadFeatureLevels();
    loadGroupConfiguration();
  }, [loadPlans, loadFeatureLevels, loadGroupConfiguration]);

  const getPlanPrice = (plan: PlanTemplate): number => {
    // First check if plan has pricing directly (from fallback plans or DB)
    if (
      plan.pricing &&
      typeof plan.pricing === "object" &&
      "monthly" in plan.pricing
    ) {
      return (plan.pricing as { monthly: number }).monthly || 0;
    }

    // Fall back to constants lookup for legacy compatibility
    const planKey = plan.name
      .toLowerCase()
      .replace(/\s*\(group\)/i, "") as keyof typeof STANDALONE_BASE_PRICES;

    // Use GROUP_BASE_PRICES when user selected the group route, otherwise standalone
    if (isGroup) {
      return (GROUP_BASE_PRICES as Record<string, number>)[planKey] || 0;
    } else {
      return (STANDALONE_BASE_PRICES as Record<string, number>)[planKey] || 0;
    }
  };

  const getFeatureDisplay = (
    featureKey: string,
    featureValue: string | number | boolean
  ) => {
    if (typeof featureValue === "string") {
      // It's a level
      const levelData = featureLevels[featureKey]?.[featureValue];
      return {
        name: levelData?.description || featureKey.replace(/_/g, " "),
        level: featureValue,
        capabilities: levelData?.capabilities || [],
      };
    }
    // Boolean or number
    return {
      name: featureKey
        .replace(/_/g, " ")
        .replace(/\b\w/g, (l: string) => l.toUpperCase()),
      level: featureValue === true ? "included" : "value",
      capabilities: [],
      value: typeof featureValue === "number" ? featureValue : null,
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
        <h2 className="text-3xl sm:text-2xl md:text-xl font-bold">
          Choose Your Plan
        </h2>
        <p className="text-muted-foreground mt-2 text-base sm:text-sm md:text-xs">
          Select a plan that fits your {groupConfig ? "organization" : "school"}
          's needs. You can upgrade anytime.
        </p>
        {groupConfig && (
          <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-primary/10 rounded-full">
            <Badge variant="secondary">
              {groupConfig?.totals?.schools ?? 0} schools ·{" "}
              {(groupConfig?.totals?.students ?? 0).toLocaleString()} students ·{" "}
              {(groupConfig?.totals?.staff ?? 0).toLocaleString()} staff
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
              <CardTitle className="text-primary text-lg sm:text-base md:text-sm">
                Build Custom Plan
              </CardTitle>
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
              <Badge
                variant="secondary"
                className="w-full justify-center text-xs"
              >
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
                <span className="text-xs font-normal text-muted-foreground">
                  {" "}
                  /mo
                </span>
              </CardDescription>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col pt-0 min-h-0">
              <div
                className={`${
                  expandedPlan === plan.id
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
                        <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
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
                          <ChevronDown className="h-3 w-3" />+
                          {Object.keys(plan.features).length - 4} more features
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

        {/* Show More Plans Button */}
        {!showAllPlans && plans.length > 2 && (
          <Card
            className="cursor-pointer transition-all h-[400px] flex items-center justify-center hover:shadow-md hover:scale-[1.01] bg-muted/30"
            onClick={() => setShowAllPlans(true)}
          >
            <CardContent className="text-center py-8">
              <ChevronDown className="h-8 w-8 text-primary mx-auto mb-2" />
              <p className="font-semibold">
                +{remainingPlansCount} more plan
                {remainingPlansCount > 1 ? "s" : ""}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                Click to view all
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Note: Custom Plan card is always shown above, so users always have an option */}

      <div className="flex justify-between pt-6">
        <Button variant="outline" onClick={onBack}>
          Back
        </Button>
        <Button
          onClick={handleContinue}
          disabled={!selectedPlan || isSubmitting}
        >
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
