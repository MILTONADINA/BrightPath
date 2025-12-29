import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Loader2, GraduationCap, Building2, Building } from "lucide-react";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { supabase } from "@/integrations/supabase/client";
import { z } from "zod";
import { CleanupTestUsers } from "@/components/admin/CleanupTestUsers";
import { FcGoogle } from "react-icons/fc";
import { FaMicrosoft, FaFacebook, FaXTwitter } from "react-icons/fa6";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { getCurrencyForCountry, getCountryPreset, getTimezoneForCountry } from "@/lib/constants/countryMappings";

const createSignupSchema = (setupType: "standalone" | "group" | null) => {
  const baseSchema = z
    .object({
      firstName: z
        .string()
        .trim()
        .min(2, "First name must be at least 2 characters"),
      lastName: z
        .string()
        .trim()
        .min(2, "Last name must be at least 2 characters"),
      email: z.string().trim().email("Please enter a valid email address"),
      password: z.string().min(8, "Password must be at least 8 characters"),
      confirmPassword: z.string().min(8, "Please confirm your password"),
      schoolName:
        setupType === "standalone"
          ? z
            .string()
            .trim()
            .min(2, "School name must be at least 2 characters")
          : z.string().optional(),
      schoolType:
        setupType === "standalone"
          ? z.string().min(1, "Please select a school type")
          : z.string().optional(),
      country:
        setupType === "standalone"
          ? z.string().min(1, "Please select a country")
          : z.string().optional(),
    })
    .refine((data) => data.password === data.confirmPassword, {
      message: "Passwords do not match",
      path: ["confirmPassword"],
    });

  return baseSchema;
};

