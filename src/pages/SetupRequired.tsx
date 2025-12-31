import { useNavigate } from "react-router-dom";
import ErrorIcon from "@mui/icons-material/Error";
import MailIcon from "@mui/icons-material/Mail";
import RefreshIcon from "@mui/icons-material/Refresh";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Setup Required Page
 * 
 * Checks if user has onboarding state for ANY persona and redirects to resume.
 * Only shows error if truly no onboarding process was started.
 */
export default function SetupRequired() {
  const navigate = useNavigate();
  const { logout, user } = useAuth();
  const [checking, setChecking] = useState(true);
  const [hasOnboardingState, setHasOnboardingState] = useState(false);

  useEffect(() => {
    async function checkOnboardingState() {
      if (!user) {
        setChecking(false);
        return;
      }
      
      // DEBUG: Trace execution
      console.error(`[SetupRequired] Checking state for user ${user.id}`);

      try {
        // Check if user has onboarding_state for ANY persona
        // FIX: Query ALL personas, not just school_admin, so teachers/parents/students 
        // can also resume onboarding if they have incomplete state
        const { data: onboardingStates, error } = await supabase
          .from("onboarding_state")
          .select("current_step, persona, completed_at")
          .eq("user_id", user.id)
          .is("completed_at", null) // Only get incomplete ones
          .order("created_at", { ascending: false })
          .limit(1);

        if (error) {
           console.error(`[SetupRequired] DB Error: ${error.message}`);
        }
        
        const onboardingState = onboardingStates?.[0] || null;
        console.error(`[SetupRequired] Found state: ${JSON.stringify(onboardingState)}`);

        if (onboardingState) {
          // User started onboarding but didn't finish - redirect to resume
          setHasOnboardingState(true);
          const persona = onboardingState.persona || "school_admin";
          // FIX: Map snake_case persona to kebab-case route (e.g. school_admin -> school-admin)
          const routePersona = persona.replace(/_/g, "-");
          
          console.error(`[SetupRequired] Redirecting to /onboarding/${routePersona}`);
          
          setTimeout(() => {
            navigate(`/onboarding/${routePersona}`, { replace: true });
          }, 1000);
        } else {
          // No onboarding state - truly needs setup
          console.error(`[SetupRequired] No incomplete state found. Staying here.`);
          setHasOnboardingState(false);
          setChecking(false);
        }
      } catch (error) {
        console.error("Error checking onboarding state:", error);
        setChecking(false);
      }
    }

    checkOnboardingState();
  }, [user, navigate]);

  const handleLogout = async () => {
    await logout();
    navigate("/auth");
  };

  const handleContactSupport = () => {
    window.location.href = "mailto:support@brightpath.school?subject=Account Setup Required";
  };

  // Show loading state while checking
  if (checking || hasOnboardingState) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
        <div className="max-w-md w-full bg-white rounded-lg shadow-xl p-8">
          <div className="flex flex-col items-center text-center">
            <div className="h-16 w-16 bg-blue-100 rounded-full flex items-center justify-center mb-6">
              <RefreshIcon className="h-8 w-8 text-blue-600 animate-spin" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-3">
              {hasOnboardingState ? "Resuming Onboarding..." : "Checking Account Status..."}
            </h1>
            <p className="text-gray-600">
              {hasOnboardingState
                ? "Redirecting you to continue your setup..."
                : "Please wait while we check your account setup..."}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Show error only if truly no onboarding was started
  return (
    <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-md w-full bg-white rounded-lg shadow-xl p-8">
        <div className="flex flex-col items-center text-center">
          {/* Icon */}
          <div className="h-16 w-16 bg-amber-100 rounded-full flex items-center justify-center mb-6">
            <ErrorIcon className="h-8 w-8 text-amber-600" />
          </div>

          {/* Heading */}
          <h1 className="text-2xl font-bold text-gray-900 mb-3">
            Account Setup Required
          </h1>

          {/* Description */}
          <p className="text-gray-600 mb-2">
            Your account has been created, but role assignment is still pending.
          </p>
          <p className="text-gray-600 mb-8">
            Please contact your school administrator or our support team to complete your account setup.
          </p>

          {/* Actions */}
          <div className="flex flex-col gap-3 w-full">
            <Button
              onClick={handleContactSupport}
              className="w-full"
              size="lg"
            >
              <MailIcon className="mr-2 h-5 w-5" />
              Contact Support
            </Button>

            <Button
              onClick={handleLogout}
              variant="outline"
              className="w-full"
              size="lg"
            >
              Sign Out
            </Button>
          </div>

          {/* Additional Info */}
          <div className="mt-8 pt-6 border-t border-gray-200 w-full">
            <p className="text-sm text-gray-500">
              If you believe this is an error, please contact us at{" "}
              <a
                href="mailto:support@brightpath.school"
                className="text-blue-600 hover:underline"
              >
                support@brightpath.school
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
