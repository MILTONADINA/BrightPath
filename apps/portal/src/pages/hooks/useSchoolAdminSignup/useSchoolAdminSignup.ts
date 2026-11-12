import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { useInitializeTenant, useInitializeGroupTenant } from "@/hooks/useSetup";
import { supabase } from "@/lib/auth/supabase-client";
import { isLegacyProviderAuthAllowed, PROVIDER_AUTH_DISABLED_MESSAGE } from "@/lib/web-session/provider-auth-gate";
import { assertBrowserAuthCeremonyAllowed, isBffCeremonyUnavailable } from "@/lib/bff/bff-ceremony-guard";
import { getCurrencyForCountry } from "@/lib/constants/countryMappings";
import { recordConsents } from "@/lib/api/userConsents";
import { CONSENT_DEFINITIONS } from "@/lib/constants/consents";
import type { SignupFormData, SetupType } from "./schema";
import { validateSignupForm, getFriendlyErrorMessage } from "./schema";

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

  const prefillEmail = searchParams.get("email") || "";

  const [formData, setFormData] = useState<SignupFormData>({
    fullName: "",
    email: prefillEmail,
    password: "",
    schoolName: "",
    schoolLevel: "",
    country: "",
    acceptedTerms: false,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = () => {
    const result = validateSignupForm(formData);
    if (result.valid) {
      setErrors({});
      return true;
    }
    setErrors(result.errors);
    return false;
  };

  const handleSocialSignup = async (
    provider: "google" | "azure" | "facebook" | "twitter"
  ) => {
    // Feature 42 FR-002: browser OAuth is provider Auth; off outside legacy.
    if (!isLegacyProviderAuthAllowed()) {
      toast({ title: "Social Signup Unavailable", description: PROVIDER_AUTH_DISABLED_MESSAGE, variant: "destructive" });
      return;
    }
    try {
      assertBrowserAuthCeremonyAllowed("social-oauth"); // FR-004
      const { error } = await supabase.auth.signInWithOAuth({
        provider: provider,
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      });
      if (error) throw error;
    } catch (error: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error(`${provider} signup error:`, error);
      toast({
        title: "Social Signup Failed",
        description: isBffCeremonyUnavailable(error)
          ? error.message
          : `Failed to sign up with ${provider}. Please try again.`,
        variant: "destructive",
      });
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrors({});

    // Feature 42 FR-002: browser signup is provider Auth. No NestJS signup
    // ceremony is specified, so it is disabled outside legacy mode.
    if (!isLegacyProviderAuthAllowed()) {
      setIsLoading(false);
      toast({ title: "Sign-up Unavailable", description: PROVIDER_AUTH_DISABLED_MESSAGE, variant: "destructive" });
      return;
    }

    try {
      if (!validateForm()) {
        setIsLoading(false);
        toast({ title: "Validation Error", description: "Please check the form for errors", variant: "destructive" });
        return;
      }

      const nameParts = formData.fullName.trim().split(/\s+/);
      const firstName = nameParts[0];
      const lastName = nameParts.slice(1).join(" ");
      const fullName = formData.fullName.trim();
      const normalizedEmail = formData.email.trim().toLowerCase();
      const currency = getCurrencyForCountry(formData.country);

      assertBrowserAuthCeremonyAllowed("sign-up"); // FR-004: no BFF sign-up yet
      const { data: authData, error: signUpError } = await supabase.auth.signUp({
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
            // Must match the role the backend init creates (group -> owner,
            // standalone -> school_admin). The client falls back to this
            // metadata role for routing while backend /auth/roles is still
            // populating right after signup; a hardcoded "owner" misrouted
            // standalone admins to /owner/dashboard (the network/group view).
            role: setupType === "group" ? "owner" : "school_admin",
          },
        },
      });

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

      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!sessionData.session) {
        const { error: loginErr } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password: formData.password,
        });
        if (loginErr) {
          setTimeout(() => {
            toast({
              title: "Check Your Email",
              description: "We've sent a confirmation link to " + normalizedEmail + ". Please verify your email, then sign in.",
            });
          }, 0);
          void navigate("/auth", { state: { email: normalizedEmail } }); // void: navigate does not reject
          return;
        }
      }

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

      // GDPR: record acceptance of the Privacy Policy + Terms. The form cannot
      // submit without acceptedTerms === true (enforced by validateForm), so
      // every successful signup has consented. Append one immutable row per
      // required document through the NestJS API. Best-effort: a consent-write
      // failure must not roll back an otherwise-successful account creation,
      // but it is logged so the gap is visible. Identity and any available
      // tenant context are resolved from the signed session by the backend.
      try {
        await recordConsents(
          CONSENT_DEFINITIONS.map((definition) => ({
            purpose: definition.purpose,
            version: definition.version,
            accepted: true,
          }))
        );
      } catch (consentError) {
        const { prodConsole: consentLog } = await import("@/lib/production-logger");
        consentLog.error("Failed to persist signup consents:", consentError);
      }

      await refreshUserData();

      setTimeout(() => {
        toast({
          title: "Welcome to BrightPath!",
          description: "Your school has been created. Let's get you set up.",
        });
      }, 0);

      void navigate("/admin/dashboard"); // void: navigate does not reject
    } catch (error: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Signup error:", error);
      if (isBffCeremonyUnavailable(error)) {
        setTimeout(() => {
          toast({ title: "Unavailable", description: error.message, variant: "destructive" });
        }, 0);
        return;
      }

      const errorObj = error as { message?: string; status?: number };
      const errorMessage = errorObj.message?.toLowerCase() || "";
      const errorStatus = errorObj.status;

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
                description: "This email is already registered. Please sign in with your password.",
                variant: "destructive",
              });
            }, 0);
            setTimeout(() => {
              void navigate("/auth", { state: { email: normalizedEmail } }); // void: navigate does not reject
            }, 1500);
            return;
          }

          if (loginData.user) {
            setTimeout(() => {
              toast({ title: "Welcome Back!", description: "Redirecting to your dashboard..." });
            }, 0);
            setTimeout(() => {
              void navigate("/admin/dashboard"); // void: navigate does not reject
            }, 1000);
            return;
          }
        } catch (loginErr) {
          const { prodConsole: logConsole } = await import("@/lib/production-logger");
          logConsole.error("Auto-login error:", loginErr);
        }
      }

      const userFacingMessage = getFriendlyErrorMessage(error);

      setTimeout(() => {
        toast({ title: "Signup Failed", description: userFacingMessage, variant: "destructive" });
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
