import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import Box from "@mui/material/Box";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/useToast";
import {
  getActivePlans,
  subscribeCurrentTenantToPlan,
} from "@/lib/entitlements/planService";
import type { OnboardingStepProps } from "@/types/onboarding";
import { PlanSelectionStep } from "./PlanSelectionStep";
import { resolveFreeStarterPlan } from "./plan-step-adapter.helper";

const SKIP_REASON = "Using the free Starter plan";

// Adapt existing plan selection to new interface
export function PlanStepAdapter({ onNext, onBack, onSkip }: OnboardingStepProps) {
  const [isSkipping, setIsSkipping] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t } = useTranslation("onboarding");

  const handlePlanSelected = async (planId: string, isCustom?: boolean) => {
    if (isCustom) {
      void navigate("/contact"); // void: router navigation does not reject unhandled
      return;
    }

    await subscribeCurrentTenantToPlan(planId, true);
    await onNext();
  };

  const handleSkip = async () => {
    if (!onSkip || isSkipping) return;
    setIsSkipping(true);
    try {
      const starter = resolveFreeStarterPlan(await getActivePlans());
      await subscribeCurrentTenantToPlan(starter.id, true);
      await onSkip(SKIP_REASON);
    } catch (error) {
      toast({
        title: t("plans_save_error_title", "Unable to save your plan"),
        description: error instanceof Error ? error.message : String(error),
        variant: "destructive",
      });
    } finally {
      setIsSkipping(false);
    }
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: { xs: 3, sm: 2 } }}>
      <PlanSelectionStep onNext={handlePlanSelected} onBack={onBack} />
      {onSkip && (
        <Box sx={{ textAlign: "center" }}>
          <Button
            variant="ghost"
            onClick={() => void handleSkip()}
            disabled={isSkipping}
            sx={{ minHeight: { sm: "44px" } }}
          >
            {isSkipping && <CircularProgress size={16} sx={{ mr: 1 }} />}
            {t("generic.use_free_plan", "Use Free Starter")}
          </Button>
        </Box>
      )}
    </Box>
  );
}
