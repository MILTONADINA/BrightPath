import { useState, useEffect } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import MailIcon from "@mui/icons-material/Mail";
import SchoolIcon from "@mui/icons-material/School";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { prodConsole } from "@/lib/production-logger";

interface SignupIntent {
  id: string;
  email: string;
  full_name: string;
  choice: "standalone" | "group";
  token: string;
  status: "pending" | "confirmed" | "expired";
  expires_at: string;
  created_at: string;
}

interface OnboardingState {
  current_step: number;
  total_steps: number;
  completed_steps: number[];
  started_at: string;
}

const SIGNUP_STEPS = [
  { id: "account", name: "Create Account", description: "Enter your details" },
  { id: "verify", name: "Verify Email", description: "Confirm your email address" },
  { id: "plan", name: "Select Plan", description: "Choose your subscription" },
  { id: "payment", name: "Payment", description: "Complete payment" },
  { id: "setup", name: "School Setup", description: "Configure your school" },
];

export default function ResumeSignup() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tokenFromUrl = searchParams.get("token");

  const [token, setToken] = useState(tokenFromUrl || "");
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isResuming, setIsResuming] = useState(false);
  const [signupIntent, setSignupIntent] = useState<SignupIntent | null>(null);
  const [onboardingState, setOnboardingState] = useState<OnboardingState | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Load signup intent from localStorage on mount
  useEffect(() => {
    const savedIntent = localStorage.getItem("signup_intent");
    if (savedIntent) {
      try {
        const parsed = JSON.parse(savedIntent);
        if (parsed.token && parsed.expires_at && new Date(parsed.expires_at) > new Date()) {
          setToken(parsed.token);
          setEmail(parsed.email || "");
        } else {
          localStorage.removeItem("signup_intent");
        }
      } catch (err) {
        prodConsole.error("Error parsing saved signup intent:", err);
        localStorage.removeItem("signup_intent");
      }
    }

    // Auto-load if token in URL
    if (tokenFromUrl) {
      loadSignupIntent(tokenFromUrl);
    }

  }, [tokenFromUrl]);

  const loadSignupIntent = async (intentToken: string) => {
    setIsLoading(true);
    setError(null);

    try {
      // Load signup intent (public read allowed via RLS)
      const { data: intent, error: intentError } = await supabase
        .from("signup_intents")
        .select("id, email, full_name, choice, token, status, expires_at, created_at")
        .eq("token", intentToken)
        .eq("status", "pending")
        .maybeSingle();

      if (intentError) throw intentError;

      if (!intent) {
        setError("Signup token not found or already used. Please start a new signup.");
        return;
      }

      // Check if expired
      if (new Date(intent.expires_at) < new Date()) {
        setError("This signup link has expired. Please start a new signup.");
        return;
      }

      setSignupIntent(intent);
      setEmail(intent.email);
      setToken(intentToken);

      // Save to localStorage (with error handling for quota exceeded)
      try {
        localStorage.setItem("signup_intent", JSON.stringify({
          token: intentToken,
          email: intent.email,
          expires_at: intent.expires_at,
          full_name: intent.full_name,
          choice: intent.choice,
        }));
      } catch (storageError: unknown) {
        // localStorage quota exceeded - log but don't fail
        prodConsole.warn("Failed to save signup intent to localStorage:", storageError);
        // Continue anyway - user can still use token
      }

      // Try to load onboarding state if user was created (requires auth)
      // This will be done after user confirms email
    } catch (err: unknown) {
      prodConsole.error("Error loading signup intent:", err);
      setError(err.message || "Failed to load signup information");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResume = async () => {
    if (!token.trim() && !email.trim()) {
      setError("Please enter either a resume token or email address");
      return;
    }

    // Validate email format if provided
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address");
      return;
    }

    if (token.trim()) {
      await loadSignupIntent(token.trim());
    } else if (email.trim()) {
      // Look up by email
      setIsLoading(true);
      setError(null);

      try {
        const { data: intents, error: intentError } = await supabase
          .from("signup_intents")
          .select("id, email, full_name, choice, token, status, expires_at, created_at")
          .eq("email", email.toLowerCase().trim())
          .eq("status", "pending")
          .order("created_at", { ascending: false })
          .limit(1);

        if (intentError) throw intentError;

        if (!intents || intents.length === 0) {
          setError("No pending signup found for this email. Please start a new signup.");
          return;
        }

        const intent = intents[0];
        if (new Date(intent.expires_at) < new Date()) {
          setError("Your signup link has expired. Please start a new signup.");
          return;
        }

        await loadSignupIntent(intent.token);
      } catch (err: unknown) {
        prodConsole.error("Error looking up signup:", err);
        setError(err.message || "Failed to find signup information");
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleRequestResumeEmail = async () => {
    if (!email.trim()) {
      setError("Please enter your email address");
      return;
    }

    setIsResuming(true);
    setError(null);

    try {
      // Call edge function to send resume email
      const { data, error: emailError } = await supabase.functions.invoke("send-resume-email", {
        body: { email: email.toLowerCase().trim() },
      });

      if (emailError) throw emailError;

      toast.success("Resume email sent! Please check your inbox.");
    } catch (err: unknown) {
      prodConsole.error("Error sending resume email:", err);
      setError(err.message || "Failed to send resume email");
    } finally {
      setIsResuming(false);
    }
  };

  const handleContinue = () => {
    if (!signupIntent) return;

    try {
      // Determine next step based on status and onboarding state
      if (signupIntent.status === "pending") {
        // If email not verified, go to verification
        const verifyUrl = `/auth/verify-email?token=${encodeURIComponent(signupIntent.token)}`;
        navigate(verifyUrl);
      } else if (onboardingState) {
        // Resume onboarding
        navigate("/onboarding/school-admin");
      } else {
        // Start fresh
        navigate("/school-admin/signup");
      }
    } catch (err) {
      prodConsole.error("Error navigating:", err);
      setError("Failed to continue signup. Please try again.");
    }
  };

  const getCurrentStep = () => {
    if (!signupIntent) return 0;

    // If onboarding state exists, use that
    if (onboardingState) {
      return onboardingState.current_step + 1; // +1 because we count email verification as step 1
    }

    // Otherwise, determine from signup intent status
    if (signupIntent.status === "pending") {
      return 1; // Email verification
    }

    return 0; // Shouldn't happen
  };

  const getProgress = () => {
    if (!signupIntent) return 0;

    const currentStep = getCurrentStep();
    const totalSteps = SIGNUP_STEPS.length;
    return Math.round((currentStep / totalSteps) * 100);
  };

  if (signupIntent && !isLoading) {
    const progress = getProgress();
    const currentStep = getCurrentStep();

    return (
      <div className="flex min-h-screen items-center justify-center p-6 bg-gradient-to-br from-primary/5 via-background to-secondary/5">
        <Card className="w-full max-w-2xl shadow-lg">
          <CardHeader className="text-center space-y-3">
            <div className="flex justify-center mb-4">
              <SchoolIcon className="h-14 w-14 text-primary" />
            </div>
            <CardTitle className="text-2xl font-bold">Resume Your Signup</CardTitle>
            <CardDescription className="text-base">
              Welcome back, {signupIntent.full_name}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Progress Indicator */}
            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">Progress</span>
                <span className="text-muted-foreground">{currentStep} of {SIGNUP_STEPS.length} steps completed</span>
              </div>
              <Progress value={progress} className="h-2" />
            </div>

            {/* Signup Details */}
            <div className="border rounded-lg p-4 space-y-2 bg-muted/50">
              <div className="flex items-center gap-2">
                <MailIcon className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Email:</span>
                <span className="text-sm">{signupIntent.email}</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircleIcon className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Plan Type:</span>
                <span className="text-sm capitalize">{signupIntent.choice}</span>
              </div>
              <div className="flex items-center gap-2">
                <AccessTimeIcon className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Expires:</span>
                <span className="text-sm">
                  {new Date(signupIntent.expires_at).toLocaleDateString()}
                </span>
              </div>
            </div>

            {/* Completed Steps */}
            {onboardingState && onboardingState.completed_steps.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium">Completed Steps:</p>
                <ul className="space-y-1">
                  {SIGNUP_STEPS.slice(0, currentStep).map((step, idx) => (
                    <li key={step.id} className="flex items-center gap-2 text-sm">
                      <CheckCircleIcon className="h-4 w-4 text-success" />
                      {step.name}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Next Steps */}
            <div className="space-y-2">
              <p className="text-sm font-medium">Next Steps:</p>
              <ul className="space-y-1">
                {SIGNUP_STEPS.slice(currentStep).map((step, idx) => (
                  <li key={step.id} className="flex items-center gap-2 text-sm text-muted-foreground">
                    <div className="h-4 w-4 rounded-full border-2 border-muted-foreground flex items-center justify-center">
                      <span className="text-xs">{currentStep + idx + 1}</span>
                    </div>
                    {step.name} - {step.description}
                  </li>
                ))}
              </ul>
            </div>

            {/* Actions */}
            <div className="flex gap-3">
              <Button onClick={handleContinue} className="flex-1">
                Continue Signup
              </Button>
              <Button variant="outline" onClick={() => navigate("/school-admin/signup")}>
                Start Over
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-6 bg-gradient-to-br from-primary/5 via-background to-secondary/5">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="space-y-3 text-center">
          <div className="flex justify-center mb-4">
            <SchoolIcon className="h-14 w-14 text-primary" />
          </div>
          <CardTitle className="text-2xl font-bold">Resume Your Signup</CardTitle>
          <CardDescription className="text-base">
            Enter your resume token or email to continue where you left off
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {error && (
            <Alert variant="destructive">
              <ErrorIcon className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="token">Resume Token (from email)</Label>
              <Input
                id="token"
                type="text"
                placeholder="Enter your resume token"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="touch-manipulation min-h-[48px]"
              />
              <p className="text-xs text-muted-foreground">
                Find this in your signup confirmation email
              </p>
            </div>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-sm uppercase">
                <span className="bg-card px-3 text-muted-foreground">Or</span>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email Address</Label>
              <Input
                id="email"
                type="email"
                placeholder="your.email@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="touch-manipulation min-h-[48px]"
              />
              <p className="text-xs text-muted-foreground">
                We'll look up your signup and send you a resume link
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <Button
              onClick={handleResume}
              className="w-full touch-manipulation min-h-[52px]"
              disabled={isLoading || (!token.trim() && !email.trim())}
            >
              {isLoading && <CircularProgress className="mr-2 h-5 w-5 animate-spin" />}
              Resume Signup
            </Button>

            {email.trim() && (
              <Button
                variant="outline"
                onClick={handleRequestResumeEmail}
                className="w-full touch-manipulation min-h-[52px]"
                disabled={isResuming}
              >
                {isResuming && <CircularProgress className="mr-2 h-5 w-5 animate-spin" />}
                Send Resume Email
              </Button>
            )}

            <Button
              variant="ghost"
              onClick={() => navigate("/school-admin/signup")}
              className="w-full touch-manipulation min-h-[44px]"
            >
              Start New Signup
            </Button>
          </div>

          <div className="text-center text-sm text-muted-foreground space-y-1">
            <p>Didn't receive a signup email?</p>
            <Button
              variant="link"
              onClick={handleRequestResumeEmail}
              className="h-auto p-0 text-sm"
              disabled={!email.trim() || isResuming}
            >
              Request a new resume link
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
