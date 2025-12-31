import { useState, useEffect, useCallback } from "react";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CloseIcon from "@mui/icons-material/Close";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

interface ContinueSetupBannerProps {
  persona: "school_admin" | "end_user";
  onboardingRoute: string;
}

export function ContinueSetupBanner({
  persona,
  onboardingRoute,
}: ContinueSetupBannerProps) {
  const [show, setShow] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const navigate = useNavigate();

  const checkOnboardingStatus = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: state } = await supabase
        .from("onboarding_state")
        .select("current_step, total_steps, completed_at")
        .eq("user_id", user.id)
        .eq("persona", persona)
        .maybeSingle();

      if (state && !state.completed_at && state.current_step < state.total_steps) {
        setShow(true);
        setProgress({
          current: state.current_step,
          total: state.total_steps,
        });
      }
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to check onboarding status:", error);
    }
  }, [persona]);

  useEffect(() => {
    checkOnboardingStatus();
  }, [checkOnboardingStatus]);

  const handleDismiss = () => {
    setShow(false);
    sessionStorage.setItem("onboarding_banner_dismissed", "true");
  };

  const handleContinue = () => {
    navigate(onboardingRoute);
  };

  if (!show || sessionStorage.getItem("onboarding_banner_dismissed")) {
    return null;
  }

  return (
    <div
      className={cn(
        "sticky top-0 z-50 w-full border-b bg-primary text-primary-foreground shadow-sm",
        "animate-in slide-in-from-top duration-300"
      )}
    >
      <div className="container mx-auto px-4 py-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-1">
          <div className="flex-1">
            <p className="text-sm font-medium">
              Continue where you left off
            </p>
            <p className="text-xs opacity-90">
              Step {progress.current + 1} of {progress.total} complete • Complete your profile to unlock all features
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={handleContinue}
            className="gap-2"
          >
            Continue Setup
            <ArrowForwardIcon className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleDismiss}
            className="h-8 w-8 text-primary-foreground hover:bg-primary-foreground/20"
            aria-label="Dismiss banner"
          >
            <CloseIcon className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
