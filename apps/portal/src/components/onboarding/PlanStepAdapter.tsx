import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";
import { TenantOffersPanel } from "@/components/tenancy-lifecycle/TenantOffersPanel";
import type { OnboardingStepProps } from "@/types/onboarding";

/**
 * Onboarding plan step (feature 36 FR-009, FR-011, FR-012, US-36.2).
 *
 * Read-only: it shows the approved offers the backend presents for this
 * tenant, or "unavailable". It never subscribes, never picks a free Starter
 * plan and never requests a trial or tier; continuing grants no entitlement.
 *
 * Feature 93 (US-93.2, FR-003, BP-BLUEPRINT-0488-001): the prototype
 * POST /entitlements/subscription (saas.subscription.create) is absent; a
 * BrightPath operator activates the subscription (BP-SAAS-ACTIVATE-001), and
 * this step says so. Subscription standing is at /settings/billing/standing.
 */
export function PlanStepAdapter({ onNext, onBack }: OnboardingStepProps) {
  const { t } = useTranslation("onboarding");

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: { xs: 3, sm: 2 } }}>
      <TenantOffersPanel title={t("plans_offers_title", "Your commercial offer")} />
      <Alert severity="info" data-testid="operator-activation-notice">
        {t(
          "billing.operator_activation_body",
          "No subscription - contact BrightPath. A BrightPath operator activates your subscription; you can continue setting up your school now.",
        )}
      </Alert>
      <Typography variant="body2" color="text.secondary">
        {t(
          "plans_offers_note",
          "Continuing does not start a plan or trial. BrightPath activates your subscription only from approved terms.",
        )}
      </Typography>
      <Stack direction="row" spacing={2} sx={{ justifyContent: "space-between" }}>
        {onBack ? (
          <Button variant="outlined" onClick={onBack} sx={{ minHeight: 44 }}>
            {t("generic.back", "Back")}
          </Button>
        ) : (
          <span />
        )}
        <Button variant="contained" onClick={() => onNext()} sx={{ minHeight: 44 }}>
          {t("generic.continue", "Continue")}
        </Button>
      </Stack>
    </Box>
  );
}
