import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { useInitializeTenant, useInitializeGroupTenant } from "@/hooks/useSetup";
import { supabase } from "@/integrations/supabase/client";
import { getCurrencyForCountry } from "@/lib/constants/countryMappings";
import { z } from "zod";

export interface SignupFormData {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
  schoolName: string;
  schoolType: string;
  country: string;
}

export type SetupType = "standalone" | "group" | null;

const createSignupSchema = (setupType: SetupType) => {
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

export function useSchoolAdminSignup() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { refreshUserData } = useAuth();
  const [searchParams] = useSearchParams();
  const { mutateAsync: initializeTenant } = useInitializeTenant();
  const { mutateAsync: initializeGroupTenant } = useInitializeGroupTenant();

  // Support URL parameter to set setup type (for testing/automation)
  const [setupType, setSetupType] = useState<SetupType>(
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
  const [formData, setFormData] = useState<SignupFormData>({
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
        const { prodConsole: debugConsole } = await import("@/lib/production-logger");
        debugConsole.error("Signup error object:", JSON.stringify(signUpError));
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
      // Only initialize tenant for standalone schools
      // Group schools will go through organization setup flow
      if (setupType === "standalone") {
        await initializeTenant({
            p_school_name: formData.schoolName,
            p_country_code: formData.country || "KE",
            p_currency: getCurrencyForCountry(formData.country || "KE"), // Auto-populated: supports all 54 African currencies
            p_school_type: formData.schoolType || "secondary",
            p_full_name: fullName,
            p_email: normalizedEmail,
            p_user_id: authData.user.id,
        });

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

        await initializeGroupTenant({
            p_organization_name: orgName,
            p_country_code: formData.country || "KE",
            p_currency: getCurrencyForCountry(formData.country || "KE"),
            p_full_name: fullName,
            p_email: normalizedEmail,
            p_user_id: authData.user.id,
        });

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

  return {
    setupType,
    setSetupType,
    formData,
    setFormData,
    isLoading,
    errors,
    handleSocialSignup,
    handleSignup,
    navigate,
  };
}
