import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import type { OnboardingStepProps } from "@/types/onboarding";

/**
 * Onboarding "billing" step.
 *
 * Feature 93 (US-93.2, FR-003, BP-BLUEPRINT-0488-001): the prototype
 * POST /entitlements/subscription (saas.subscription.create) has no accepted
 * requirement, acceptance or ADR, so onboarding no longer renders a plan
 * picker, a "Use Free Starter" control, or any request to that route. In the
 * controlled release a BrightPath operator activates the subscription
 * (BP-SAAS-ACTIVATE-001); this step only explains that and lets the owner
 * continue. Subscription standing is shown at /settings/billing/standing.
 */
export function PlanStepAdapter({ onNext, onBack }: OnboardingStepProps) {
  const { t } = useTranslation("onboarding");

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: { xs: 3, sm: 2 } }}>
      <Typography variant="h5" component="h2">
        {t("billing.operator_activation_title", "Subscription")}
      </Typography>
      <Alert severity="info" data-testid="operator-activation-notice">
        {t(
          "billing.operator_activation_body",
          "No subscription - contact BrightPath. A BrightPath operator activates your subscription; you can continue setting up your school now.",
        )}
      </Alert>
      <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
        {onBack ? (
          <Button variant="outline" onClick={onBack} sx={{ minHeight: { sm: "44px" } }}>
            {t("generic.back", "Back")}
          </Button>
        ) : (
          <span />
        )}
        <Button onClick={() => onNext()} sx={{ minHeight: { sm: "44px" } }}>
          {t("generic.continue", "Continue")}
        </Button>
      </Box>
    </Box>
  );
}
