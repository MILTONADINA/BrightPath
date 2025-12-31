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
import { supabase } from "@/integrations/supabase/client";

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
                } = await supabase.auth.getUser();
                if (!user) {
                    navigate("/auth");
                    return;
                }

                // Check if user has already completed end user onboarding
                const { data: existingState } = await supabase
                    .from("onboarding_state")
                    .select("completed_at")
                    .eq("user_id", user.id)
                    .eq("persona", "end_user")
                    .maybeSingle();

                if (existingState?.completed_at) {
                    //Already completed, redirect to dashboard
                    navigate("/dashboard", { replace: true });
                    return;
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
        return (
            <div className="flex items-center justify-center min-h-screen">
                <CircularProgress className="h-8 w-8 animate-spin text-primary" />
            </div>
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
