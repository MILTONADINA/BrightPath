import { useState, useEffect, useCallback } from "react";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/useToast";
import { PlanTemplate } from "@/types/common";
import {
  GROUP_BASE_PRICES,
  STANDALONE_BASE_PRICES,
} from "@/lib/pricing/constants";
import { prodConsole } from "@/lib/production-logger";
import { CustomPlanCard } from "./CustomPlanCard";
import { PlanCard } from "./PlanCard";

interface PlanSelectionStepProps {
  onNext: (planId: string, isCustom?: boolean) => void;
  onBack: () => void;
}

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
  totals?: { schools: number; students: number; staff: number };
}

export function PlanSelectionStep({ onNext, onBack }: PlanSelectionStepProps) {
  const [plans, setPlans] = useState<PlanTemplate[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting] = useState(false);
  const [groupConfig, setGroupConfig] = useState<GroupConfig | null>(null);
  const [setIsGroup] = useState(false);
  const { toast } = useToast();
  const { t } = useTranslation('onboarding');

  const _handleDatabaseError = useCallback((error: unknown) => {
    const errorMessage = error instanceof Error ? error.message : String(error);
    toast({
      title: t('plans_error_title', "Unable to load plans"),
      description: t('plans_error_desc', "Database connection error. Please refresh the page or contact support."),
      variant: "destructive",
    });
    throw new Error(`Failed to load plans from database: ${errorMessage}`);
  }, [toast, t]);

  const buildFallbackPlans = useCallback((config: GroupConfig | null): PlanTemplate[] => {
    const basePrices = config ? GROUP_BASE_PRICES : STANDALONE_BASE_PRICES;
    return Object.entries(basePrices).map(([tier, price]) => ({
      id: tier,
      name: tier.charAt(0).toUpperCase() + tier.slice(1),
      description: `${tier.charAt(0).toUpperCase() + tier.slice(1)} plan with essential features.`,
      tier: tier,
      status: "active",
      version: 1,
      pricing: { monthly: price as number, annual: (price as number) * 10 },
      features: {
        "Student Management": true,
        "Staff Management": true,
        "Fee Management": true,
        "Basic Analytics": true,
      },
      parameters: {
        "Student Limit": tier === "bronze" ? 250 : tier === "silver" ? 500 : tier === "gold" ? 1000 : 5000,
      },
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }));
  }, []);

  const loadPlans = useCallback(async () => {
    try {
      setIsLoading(true);
      const state = await import("@/lib/api/onboarding").then(m => m.getMyOnboardingState()).catch(() => null);
      const metadata = (state?.metadata as Record<string, unknown>) || {};
      const config = metadata.group_configuration;
      setGroupConfig(config);
      setIsGroup(!!config);

      const plans = await import("@/lib/api/platform").then(m => m.fetchAllPlans());

      if (plans && plans.length > 0) {
        setPlans(plans);
      } else {
        setPlans(buildFallbackPlans(config));
      }
    } catch (error) {
      prodConsole.warn("Error loading plans, using hardcoded fallback:", error);
      setPlans(buildFallbackPlans(groupConfig));
    } finally {
      setIsLoading(false);
    }
  }, [groupConfig, setIsGroup, buildFallbackPlans]);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  const handleContinue = () => {
    if (!selectedPlan) return;
    onNext(selectedPlan, selectedPlan === "custom");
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
        <CustomPlanCard
          isSelected={selectedPlan === "custom"}
          onSelect={() => setSelectedPlan("custom")}
        />

        {plans.map((plan) => (
          <PlanCard
            key={plan.id}
            plan={plan}
            isSelected={selectedPlan === plan.id}
            onSelect={() => setSelectedPlan(plan.id)}
            currency={groupConfig ? groupConfig.currency || 'KES' : 'KES'}
          />
        ))}
      </Box>

      <Box sx={{ display: 'flex', justifyContent: 'space-between', pt: 3 }}>
        <Button variant="outline" onClick={onBack}>
          {t('back', 'Back')}
        </Button>
        <Button onClick={handleContinue} disabled={!selectedPlan || isSubmitting}>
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
