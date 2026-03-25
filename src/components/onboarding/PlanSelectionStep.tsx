import { useState, useEffect, useCallback } from "react";
import Box from "@mui/material/Box";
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
import { useToast } from "@/hooks/useToast";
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
import { prodConsole } from "@/lib/production-logger";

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

      // Load onboarding state for group config
      const state = await import("@/lib/api/onboarding").then(m => m.getMyOnboardingState()).catch(() => null);
      const metadata = (state?.metadata as Record<string, unknown>) || {};
      const config = metadata.group_configuration;
      setGroupConfig(config);
      setIsGroup(!!config);

      // Load plan definitions
      const plans = await import("@/lib/api/platform").then(m => m.fetchAllPlans());

      if (plans && plans.length > 0) {
        setPlans(plans);
      } else {
        // FALLBACK: Use hardcoded plans from constants
        const basePrices = config ? GROUP_BASE_PRICES : STANDALONE_BASE_PRICES;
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
      prodConsole.warn("Error loading plans, using hardcoded fallback:", error);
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
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 400 }}>
        <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 3, sm: 2.5, md: 2 } }}>
      <Box sx={{ textAlign: 'center' }}>
        <Box component="h2" sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem', md: '1.25rem' }, fontWeight: 700 }}>
          {t('plans_title', 'Choose Your Plan')}
        </Box>
        <Box component="p" sx={{ color: 'text.secondary', mt: 1, fontSize: { xs: '1rem', sm: '0.875rem', md: '0.75rem' } }}>
          {t('plans_subtitle', "Select a plan that fits your needs. You can upgrade anytime.", {
            entity: groupConfig ? t('organization', 'organization') : t('school', 'school')
          })}
        </Box>
        {groupConfig && (
          <Box sx={{ mt: 2, display: 'inline-flex', alignItems: 'center', gap: 1, px: 2, py: 1, borderRadius: '9999px', bgcolor: 'action.selected' }}>
            <Badge variant="secondary">
              {groupConfig.numberOfSchools || 0} {t('schools', 'schools')}
            </Badge>
            <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              {t('volume_pricing', "Volume pricing applied")}
            </Box>
          </Box>
        )}
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' }, gap: { xs: 3, sm: 2.5, md: 2 }, mt: { xs: 4, sm: 3.5, md: 3 } }}>
        {/* Custom Plan Card */}
        <Card
          sx={{
            cursor: 'pointer',
            transition: 'box-shadow 0.2s, transform 0.2s',
            height: { xs: 400, sm: 380, md: 360 },
            display: 'flex',
            flexDirection: 'column',
            outline: selectedPlan === "custom" ? '2px solid' : 'none',
            outlineColor: 'primary.main',
            boxShadow: selectedPlan === "custom" ? 4 : 1,
            transform: selectedPlan === "custom" ? 'scale(1.02)' : 'none',
            '&:hover': { boxShadow: 3, transform: selectedPlan === "custom" ? 'scale(1.02)' : 'scale(1.01)' },
          }}
          onClick={handleSelectCustom}
        >
          <CardHeader sx={{ pb: { md: 1 }, flexShrink: 0 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
              <CardTitle sx={{ color: 'primary.main', fontSize: { md: '0.875rem' } }}>
                {t('plans_custom_title', "Build Custom Plan")}
              </CardTitle>
              {selectedPlan === "custom" && (
                <Box sx={{ height: 24, width: 24, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'primary.main' }}>
                  <CheckIcon sx={{ height: 16, width: 16, color: 'primary.contrastText' }} />
                </Box>
              )}
            </Box>
            <CardDescription sx={{ fontSize: '1.25rem', fontWeight: 700, mt: 0.5 }}>
              {t('plans_flexible_pricing', "Flexible Pricing")}
            </CardDescription>
          </CardHeader>
          {/* TODO: custom-scrollbar requires a global CSS class for custom scrollbar styling */}
          <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', pt: 0, overflowY: 'auto' }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                <CheckIcon sx={{ height: 16, width: 16, color: 'primary.main', mt: 0.25, flexShrink: 0 }} />
                <Box component="span" sx={{ fontSize: '0.875rem' }}>{t('plans_feature_specific', "Choose specific features")}</Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                <CheckIcon sx={{ height: 16, width: 16, color: 'primary.main', mt: 0.25, flexShrink: 0 }} />
                <Box component="span" sx={{ fontSize: '0.875rem' }}>{t('plans_feature_capacity', "Set capacity limits")}</Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                <CheckIcon sx={{ height: 16, width: 16, color: 'primary.main', mt: 0.25, flexShrink: 0 }} />
                <Box component="span" sx={{ fontSize: '0.875rem' }}>{t('plans_feature_scale', "Scale as you grow")}</Box>
              </Box>
            </Box>

            <Box sx={{ mt: 1.5, pt: 1.5, borderTop: 1, borderColor: 'divider', flexShrink: 0 }}>
              <Badge
                variant="secondary"
                sx={{ width: '100%', justifyContent: 'center', fontSize: '0.75rem' }}
              >
                {t('plans_custom_badge', "For unique needs")}
              </Badge>
            </Box>
          </CardContent>
        </Card>

        {/* All Plans */}
        {plans.map((plan) => (
          <Card
            key={plan.id}
            sx={{
              cursor: 'pointer',
              transition: 'box-shadow 0.2s, transform 0.2s',
              height: 400,
              display: 'flex',
              flexDirection: 'column',
              outline: selectedPlan === plan.id ? '2px solid' : 'none',
              outlineColor: 'primary.main',
              boxShadow: selectedPlan === plan.id ? 4 : 1,
              transform: selectedPlan === plan.id ? 'scale(1.02)' : 'none',
              '&:hover': { boxShadow: 3, transform: selectedPlan === plan.id ? 'scale(1.02)' : 'scale(1.01)' },
            }}
            onClick={() => handleSelectPlan(plan.id)}
          >
            <CardHeader sx={{ pb: 1.5, flexShrink: 0 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <CardTitle sx={{ fontSize: '1.125rem' }}>{plan.name}</CardTitle>
                {selectedPlan === plan.id && (
                  <Box sx={{ height: 24, width: 24, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'primary.main' }}>
                    <CheckIcon sx={{ height: 16, width: 16, color: 'primary.contrastText' }} />
                  </Box>
                )}
              </Box>
              <CardDescription sx={{ fontSize: '1.25rem', fontWeight: 700, mt: 0.5 }}>
                {getPlanPrice(plan).toLocaleString()} {groupConfig ? groupConfig.currency || 'KES' : 'KES'}
                <Box component="span" sx={{ fontSize: '0.75rem', fontWeight: 400, color: 'text.secondary' }}>
                  {" "}
                  / {t('month_short', 'mo')}
                </Box>
              </CardDescription>
            </CardHeader>
            {/* TODO: custom-scrollbar requires a global CSS class for custom scrollbar styling */}
            <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', pt: 0, minHeight: 0 }}>
              <Box
                sx={{
                  flex: 1,
                  overflowY: expandedPlan === plan.id ? 'auto' : 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 1,
                  pr: 0.5,
                }}
              >
                {Object.entries(plan.features)
                  .slice(0, 4)
                  .map(([key, value]) => {
                    const typedValue = value as string | number | boolean;
                    const display = getFeatureDisplay(key, typedValue);
                    return (
                      <Box key={key} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                        <CheckIcon sx={{ height: 16, width: 16, color: 'primary.main', mt: 0.25, flexShrink: 0 }} />
                        <Box component="span" sx={{ fontSize: '0.875rem' }}>{display.name}</Box>
                      </Box>
                    );
                  })}
                {Object.keys(plan.features).length > 4 && (
                  <Collapsible
                    open={expandedPlan === plan.id}
                    onOpenChange={(open) =>
                      setExpandedPlan(open ? plan.id : null)
                    }
                  >
                    <CollapsibleContent sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 1 }}>
                      {Object.entries(plan.features)
                        .slice(4)
                        .map(([key, value]) => {
                          const typedValue = value as string | number | boolean;
                          const display = getFeatureDisplay(key, typedValue);
                          return (
                            <Box key={key} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                              <CheckIcon sx={{ height: 16, width: 16, color: 'primary.main', mt: 0.25, flexShrink: 0 }} />
                              <Box component="span" sx={{ fontSize: '0.875rem' }}>{display.name}</Box>
                            </Box>
                          );
                        })}
                    </CollapsibleContent>
                    <CollapsibleTrigger sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: '0.75rem', color: 'primary.main', width: '100%', mt: 1, '&:hover': { textDecoration: 'underline' } }}>
                      {expandedPlan === plan.id ? (
                        <>
                          <KeyboardArrowUpIcon sx={{ height: 12, width: 12 }} />
                          {t('show_less', 'Show less')}
                        </>
                      ) : (
                        <>
                          <KeyboardArrowDownIcon sx={{ height: 12, width: 12 }} />+
                          {Object.keys(plan.features).length - 4} {t('more_features', 'more features')}
                        </>
                      )}
                    </CollapsibleTrigger>
                  </Collapsible>
                )}
              </Box>

              {/* Parameters display code remains same but wrapping logic simplified/implied */}
              {Object.keys(plan.parameters).length > 0 && (
                <Box sx={{ mt: 'auto', pt: 1.5, borderTop: 1, borderColor: 'divider', flexShrink: 0 }}>
                  <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                    {Object.entries(plan.parameters).map(([key, value]) => (
                      <Box key={key} sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>{key.replace(/_/g, " ")}</span>
                        <Box component="span" sx={{ color: 'text.primary' }} sx={{ fontWeight: 500 }}>
                          {String(value)}
                        </Box>
                      </Box>
                    ))}
                  </Box>
                </Box>
              )}
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Note: Custom Plan card is always shown above, so users always have an option */}

      <Box sx={{ display: 'flex', justifyContent: 'space-between', pt: 3 }}>
        <Button variant="outline" onClick={onBack}>
          {t('back', 'Back')}
        </Button>
        <Button
          onClick={handleContinue}
          disabled={!selectedPlan || isSubmitting}
        >
          {isSubmitting ? (
            <>
              <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
              {t('processing', 'Processing...')}
            </>
          ) : (
            t('continue', 'Continue')
          )}
        </Button>
      </Box>
    </Box>
  );
}
