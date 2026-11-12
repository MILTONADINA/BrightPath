import { useEffect, useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { useNavigate } from "react-router-dom";
import { OnboardingFlow } from "@/components/onboarding/OnboardingFlow";
import { END_USER_ONBOARDING_STEPS, type OnboardingStepConfig } from "@/types/onboarding";
import { ActivationStep } from "@/components/onboarding/steps/user/ActivationStep";
import { IdentityStep } from "@/components/onboarding/steps/user/IdentityStep";
import { ProfileStep } from "@/components/onboarding/steps/user/ProfileStep";
import { ConsentStep } from "@/components/onboarding/steps/user/ConsentStep";
import { PreferencesStep } from "@/components/onboarding/steps/user/PreferencesStep";
import { TourStep } from "@/components/onboarding/steps/user/TourStep";
import { getAuthenticatedUserId } from "@/lib/api/authenticated-user";
import { fetchOnboardingState } from "@/lib/api/analytics";
import Box from "@mui/material/Box";

// Configure steps with actual components; a step with no component cannot render.
const STEP_COMPONENTS: Partial<Record<string, OnboardingStepConfig["component"]>> = {
    activation: ActivationStep,
    identity: IdentityStep,
    profile: ProfileStep,
    consent: ConsentStep,
    preferences: PreferencesStep,
    tour: TourStep,
};
const configuredSteps: OnboardingStepConfig[] = END_USER_ONBOARDING_STEPS.flatMap((step) => {
    const component = STEP_COMPONENTS[step.id];
    return component ? [{ ...step, component }] : [];
});

export default function EndUserOnboarding() {
    const navigate = useNavigate();
    const [isChecking, setIsChecking] = useState(true);

    useEffect(() => {
        const checkOnboardingCompletion = async () => {
            try {
                // FR-011: identity from the BFF principal, never the provider.
                const userId = await getAuthenticatedUserId();
                if (!userId) {
                    void navigate("/auth");
                    return;
                }

                // Check if user has already completed end user onboarding
                try {
                    const existingState = await fetchOnboardingState(userId, "end_user");

                    if (existingState?.completed_at) {
                        // Already completed, redirect to dashboard
                        void navigate("/dashboard", { replace: true });
                        return;
                    }
                } catch {
                    // If endpoint doesn't exist or fails, proceed with onboarding
                }

                setIsChecking(false);
            } catch (error) {
                const { prodConsole } = await import("@/lib/production-logger");
                prodConsole.error("Error checking onboarding status:", error);
                void navigate("/auth");
            }
        };

        void checkOnboardingCompletion(); // checkOnboardingCompletion catches its own errors
    }, [navigate]);

    if (isChecking) {
        return (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
                <CircularProgress size={32} sx={{ color: 'primary.main' }} />
            </Box>
        );
    }

    return (
        <OnboardingFlow
            persona="end_user"
            steps={configuredSteps}
            completionRoute="/dashboard"
        />
    );
}
