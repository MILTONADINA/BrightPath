import { useCallback, useEffect, useState } from "react";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/useToast";
import { getMyOnboardingState } from "@/lib/api/onboarding";
import {
  getActivePlans,
  type PlanCatalog,
} from "@/lib/entitlements/planService";
import { prodConsole } from "@/lib/production-logger";
import { CustomPlanCard } from "./CustomPlanCard";
import { PlanCard } from "./PlanCard";

interface PlanSelectionStepProps {
  onNext: (planId: string, isCustom?: boolean) => void | Promise<void>;
  onBack?: () => void;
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
}

export function PlanSelectionStep({ onNext, onBack }: PlanSelectionStepProps) {
  const [plans, setPlans] = useState<PlanCatalog[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [groupConfig, setGroupConfig] = useState<GroupConfig | null>(null);
  const { toast } = useToast();
  const { t } = useTranslation("onboarding");

  const loadPlans = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const state = await getMyOnboardingState();
      const metadata = state?.metadata ?? {};
      const config = metadata.group_configuration as GroupConfig | undefined;
      setGroupConfig(config ?? null);

      const activePlans = await getActivePlans();
      if (activePlans.length === 0) {
        throw new Error("No active subscription plans are available.");
      }
      setPlans(activePlans);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      prodConsole.error("Unable to load the subscription plan catalog:", error);
      setPlans([]);
      setLoadError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPlans();
  }, [loadPlans]);

  const handleContinue = async () => {
    if (!selectedPlan || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onNext(selectedPlan, selectedPlan === "custom");
    } catch (error) {
      toast({
        title: t("plans_save_error_title", "Unable to save your plan"),
        description:
          error instanceof Error
            ? error.message
            : t("plans_save_error_desc", "Please try again."),
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 400 }}>
        <CircularProgress size={32} sx={{ color: "primary.main" }} />
      </Box>
    );
  }

  const isGroup = groupConfig !== null;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: { xs: 3, sm: 2.5, md: 2 } }}>
      <Box sx={{ textAlign: "center" }}>
        <Box component="h2" sx={{ fontSize: { xs: "1.875rem", sm: "1.5rem", md: "1.25rem" }, fontWeight: 700 }}>
          {t("plans_title", "Choose Your Plan")}
        </Box>
        <Box component="p" sx={{ color: "text.secondary", mt: 1, fontSize: { xs: "1rem", sm: "0.875rem", md: "0.75rem" } }}>
          {t("plans_subtitle", "Select a plan that fits your needs. You can upgrade anytime.", {
            entity: isGroup ? t("organization", "organization") : t("school", "school"),
          })}
        </Box>
        {isGroup && (
          <Box sx={{ mt: 2, display: "inline-flex", alignItems: "center", gap: 1, px: 2, py: 1, borderRadius: "9999px", bgcolor: "action.selected" }}>
            <Badge variant="secondary">
              {groupConfig.numberOfSchools || 0} {t("schools", "schools")}
            </Badge>
            <Box component="span" sx={{ fontSize: "0.875rem", color: "text.secondary" }}>
              {t("volume_pricing", "Volume pricing applied")}
            </Box>
          </Box>
        )}
      </Box>

      {loadError && (
        <Box role="alert" sx={{ p: 2, borderRadius: 1, bgcolor: "error.light", color: "error.contrastText" }}>
          <Box>{t("plans_error_desc", "Plans could not be loaded. No fallback plan has been selected.")}</Box>
          <Button variant="outline" onClick={() => void loadPlans()} sx={{ mt: 1 }}>
            {t("retry", "Retry")}
          </Button>
        </Box>
      )}

      {!loadError && (
        <>
          <Box sx={{ display: "grid", gridTemplateColumns: { md: "repeat(2, 1fr)", lg: "repeat(4, 1fr)" }, gap: { xs: 3, sm: 2.5, md: 2 }, mt: { xs: 4, sm: 3.5, md: 3 } }}>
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
              />
            ))}
          </Box>

          <Box sx={{ display: "flex", justifyContent: "space-between", pt: 3 }}>
            {onBack ? (
              <Button variant="outline" onClick={onBack}>
                {t("back", "Back")}
              </Button>
            ) : <span />}
            <Button onClick={() => void handleContinue()} disabled={!selectedPlan || isSubmitting}>
              {isSubmitting ? (
                <><CircularProgress size={16} sx={{ mr: 1 }} />{t("processing", "Processing...")}</>
              ) : selectedPlan === "custom" ? (
                t("contact_sales", "Contact Sales")
              ) : (
                t("continue", "Continue")
              )}
            </Button>
          </Box>
        </>
      )}
    </Box>
  );
}
