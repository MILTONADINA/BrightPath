import { useEffect, useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { useNavigate } from "react-router-dom";
import { OnboardingFlow } from "@/components/onboarding/OnboardingFlow";
import { END_USER_ONBOARDING_STEPS } from "@/types/onboarding";
import { ActivationStep } from "@/components/onboarding/steps/user/ActivationStep";
import { IdentityStep } from "@/components/onboarding/steps/user/IdentityStep";
import { ProfileStep } from "@/components/onboarding/steps/user/ProfileStep";
import { ConsentStep } from "@/components/onboarding/steps/user/ConsentStep";
import { PreferencesStep } from "@/components/onboarding/steps/user/PreferencesStep";
import { TourStep } from "@/components/onboarding/steps/user/TourStep";
import { supabase } from "@/lib/auth/supabase-client";
import { fetchOnboardingState } from "@/lib/api/analytics";
import Box from "@mui/material/Box";

// Configure steps with actual components
const configuredSteps = END_USER_ONBOARDING_STEPS.map((step) => {
    switch (step.id) {
        case "activation":
            return { ...step, component: ActivationStep };
        case "identity":
            return { ...step, component: IdentityStep };
        case "profile":
            return { ...step, component: ProfileStep };
        case "consent":
            return { ...step, component: ConsentStep };
        case "preferences":
            return { ...step, component: PreferencesStep };
        case "tour":
            return { ...step, component: TourStep };
        default:
            return step;
    }
});

export default function EndUserOnboarding() {
    const navigate = useNavigate();
    const [isChecking, setIsChecking] = useState(true);

    useEffect(() => {
        const checkOnboardingCompletion = async () => {
            try {
                const {
                    data: { user },
                    error: authError,
                } = await supabase.auth.getUser();
                if (authError) throw authError;
                if (!user) {
                    await navigate("/auth");
                    return;
                }

                // Check if user has already completed end user onboarding
                try {
                    const existingState = await fetchOnboardingState(user.id, "end_user");

                    if (existingState?.completed_at) {
                        // Already completed, redirect to dashboard
                        await navigate("/dashboard", { replace: true });
                        return;
                    }
                } catch {
                    // If endpoint doesn't exist or fails, proceed with onboarding
                }

                setIsChecking(false);
            } catch (error) {
                const { prodConsole } = await import("@/lib/production-logger");
                prodConsole.error("Error checking onboarding status:", error);
                await navigate("/auth");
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
