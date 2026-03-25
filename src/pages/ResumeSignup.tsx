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
import { fetchSignupIntentByToken, fetchSignupIntentByEmail, sendResumeSignupEmail } from "@/lib/api/settings";
import { toast } from "sonner";
import { prodConsole } from "@/lib/production-logger";
import Box from "@mui/material/Box";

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
      // Load signup intent via API
      const intent = await fetchSignupIntentByToken(intentToken);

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
        const intent = await fetchSignupIntentByEmail(email.toLowerCase().trim());

        if (!intent) {
          setError("No pending signup found for this email. Please start a new signup.");
          return;
        }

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
      // Call API to send resume email
      await sendResumeSignupEmail(email.toLowerCase().trim());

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
      <Box sx={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', p: 3 }}>
        <Card sx={{ width: '100%', maxWidth: '2xl', boxShadow: 3 }}>
          <CardHeader sx={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
              <SchoolIcon sx={{ height: 56, width: 56, color: 'primary.main' }} />
            </Box>
            <CardTitle sx={{ fontSize: '1.5rem', fontWeight: 700 }}>Resume Your Signup</CardTitle>
            <CardDescription sx={{ fontSize: '1rem' }}>
              Welcome back, {signupIntent.full_name}
            </CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {/* Progress Indicator */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <Box component="span" sx={{ fontWeight: 500 }}>Progress</Box>
                <Box component="span" sx={{ color: 'text.secondary' }}>{currentStep} of {SIGNUP_STEPS.length} steps completed</Box>
              </Box>
              <Progress value={progress} sx={{ height: 8 }} />
            </Box>

            {/* Signup Details */}
            <Box sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', p: 2, display: 'flex', flexDirection: 'column', gap: 1, bgcolor: 'action.hover' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <MailIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Email:</Box>
                <Box component="span" sx={{ fontSize: '0.875rem' }}>{signupIntent.email}</Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CheckCircleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Plan Type:</Box>
                <Box component="span" sx={{ fontSize: '0.875rem', textTransform: 'capitalize' }}>{signupIntent.choice}</Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <AccessTimeIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Expires:</Box>
                <Box component="span" sx={{ fontSize: '0.875rem' }}>
                  {new Date(signupIntent.expires_at).toLocaleDateString()}
                </Box>
              </Box>
            </Box>

            {/* Completed Steps */}
            {onboardingState && onboardingState.completed_steps.length > 0 && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Completed Steps:</Box>
                <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  {SIGNUP_STEPS.slice(0, currentStep).map((step, _idx) => (
                    <Box component="li" key={step.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem' }}>
                      <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                      {step.name}
                    </Box>
                  ))}
                </Box>
              </Box>
            )}

            {/* Next Steps */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Next Steps:</Box>
              <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                {SIGNUP_STEPS.slice(currentStep).map((step, idx) => (
                  <Box component="li" key={step.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                    <Box sx={{ height: '16px', width: '16px', borderRadius: '9999px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: 2, borderColor: 'text.secondary' }}>
                      <Box component="span" sx={{ fontSize: '0.75rem' }}>{currentStep + idx + 1}</Box>
                    </Box>
                    {step.name} - {step.description}
                  </Box>
                ))}
              </Box>
            </Box>

            {/* Actions */}
            <Box sx={{ display: 'flex', gap: 1.5 }}>
              <Button onClick={handleContinue} sx={{ flex: 1 }}>
                Continue Signup
              </Button>
              <Button variant="outline" onClick={() => navigate("/school-admin/signup")}>
                Start Over
              </Button>
            </Box>
          </CardContent>
        </Card>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', p: 3 }}>
      <Card sx={{ width: '100%', maxWidth: 'md', boxShadow: 3 }}>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, textAlign: 'center' }}>
          <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
            <SchoolIcon sx={{ height: 56, width: 56, color: 'primary.main' }} />
          </Box>
          <CardTitle sx={{ fontSize: '1.5rem', fontWeight: 700 }}>Resume Your Signup</CardTitle>
          <CardDescription sx={{ fontSize: '1rem' }}>
            Enter your resume token or email to continue where you left off
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          {error && (
            <Alert variant="destructive">
              <ErrorIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="token">Resume Token (from email)</Label>
              <Input
                id="token"
                type="text"
                placeholder="Enter your resume token"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                sx={{ minHeight: '48px' }}
              />
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                Find this in your signup confirmation email
              </Box>
            </Box>

            <Box sx={{ position: 'relative' }}>
              <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center' }}>
                <Box component="span" sx={{ width: '100%', borderTop: 1, borderColor: 'divider' }} />
              </Box>
              <Box sx={{ position: 'relative', display: 'flex', justifyContent: 'center', fontSize: '0.875rem', textTransform: 'uppercase' }}>
                <Box component="span" sx={{ px: 1.5, color: 'text.secondary', bgcolor: 'background.paper' }}>Or</Box>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="email">Email Address</Label>
              <Input
                id="email"
                type="email"
                placeholder="your.email@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                sx={{ minHeight: '48px' }}
              />
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                We'll look up your signup and send you a resume link
              </Box>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Button
              onClick={handleResume}
              sx={{ width: '100%', minHeight: '52px' }}
              disabled={isLoading || (!token.trim() && !email.trim())}
            >
              {isLoading && <CircularProgress sx={{ mr: 1, height: 20, width: 20, animation: 'spin 1s linear infinite' }} />}
              Resume Signup
            </Button>

            {email.trim() && (
              <Button
                variant="outline"
                onClick={handleRequestResumeEmail}
                sx={{ width: '100%', minHeight: '52px' }}
                disabled={isResuming}
              >
                {isResuming && <CircularProgress sx={{ mr: 1, height: 20, width: 20, animation: 'spin 1s linear infinite' }} />}
                Send Resume Email
              </Button>
            )}

            <Button
              variant="ghost"
              onClick={() => navigate("/school-admin/signup")}
              sx={{ width: '100%', minHeight: '44px' }}
            >
              Start New Signup
            </Button>
          </Box>

          <Box sx={{ textAlign: 'center', fontSize: '0.875rem', color: 'text.secondary', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            <p>Didn't receive a signup email?</p>
            <Button
              variant="link"
              onClick={handleRequestResumeEmail}
              sx={{ height: 'auto', p: 0, fontSize: '0.875rem' }}
              disabled={!email.trim() || isResuming}
            >
              Request a new resume link
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
