/**
 * School admin sign-up hook — FR-002 / FR-009 / FR-016.
 *
 * Self-service sign-up is off in release 1 (OWNER-IDENTITY-001) and OAuth is
 * off (O-05-1). The browser makes no provider call: the former
 * provider `signUp`, `signInWithPassword`, `getSession` and
 * `signInWithOAuth` calls are removed. Both handlers have no success path and
 * throw the one generic AUTH_OPERATION_DISABLED error; the availability flags
 * tell the page to render neither the sign-up form nor any social button.
 * The `/school-admin/signup` route already redirects to `/auth`.
 */
import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AUTH_OPERATION_DISABLED } from "@/lib/auth/authService";
import type { SignupFormData, SetupType } from "./schema";

/** Release-1 availability (deny by default; no profile cell enables these). */
export const SCHOOL_ADMIN_SIGNUP_AVAILABLE = false as const;
export const SOCIAL_SIGNUP_AVAILABLE = false as const;

function disabled(): never {
  throw new Error(AUTH_OPERATION_DISABLED);
}

export function useSchoolAdminSignup() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [setupType, setSetupType] = useState<SetupType>("standalone");

  useEffect(() => {
    const typeParam = searchParams.get("type");
    if (typeParam === "standalone" || typeParam === "group") {
      setSetupType(typeParam);
    }
  }, [searchParams]);

  const [formData, setFormData] = useState<SignupFormData>({
    fullName: "",
    email: searchParams.get("email") || "",
    password: "",
    schoolName: "",
    schoolLevel: "",
    country: "",
    acceptedTerms: false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  /** OAuth sign-up: disabled ceremony (O-05-1). */
  const handleSocialSignup = async (
    _provider: "google" | "azure" | "facebook" | "twitter",
  ): Promise<never> => disabled();

  /** Email/password self-service sign-up: disabled (OWNER-IDENTITY-001). */
  const handleSignup = async (e: React.FormEvent): Promise<never> => {
    e.preventDefault();
    setErrors({ form: AUTH_OPERATION_DISABLED });
    return disabled();
  };

  return {
    setupType,
    setSetupType,
    formData,
    setFormData,
    isLoading: false,
    errors,
    signupAvailable: SCHOOL_ADMIN_SIGNUP_AVAILABLE,
    socialSignupAvailable: SOCIAL_SIGNUP_AVAILABLE,
    handleSocialSignup,
    handleSignup,
    navigate,
  };
}
