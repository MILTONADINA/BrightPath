import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { useInitializeTenant, useInitializeGroupTenant } from "@/hooks/useSetup";
import { supabase } from "@/integrations/supabase/client";
import { getCurrencyForCountry } from "@/lib/constants/countryMappings";
import { z } from "zod";

export interface SignupFormData {
  fullName: string;
  email: string;
  password: string;
  schoolName: string;
  schoolLevel: string;
  country: string;
}

export type SetupType = "standalone" | "group";

const signupSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .refine(
      (val) => val.trim().includes(" "),
      "Please enter your first and last name"
    ),
  email: z.string().trim().email("Please enter a valid email address"),
  password: z
    .string()
    .min(12, "Password must be at least 12 characters")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[0-9]/, "Password must contain at least one digit")
    .regex(
      /[!@#$%^&*(),.?":{}|<>]/,
      "Password must contain at least one special character"
    ),
  schoolName: z
    .string()
    .trim()
    .min(2, "School/organization name must be at least 2 characters"),
  country: z.string().min(1, "Please select a country"),
  schoolLevel: z.string().min(1, "Please select a school level"),
});

export function useSchoolAdminSignup() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { refreshUserData } = useAuth();
  const [searchParams] = useSearchParams();
  const { mutateAsync: initializeTenant } = useInitializeTenant();
  const { mutateAsync: initializeGroupTenant } = useInitializeGroupTenant();

  const [setupType, setSetupType] = useState<SetupType>("standalone");

  useEffect(() => {
    const typeParam = searchParams.get("type");
    if (typeParam === "standalone" || typeParam === "group") {
      setSetupType(typeParam);
    }
  }, [searchParams]);

  // Pre-fill email from query param (used by SetupRequired recovery flow)
  const prefillEmail = searchParams.get("email") || "";

  const [formData, setFormData] = useState<SignupFormData>({
    fullName: "",
    email: prefillEmail,
    password: "",
    schoolName: "",
    schoolLevel: "",
    country: "",
  });
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = () => {
    try {
      signupSchema.parse(formData);
      setErrors({});
      return true;
    } catch (error) {
      if (error instanceof z.ZodError) {
        const fieldErrors: Record<string, string> = {};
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
    provider: "google" | "azure"
  ) => {
    try {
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
    setErrors({});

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

      // Split full name into first + last
      const nameParts = formData.fullName.trim().split(/\s+/);
      const firstName = nameParts[0];
      const lastName = nameParts.slice(1).join(" ");
      const fullName = formData.fullName.trim();

      // Normalize email
      const normalizedEmail = formData.email.trim().toLowerCase();

      // Auto-derive values
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const locale = navigator.language || "en";
      const currency = getCurrencyForCountry(formData.country);

      // 1. Sign up with Supabase
      const { data: authData, error: signUpError } = await supabase.auth.signUp(
        {
          email: normalizedEmail,
          password: formData.password,
          options: {
            emailRedirectTo: `${window.location.origin}/admin/dashboard`,
            data: {
              full_name: fullName,
              first_name: firstName,
              last_name: lastName,
              school_name: formData.schoolName,
              setup_type: setupType,
              school_type: formData.schoolLevel,
              country: formData.country,
              role: "owner",
            },
          },
        }
      );

      if (signUpError) {
        const { prodConsole: debugConsole } = await import("@/lib/production-logger");
        debugConsole.error("Signup error object:", JSON.stringify(signUpError));
        let errorMessage = signUpError.message;
        const errorStatus = (signUpError as { status?: number }).status;

        if (errorStatus === 429) {
          errorMessage = "Too many sign-up attempts. Please try again later.";
        } else if (errorMessage.includes("already registered") || errorMessage.includes("user already registered")) {
          errorMessage = "This email is already registered. Please try logging in.";
        }
        throw new Error(errorMessage);
      }
      if (!authData.user) throw new Error("Failed to create account");

      // 2. Ensure session
      const getOrCreateSession = async () => {
        const { data } = await supabase.auth.getSession();
        if (!data.session) {
          const { error: loginErr } = await supabase.auth.signInWithPassword({
            email: normalizedEmail,
            password: formData.password,
          });
          if (loginErr) {
            return { session: null, needsEmailConfirmation: true };
          }
          const { data: data2 } = await supabase.auth.getSession();
          return { session: data2.session, needsEmailConfirmation: false };
        }
        return { session: data.session, needsEmailConfirmation: false };
      };

      const { session: activeSession, needsEmailConfirmation: _needsEmailConfirmation } =
        await getOrCreateSession();

      if (!activeSession) {
        const { error: finalLoginErr } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password: formData.password,
        });
        if (finalLoginErr) {
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.warn(
            "Could not establish session after signup, but proceeding:",
            finalLoginErr
          );
        }
      }

      // 3. Initialize tenant via backend API
      if (setupType === "standalone") {
        await initializeTenant({
          p_school_name: formData.schoolName,
          p_country_code: formData.country || "KE",
          p_currency: currency,
          p_school_type: formData.schoolLevel || "secondary",
          p_full_name: fullName,
          p_email: normalizedEmail,
          p_user_id: authData.user.id,
        });
      } else {
        await initializeGroupTenant({
          p_organization_name: formData.schoolName,
          p_country_code: formData.country || "KE",
          p_currency: currency,
          p_full_name: fullName,
          p_email: normalizedEmail,
          p_user_id: authData.user.id,
        });
      }

      // 4. Refresh AuthContext
      await refreshUserData();

      setTimeout(() => {
        toast({
          title: "Welcome to BrightPath!",
          description: "Your school has been created. Let's get you set up.",
        });
      }, 0);

      // 5. Navigate directly to admin dashboard (NOT the wizard)
      navigate("/admin/dashboard");
    } catch (error: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Signup error:", error);

      const errorObj = error as { message?: string; status?: number };
      const errorMessage = errorObj.message?.toLowerCase() || "";
      const errorStatus = errorObj.status;

      // Handle "User already registered" — try auto-login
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
            setTimeout(() => {
              toast({
                title: "Account Exists",
                description:
                  "This email is already registered. Please sign in with your password.",
                variant: "destructive",
              });
            }, 0);
            setTimeout(() => {
              navigate("/auth", { state: { email: normalizedEmail } });
            }, 1500);
            return;
          }

          if (loginData.user) {
            setTimeout(() => {
              toast({
                title: "Welcome Back!",
                description: "Redirecting to your dashboard...",
              });
            }, 0);
            setTimeout(() => {
              navigate("/admin/dashboard");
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
