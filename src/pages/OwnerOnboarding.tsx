import { Suspense, lazy, useEffect, useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { OnboardingFlow } from "@/components/onboarding/OnboardingFlow";
import { OWNER_ONBOARDING_STEPS } from "@/types/onboarding";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { prodConsole } from "@/lib/production-logger";
import type { OnboardingStepProps } from "@/types/onboarding";

// Lazy load steps to avoid circular dependencies and dynamic import failures
const OrgBasicsStep = lazy(() => import("@/components/onboarding/steps/OrgBasicsStep").then(m => ({ default: m.OrgBasicsStep })));
const IdentityStep = lazy(() => import("@/components/onboarding/steps/user/IdentityStep").then(m => ({ default: m.IdentityStep })));
const BrandingStep = lazy(() => import("@/components/onboarding/steps/BrandingStep").then(m => ({ default: m.BrandingStep })));
const GroupConfigurationStep = lazy(() => import("@/components/onboarding/steps/GroupConfigurationStep").then(m => ({ default: m.GroupConfigurationStep })));
const IntegrationsStep = lazy(() => import("@/components/onboarding/steps/IntegrationsStep").then(m => ({ default: m.IntegrationsStep })));
const DataImportStep = lazy(() => import("@/components/onboarding/steps/DataImportStep").then(m => ({ default: m.DataImportStep })));
const RolesInvitesStep = lazy(() => import("@/components/onboarding/steps/RolesInvitesStep").then(m => ({ default: m.RolesInvitesStep })));
const PoliciesDefaultsStep = lazy(() => import("@/components/onboarding/steps/PoliciesDefaultsStep").then(m => ({ default: m.PoliciesDefaultsStep })));
const TemplatesStep = lazy(() => import("@/components/onboarding/steps/TemplatesStep").then(m => ({ default: m.TemplatesStep })));
const AcademicStructureStep = lazy(() => import("@/components/onboarding/steps/AcademicStructureStep").then(m => ({ default: m.AcademicStructureStep })));
const OnboardingSuccessStep = lazy(() => import("@/components/onboarding/steps/OnboardingSuccessStep").then(m => ({ default: m.OnboardingSuccessStep })));
const PlanSelectionStep = lazy(() => import("@/components/onboarding/PlanSelectionStep").then(m => ({ default: m.PlanSelectionStep })));


/**
 * Error Step - Fallback for unmapped onboarding steps
 *
 * This is a safety fallback that should never be reached in production.
 * All 10 steps in OWNER_ONBOARDING_STEPS are mapped:
 * - org_basics → OrgBasicsStep
 * - branding → BrandingStep
 * - group_config → GroupConfigurationStep
 * - integrations → IntegrationsStep
 * - import → DataImportStep
 * - roles → RolesInvitesStep
 * - policies → PoliciesDefaultsStep
 * - templates → TemplatesStep
 * - billing → PlanStepAdapter
 * - academic_structure → AcademicStructureStep
 *
 * If this step is reached, it indicates a configuration error in the step mapping.
 */
function ErrorStep({ stepId }: { stepId: string }) {
  if (typeof window !== "undefined") {
    import("@/lib/production-logger")
      .then(({ prodConsole }) => {
        prodConsole.error(
          `[Onboarding] Unmapped step "${stepId}" reached. This indicates a configuration error. All steps in OWNER_ONBOARDING_STEPS should be mapped.`,
          { stepId, allSteps: OWNER_ONBOARDING_STEPS.map((s) => s.id) }
        );
      })
      .catch(() => console.error("[OwnerOnboarding] Logger import failed"));
  }
  const { t } = useTranslation('onboarding');

  return (
    <Card className="max-w-4xl sm:max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle className="text-4xl sm:text-2xl">
          {t('generic.configuration_error', "Configuration Error")}
        </CardTitle>
        <CardDescription className="text-lg sm:text-base">
          {t('generic.step_not_configured', "This onboarding step has not been properly configured. Please contact support.")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">{t('generic.step_id', "Step ID")}: {stepId}</p>
        <p className="text-xs text-muted-foreground mt-2">
          {t('generic.config_error_desc', "All steps should be mapped. This is a fallback that should never be reached.")}
        </p>
      </CardContent>
    </Card>
  );
}

// Adapt existing plan selection to new interface
function PlanStepAdapter({ onNext, onSkip }: OnboardingStepProps) {
  const { t } = useTranslation('onboarding');
  return (
    <div className="space-y-6 sm:space-y-4">
      <PlanSelectionStep onNext={() => onNext()} onBack={() => { }} />
      {onSkip && (
        <div className="text-center">
          <Button
            variant="ghost"
            onClick={() => onSkip("Will set up billing later")}
            className="touch-manipulation min-h-[56px] sm:min-h-[44px]"
          >
            {t('generic.skip_for_now', 'Skip for Now')}
          </Button>
        </div>
      )}
    </div>
  );
}

export default function OwnerOnboarding() {
  const navigate = useNavigate();
  const [isChecking, setIsChecking] = useState(true);

  // Configure steps with actual components INSIDE the component
  const configuredSteps = OWNER_ONBOARDING_STEPS.map((step) => {
    let Component;
    switch (step.id) {
      case "org_basics":
        Component = OrgBasicsStep;
        break;
      case "identity":
        Component = IdentityStep;
        break;
      case "branding":
        Component = BrandingStep;
        break;
      case "group_config":
        Component = GroupConfigurationStep;
        break;
      case "integrations":
        Component = IntegrationsStep;
        break;
      case "import":
        Component = DataImportStep;
        break;
      case "roles":
        Component = RolesInvitesStep;
        break;
      case "policies":
        Component = PoliciesDefaultsStep;
        break;
      case "templates":
        Component = TemplatesStep;
        break;
      case "academic_structure":
        Component = AcademicStructureStep;
        break;
      case "billing":
        Component = PlanStepAdapter;
        break;
      default:
        Component = () => <ErrorStep stepId={step.id} />;
        break;
    }

    if (!Component) {
      prodConsole.error(`DEBUG: Component for step "${step.id}" is undefined!`);
    }

    return { ...step, component: Component };
  });

  // Add success step at the end
  const allSteps = [
    ...configuredSteps,
    {
      id: "success",
      name: "Complete",
      description: "You're all set!",
      skippable: false,
      component: OnboardingSuccessStep,
    },
  ];

  useEffect(() => {
    const checkOnboardingCompletion = async () => {
      const start = performance.now();
      prodConsole.log('[OwnerOnboarding] Checking onboarding completion...');
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        prodConsole.log(`[OwnerOnboarding] Got user in ${performance.now() - start}ms`);

        if (!user) {
          prodConsole.log('[OwnerOnboarding] No user, redirecting to auth');
          navigate("/auth");
          return;
        }

        // Check if user has already completed school admin onboarding via backend API
        // Backend has fallback logic for users with tenant_id
        const startApi = performance.now();
        try {
          const { backendApi } = await import("@/lib/api/backendApi");
          const { data: existingState } = await backendApi.get<{ completed_at?: string }>('/organization/onboarding-state');
          prodConsole.log(`[OwnerOnboarding] API query took ${performance.now() - startApi}ms. CompletedAt: ${existingState?.completed_at}`);

          if (existingState?.completed_at) {
            // Already completed, redirect to dashboard
            prodConsole.log('[OwnerOnboarding] Already complete, redirecting to dashboard');
            navigate("/dashboard", { replace: true });
            return;
          }
        } catch (apiError) {
          // If API fails, allow onboarding to render
          prodConsole.warn('[OwnerOnboarding] API check failed, allowing onboarding:', apiError);
        }

        setIsChecking(false);
      } catch (error) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Error checking onboarding status:", error);
        setIsChecking(false);
      }
    };

    checkOnboardingCompletion();
  }, [navigate]);

  if (isChecking) {
    prodConsole.log('[OwnerOnboarding] Rendering loading spinner');
    return (
      <div className="flex items-center justify-center min-h-screen">
        <CircularProgress className="h-12 w-12 sm:h-8 sm:w-8 animate-spin text-primary" />
      </div>
    );
  }

  prodConsole.log('[OwnerOnboarding] Rendering OnboardingFlow');

  return (
    <OnboardingFlow
      persona="school_admin"
      steps={allSteps}
      completionRoute="/dashboard"
    />
  );
}