function SchoolAdminSignup() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { refreshUserData } = useAuth();
  const [searchParams] = useSearchParams();

  // Support URL parameter to set setup type (for testing/automation)
  const [setupType, setSetupType] = useState<"standalone" | "group" | null>(
    null
  );

  useEffect(() => {
    const typeParam = searchParams.get("type");
    if (typeParam === "standalone" || typeParam === "group") {
      setSetupType(typeParam);
    }
  }, [searchParams]);

  // MAJOR-004 FIX: Removed dead currency auto-fill code
  // Currency is auto-populated in RPC call using getCurrencyForCountry()
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    confirmPassword: "",
    schoolName: "",
    schoolType: "",
    country: "",
  });
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = () => {
    try {
      const schema = createSignupSchema(setupType);
      schema.parse(formData);
      setErrors({});
      return true;
    } catch (error) {
      if (error instanceof z.ZodError) {
        const fieldErrors: Record<string, string> = {};
        // Robust check: ensure errors array exists before iterating
        if (Array.isArray(error.errors)) {
          error.errors.forEach((err) => {
            if (err.path[0]) {
              fieldErrors[err.path[0] as string] = err.message;
            }
          });
        }
        setErrors(fieldErrors);
      }
      return false;
    }
  };

  const handleSocialSignup = async (
    provider: "google" | "azure" | "facebook" | "twitter"
  ) => {
    try {
      // CRITICAL-004 FIX: Standardize OAuth redirectTo to /auth/callback
      const { error } = await supabase.auth.signInWithOAuth({
        provider: provider,
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) throw error;
    } catch (error: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error(`${provider} signup error:`, error);
      toast({
        title: "Social Signup Failed",
        description: `Failed to sign up with ${provider}. Please try again.`,
        variant: "destructive",
      });
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrors({}); // Clear previous errors

    try {
      if (!validateForm()) {
        setIsLoading(false);
        toast({
          title: "Validation Error",
          description: "Please check the form for errors",
          variant: "destructive",
        });
        return;
      }

      // Combine first and last name
      const fullName = `${formData.firstName} ${formData.lastName}`.trim();

      // Normalize email: lowercase and trim (Supabase requires normalized emails)
      const normalizedEmail = formData.email.trim().toLowerCase();

      // Sign up the user
      const { data: authData, error: signUpError } = await supabase.auth.signUp(
        {
          email: normalizedEmail,
          password: formData.password,
          options: {
            emailRedirectTo: `${window.location.origin}/onboarding/school-admin`,
            data: {
              full_name: fullName,
              first_name: formData.firstName, // Added for direct access
              last_name: formData.lastName,   // Added for direct access
              school_name:
                setupType === "standalone" ? formData.schoolName : undefined,
              setup_type: setupType,
              school_type: formData.schoolType, // Added for direct access
              country: formData.country,        // Added for direct access
              role: "owner", // Critical for RLS
            },
          },
        }
      );

      if (signUpError) {
        console.error("DEBUG: Signup error object:", JSON.stringify(signUpError));
        // Check for common error codes
        let errorMessage = signUpError.message;
        const errorStatus = (signUpError as { status?: number }).status;

        if (errorStatus === 429) {
          errorMessage = "Too many sign-up attempts. Please try again later.";
        } else if (errorMessage.includes("already registered") || errorMessage.includes("user already registered")) {
          errorMessage = "This email is already registered. Please try logging in.";
        } else if (errorMessage.includes("Password should be at least 8 characters")) {
          errorMessage = "Password must be at least 8 characters.";
        }
        throw new Error(errorMessage);
      }
      if (!authData.user) throw new Error("Failed to create account");

      // Ensure we have a session before calling RPC (RPC requires authentication)
      // If email confirmation is required, signUp might not return a session immediately
      const getOrCreateSession = async () => {
        const { data } = await supabase.auth.getSession();
        if (!data.session) {
          // Try to sign in to get a session (works if email confirmation is disabled)
          const { error: loginErr } = await supabase.auth.signInWithPassword({
            email: normalizedEmail,
            password: formData.password,
          });
          if (loginErr) {
            // If sign-in fails, user might need to confirm email first
            // In that case, we'll redirect to email verification
            return { session: null, needsEmailConfirmation: true };
          }
          const { data: data2 } = await supabase.auth.getSession();
          return { session: data2.session, needsEmailConfirmation: false };
        }
        return { session: data.session, needsEmailConfirmation: false };
      };

      const { session: activeSession, needsEmailConfirmation: _needsEmailConfirmation } =
        await getOrCreateSession();
      // Note: _needsEmailConfirmation is prefixed with _ to suppress unused variable warning.
      // It will be used in production when email confirmation is enabled (see commented code below).

      // Email confirmation check
      // NOTE: Email confirmation is disabled for local development/testing.
      // In production, uncomment the following to require email verification:
      // if (needsEmailConfirmation || !activeSession) {
      //   setTimeout(() => {
      //     toast({
      //       title: "Check your email",
      //       description: "Please confirm your email address to continue. We've sent you a confirmation link.",
      //     });
      //   }, 0);
      //   return;
      // }
      // To enable in production:
      // 1. Set enable_confirmations = true in supabase/config.toml [auth.email] section
      // 2. Uncomment the check above
      // 3. Configure SMTP settings for email delivery

      // For testing: If no session, try to sign in anyway (may work if email confirmation is disabled in Supabase)
      if (!activeSession) {
        // Try one more time to sign in
        const { error: finalLoginErr } = await supabase.auth.signInWithPassword(
          {
            email: normalizedEmail,
            password: formData.password,
          }
        );
        if (finalLoginErr) {
          // If still fails, proceed anyway for testing - user will be created but may need manual confirmation
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.warn(
            "Could not establish session after signup, but proceeding for testing:",
            finalLoginErr
          );
        }
      }

      // Only initialize tenant for standalone schools
      // Group schools will go through organization setup flow
      if (setupType === "standalone") {
        // Note: RPC result data is not used directly - we verify setup via profile polling below
        const { error: setupError } = await supabase.rpc(
          "initialize_tenant_for_signup",
          {
            p_school_name: formData.schoolName,
            p_country_code: formData.country || "KE",
            p_currency: getCurrencyForCountry(formData.country || "KE"), // Auto-populated: supports all 54 African currencies
            p_school_type: formData.schoolType || "secondary",
            p_full_name: fullName,
            p_email: normalizedEmail,
          }
        );

        if (setupError) throw setupError;

        // Verify profile is set up before redirecting
        // Wait for profile to be available with retry logic
        // MAJOR-003 FIX: Increased timeout from 2s to 5s (25 retries * 200ms)
        let retries = 0;
        const maxRetries = 25;
        while (retries < maxRetries) {
          const { data: profileCheck } = await supabase
            .from("profiles")
            .select("tenant_id, school_id")
            .eq("id", authData.user.id)
            .maybeSingle();

          if (profileCheck?.tenant_id && profileCheck?.school_id) {
            break;
          }

          await new Promise((resolve) => setTimeout(resolve, 200));
          retries++;
        }

        // Defer toast to avoid render-phase update warning
        setTimeout(() => {
          toast({
            title: "Success!",
            description:
              "Your school has been set up. Completing onboarding...",
          });
        }, 0);
      } else {
        // BLOCKER-003 FIX: Initialize tenant for group signup
        // MAJOR-005 FIX: schoolName is empty for group flow, use proper fallback
        const orgName = formData.schoolName || `${formData.firstName} ${formData.lastName}'s Organization`;
        // Note: RPC result data is not used directly - we verify setup via profile polling below
        const { error: groupSetupError } =
          await supabase.rpc("initialize_tenant_for_group_signup", {
            p_organization_name: orgName,
            p_country_code: formData.country || "KE",
            p_currency: getCurrencyForCountry(formData.country || "KE"),
            p_full_name: fullName,
            p_email: normalizedEmail,
          });

        if (groupSetupError) {
          throw groupSetupError;
        }

        // Verify profile is set up
        // MAJOR-003 FIX: Increased timeout from 2s to 5s
        let retries = 0;
        const maxRetries = 25;
        while (retries < maxRetries) {
          const { data: profileCheck } = await supabase
            .from("profiles")
            .select("tenant_id")
            .eq("id", authData.user.id)
            .maybeSingle();

          if (profileCheck?.tenant_id) {
            break;
          }

          await new Promise((resolve) => setTimeout(resolve, 200));
          retries++;
        }

        // MAJOR-009 FIX: Check if profile setup succeeded
        const { data: finalProfileCheck } = await supabase
          .from("profiles")
          .select("tenant_id")
          .eq("id", authData.user.id)
          .maybeSingle();

        if (!finalProfileCheck?.tenant_id) {
          throw new Error(
            "Failed to set up your profile. Please try again or contact support."
          );
        }

        // For group setup, show success message
        setTimeout(() => {
          toast({
            title: "Account Created!",
            description: "Now let's set up your organization...",
          });
        }, 0);
      }

      // Refresh AuthContext with updated profile and roles from database
      // This ensures useOnboardingStatus hook has fresh data
      await refreshUserData();

      // Redirect to onboarding
      navigate("/onboarding/school-admin");
    } catch (error: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Signup error:", error);

      // Handle "User already registered" error gracefully
      const errorObj = error as { message?: string; status?: number };
      const errorMessage = errorObj.message?.toLowerCase() || "";
      const errorStatus = errorObj.status;

      // If user is already registered, try to sign them in instead
      if (
        errorMessage.includes("already registered") ||
        errorMessage.includes("user already registered") ||
        errorStatus === 422
      ) {
        try {
          const normalizedEmail = formData.email.trim().toLowerCase();
          const { data: loginData, error: loginError } =
            await supabase.auth.signInWithPassword({
              email: normalizedEmail,
              password: formData.password,
            });

          if (loginError) {
            // Login failed, show error
            setTimeout(() => {
              toast({
                title: "Account Exists",
                description:
                  "This email is already registered. Please sign in with your password.",
                variant: "destructive",
              });
            }, 0);
            // Redirect to login page
            setTimeout(() => {
              navigate("/auth", { state: { email: normalizedEmail } });
            }, 1500);
            return;
          }

          // Login successful, proceed with onboarding
          if (loginData.user) {
            setTimeout(() => {
              toast({
                title: "Welcome Back!",
                description: "Redirecting to complete your setup...",
              });
            }, 0);
            // Redirect to onboarding
            setTimeout(() => {
              navigate("/onboarding/school-admin");
            }, 1000);
            return;
          }
        } catch (loginErr) {
          const { prodConsole: logConsole } = await import("@/lib/production-logger");
          logConsole.error("Auto-login error:", loginErr);
        }
      }

      // Handle other errors
      let userFacingMessage = "Failed to create account. Please try again.";
      const actualErrorMessage = errorObj.message?.toLowerCase() || "";
      const errorCode = (error as { code?: string })?.code || "";

      if (
        errorCode === "email_address_invalid" ||
        actualErrorMessage.includes("email_address_invalid")
      ) {
        userFacingMessage =
          "Please enter a valid email address. Make sure it's properly formatted (e.g., user@example.com).";
      } else if (
        actualErrorMessage.includes("invalid") ||
        actualErrorMessage.includes("password")
      ) {
        userFacingMessage = "Please check your email and password.";
      } else if (actualErrorMessage.includes("email")) {
        userFacingMessage = "Please enter a valid email address.";
      } else if (
        errorCode === "P0001" ||
        actualErrorMessage.includes("user must be authenticated")
      ) {
        userFacingMessage =
          "Authentication required. Please check your email for a confirmation link and verify your account.";
      }

      // Defer toast to avoid render-phase update warning
      setTimeout(() => {
        toast({
          title: "Signup Failed",
          description: userFacingMessage,
          variant: "destructive",
        });
      }, 0);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-4 sm:p-6 bg-linear-to-br from-primary/5 via-background to-secondary/5">
      <div className="absolute top-2 right-2 sm:top-4 sm:right-4">
        {import.meta.env.DEV && <CleanupTestUsers />}
      </div>
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="space-y-2 sm:space-y-3 text-center px-4 sm:px-6 pt-6 sm:pt-8">
          <div className="flex justify-center mb-3 sm:mb-4">
            <GraduationCap className="h-10 w-10 sm:h-12 sm:w-12 text-primary" />
          </div>
          <CardTitle className="text-xl sm:text-2xl font-bold">
            Setup Your School
          </CardTitle>
          <CardDescription className="text-sm sm:text-base">
            Create your school administrator account to get started
          </CardDescription>
        </CardHeader>
        <CardContent className="px-4 sm:px-6 pb-6 sm:pb-8">
          {!setupType ? (
            <div className="space-y-4 sm:space-y-5">
              <p className="text-sm sm:text-base text-muted-foreground text-center mb-4 sm:mb-6">
                Choose how you want to set up your account
              </p>

              <div className="grid gap-3 sm:gap-4">
                <Card
                  className={cn(
                    "cursor-pointer transition-all hover:border-primary hover:shadow-md touch-manipulation",
                    "border-2"
                  )}
                  onClick={() => setSetupType("standalone")}
                >
                  <CardContent className="p-4 sm:p-6">
                    <div className="flex items-start gap-3 sm:gap-4">
                      <div className="p-2 sm:p-3 rounded-lg bg-primary/10 shrink-0">
                        <Building className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-base sm:text-lg mb-1 sm:mb-2">
                          Standalone School
                        </h3>
                        <p className="text-xs sm:text-sm text-muted-foreground">
                          Perfect for individual schools. Set up and manage a
                          single school with full administrative control.
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card
                  className={cn(
                    "cursor-pointer transition-all hover:border-primary hover:shadow-md touch-manipulation",
                    "border-2"
                  )}
                  onClick={() => setSetupType("group")}
                >
                  <CardContent className="p-4 sm:p-6">
                    <div className="flex items-start gap-3 sm:gap-4">
                      <div className="p-2 sm:p-3 rounded-lg bg-primary/10 shrink-0">
                        <Building2 className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-base sm:text-lg mb-1 sm:mb-2">
                          Group of Schools
                        </h3>
                        <p className="text-xs sm:text-sm text-muted-foreground">
                          Ideal for managing multiple schools under one
                          organization with centralized oversight and reporting.
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <div className="mt-4 sm:mt-6 text-center">
                <Button
                  type="button"
                  variant="link"
                  className="text-sm sm:text-base min-h-[44px] touch-manipulation"
                  onClick={() => navigate("/auth")}
                >
                  Already have an account? Sign in
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSetupType(null)}
                  className="min-h-[44px] touch-manipulation"
                >
                  ← Change Setup Type
                </Button>
                <span className="text-xs sm:text-sm text-muted-foreground">
                  {setupType === "standalone"
                    ? "Standalone School"
                    : "Group of Schools"}
                </span>
              </div>

              <div className="space-y-3 sm:space-y-4">
                <div className="grid grid-cols-2 gap-2 sm:gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleSocialSignup("google")}
                    className="w-full h-11 sm:h-12 text-sm sm:text-base touch-manipulation"
                  >
                    <FcGoogle className="mr-1 sm:mr-2 h-4 w-4 sm:h-5 sm:w-5" />
                    <span className="hidden sm:inline">Google</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleSocialSignup("azure")}
                    className="w-full h-11 sm:h-12 text-sm sm:text-base touch-manipulation"
                  >
                    <FaMicrosoft className="mr-1 sm:mr-2 h-4 w-4 text-[#00A4EF]" />
                    <span className="hidden sm:inline">Microsoft</span>
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleSocialSignup("facebook")}
                    className="w-full h-11 sm:h-12 touch-manipulation"
                    aria-label="Sign up with Facebook"
                  >
                    <FaFacebook
                      className="h-4 w-4 sm:h-5 sm:w-5 text-[#1877F2]"
                      aria-hidden="true"
                    />
                    <span className="sr-only">Facebook</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleSocialSignup("twitter")}
                    aria-label="Sign up with Twitter"
                    className="w-full h-11 sm:h-12 touch-manipulation"
                  >
                    <FaXTwitter
                      className="h-4 w-4 sm:h-5 sm:w-5"
                      aria-hidden="true"
                    />
                    <span className="sr-only">Twitter</span>
                  </Button>
                </div>

                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <Separator className="w-full" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-background px-2 text-muted-foreground">
                      Or continue with email
                    </span>
                  </div>
                </div>
              </div>

              <form onSubmit={handleSignup} className="space-y-4 mt-4" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="firstName" className="text-sm sm:text-base">
                      First name *
                    </Label>
                    <Input
                      id="firstName"
                      type="text"
                      placeholder="John"
                      value={formData.firstName}
                      onChange={(e) =>
                        setFormData({ ...formData, firstName: e.target.value })
                      }
                      className="h-11 sm:h-12 text-base touch-manipulation"
                      required
                    />
                    {errors.firstName && (
                      <p className="text-xs sm:text-sm text-destructive">
                        {errors.firstName}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="lastName" className="text-sm sm:text-base">
                      Last name *
                    </Label>
                    <Input
                      id="lastName"
                      type="text"
                      placeholder="Doe"
                      value={formData.lastName}
                      onChange={(e) =>
                        setFormData({ ...formData, lastName: e.target.value })
                      }
                      className="h-11 sm:h-12 text-base touch-manipulation"
                      required
                    />
                    {errors.lastName && (
                      <p className="text-xs sm:text-sm text-destructive">
                        {errors.lastName}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email" className="text-sm sm:text-base">
                    Email address *
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="admin@yourschool.edu"
                    value={formData.email}
                    onChange={(e) =>
                      setFormData({ ...formData, email: e.target.value })
                    }
                    className="h-11 sm:h-12 text-base touch-manipulation"
                    required
                  />
                  {errors.email && (
                    <p className="text-xs sm:text-sm text-destructive">
                      {errors.email}
                    </p>
                  )}
                </div>

                <PasswordInput
                  id="password"
                  label="Password *"
                  value={formData.password}
                  onChange={(value) =>
                    setFormData({ ...formData, password: value })
                  }
                  placeholder="At least 8 characters"
                  required
                  showStrength={true}
                />

                <PasswordInput
                  id="confirmPassword"
                  label="Confirm Password *"
                  value={formData.confirmPassword}
                  onChange={(value) =>
                    setFormData({ ...formData, confirmPassword: value })
                  }
                  placeholder="Re-enter your password"
                  required
                  showStrength={false}
                  matchValue={formData.password}
                  showMatchIndicator={true}
                />

                {setupType === "standalone" && (
                  <>
                    <div className="space-y-2">
                      <Label
                        htmlFor="schoolName"
                        className="text-sm sm:text-base"
                      >
                        School name *
                      </Label>
                      <Input
                        id="schoolName"
                        type="text"
                        placeholder="Green Valley High School"
                        value={formData.schoolName}
                        onChange={(e) =>
                          setFormData({ ...formData, schoolName: e.target.value })
                        }
                        className="h-11 sm:h-12 text-base touch-manipulation"
                        required
                      />
                      {errors.schoolName && (
                        <p className="text-xs sm:text-sm text-destructive">
                          {errors.schoolName}
                        </p>
                      )}
                    </div>


                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="schoolType">School Type *</Label>
                        <Select
                          value={formData.schoolType}
                          onValueChange={(value) =>
                            setFormData({ ...formData, schoolType: value })
                          }
                        >
                          <SelectTrigger id="schoolType" className="h-11 sm:h-12">
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="primary">Primary</SelectItem>
                            <SelectItem value="secondary">Secondary</SelectItem>
                            <SelectItem value="tertiary">Tertiary/College</SelectItem>
                            <SelectItem value="vocational">Vocational</SelectItem>
                            <SelectItem value="other">Other</SelectItem>
                          </SelectContent>
                        </Select>
                        {errors.schoolType && (
                          <p className="text-xs sm:text-sm text-destructive">
                            {errors.schoolType}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="country">Country *</Label>
                        <Select
                          value={formData.country}
                          onValueChange={(value) =>
                            setFormData({ ...formData, country: value })
                          }
                        >
                          <SelectTrigger id="country" className="h-11 sm:h-12">
                            <SelectValue placeholder="Select country" />
                          </SelectTrigger>
                          <SelectContent className="max-h-[300px]">
                            {/* All 54 African Countries */}
                            <SelectItem value="DZ">Algeria</SelectItem>
                            <SelectItem value="AO">Angola</SelectItem>
                            <SelectItem value="BJ">Benin</SelectItem>
                            <SelectItem value="BW">Botswana</SelectItem>
                            <SelectItem value="BF">Burkina Faso</SelectItem>
                            <SelectItem value="BI">Burundi</SelectItem>
                            <SelectItem value="CV">Cabo Verde</SelectItem>
                            <SelectItem value="CM">Cameroon</SelectItem>
                            <SelectItem value="CF">Central African Republic</SelectItem>
                            <SelectItem value="TD">Chad</SelectItem>
                            <SelectItem value="KM">Comoros</SelectItem>
                            <SelectItem value="CG">Congo</SelectItem>
                            <SelectItem value="CD">Congo (DRC)</SelectItem>
                            <SelectItem value="CI">Côte d'Ivoire</SelectItem>
                            <SelectItem value="DJ">Djibouti</SelectItem>
                            <SelectItem value="EG">Egypt</SelectItem>
                            <SelectItem value="GQ">Equatorial Guinea</SelectItem>
                            <SelectItem value="ER">Eritrea</SelectItem>
                            <SelectItem value="SZ">Eswatini</SelectItem>
                            <SelectItem value="ET">Ethiopia</SelectItem>
                            <SelectItem value="GA">Gabon</SelectItem>
                            <SelectItem value="GM">Gambia</SelectItem>
                            <SelectItem value="GH">Ghana</SelectItem>
                            <SelectItem value="GN">Guinea</SelectItem>
                            <SelectItem value="GW">Guinea-Bissau</SelectItem>
                            <SelectItem value="KE">Kenya</SelectItem>
                            <SelectItem value="LS">Lesotho</SelectItem>
                            <SelectItem value="LR">Liberia</SelectItem>
                            <SelectItem value="LY">Libya</SelectItem>
                            <SelectItem value="MG">Madagascar</SelectItem>
                            <SelectItem value="MW">Malawi</SelectItem>
                            <SelectItem value="ML">Mali</SelectItem>
                            <SelectItem value="MR">Mauritania</SelectItem>
                            <SelectItem value="MU">Mauritius</SelectItem>
                            <SelectItem value="MA">Morocco</SelectItem>
                            <SelectItem value="MZ">Mozambique</SelectItem>
                            <SelectItem value="NA">Namibia</SelectItem>
                            <SelectItem value="NE">Niger</SelectItem>
                            <SelectItem value="NG">Nigeria</SelectItem>
                            <SelectItem value="RW">Rwanda</SelectItem>
                            <SelectItem value="ST">São Tomé and Príncipe</SelectItem>
                            <SelectItem value="SN">Senegal</SelectItem>
                            <SelectItem value="SC">Seychelles</SelectItem>
                            <SelectItem value="SL">Sierra Leone</SelectItem>
                            <SelectItem value="SO">Somalia</SelectItem>
                            <SelectItem value="ZA">South Africa</SelectItem>
                            <SelectItem value="SS">South Sudan</SelectItem>
                            <SelectItem value="SD">Sudan</SelectItem>
                            <SelectItem value="TZ">Tanzania</SelectItem>
                            <SelectItem value="TG">Togo</SelectItem>
                            <SelectItem value="TN">Tunisia</SelectItem>
                            <SelectItem value="UG">Uganda</SelectItem>
                            <SelectItem value="ZM">Zambia</SelectItem>
                            <SelectItem value="ZW">Zimbabwe</SelectItem>
                            {/* Non-African countries */}
                            <SelectItem value="US">United States</SelectItem>
                            <SelectItem value="GB">United Kingdom</SelectItem>
                            <SelectItem value="OTHER">Other</SelectItem>
                          </SelectContent>
                        </Select>
                        {errors.country && (
                          <p className="text-xs sm:text-sm text-destructive">
                            {errors.country}
                          </p>
                        )}
                        {/* Currency & Timezone auto-populated from selected country */}
                        {formData.country && (
                          <div className="mt-2 sm:mt-3 p-2 sm:p-3 bg-primary/5 rounded-md border border-primary/20">
                            <div className="grid grid-cols-2 gap-2 sm:gap-3">
                              <div>
                                <p className="text-xs text-muted-foreground">Currency</p>
                                <p className="text-sm sm:text-base font-semibold text-primary">
                                  {getCurrencyForCountry(formData.country)}
                                </p>
                              </div>
                              <div>
                                <p className="text-xs text-muted-foreground">Timezone</p>
                                <p className="text-xs sm:text-sm font-medium text-foreground">
                                  {getTimezoneForCountry(formData.country)}
                                </p>
                              </div>
                            </div>
                            <p className="text-xs text-muted-foreground mt-2 pt-2 border-t border-border/50">
                              Auto-detected: {getCountryPreset(formData.country)?.name}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                )}

                <Button
                  type="submit"
                  className="w-full h-11 sm:h-12 text-base touch-manipulation"
                  disabled={isLoading}
                >
                  {isLoading && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Create Account & Continue
                </Button>
              </form>

              <div className="mt-5 sm:mt-6 text-center">
                <Button
                  type="button"
                  variant="link"
                  className="text-sm sm:text-base min-h-[44px] touch-manipulation"
                  onClick={() => navigate("/auth")}
                >
                  Already have an account? Sign in
                </Button>
              </div>

              <div className="mt-2 text-center text-xs sm:text-sm text-muted-foreground">
                <p>By creating an account, you agree to our Terms of Service</p>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default SchoolAdminSignup;
