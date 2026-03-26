import { useState, useEffect } from "react";
import ApartmentIcon from "@mui/icons-material/Apartment";
import BusinessIcon from "@mui/icons-material/Business";
import CircularProgress from "@mui/material/CircularProgress";
import SchoolIcon from "@mui/icons-material/School";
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
import { useToast } from "@/hooks/useToast";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { supabase } from "@/integrations/supabase/client";
import { z } from "zod";
import { CleanupTestUsers } from "@/components/admin/CleanupTestUsers";
import { FcGoogle } from "react-icons/fc";
import { FaMicrosoft, FaFacebook, FaXTwitter } from "react-icons/fa6";
import { useAuth } from "@/contexts/AuthContext";
import { useInitializeTenant, useInitializeGroupTenant } from "@/hooks/useSetup";
import { getCurrencyForCountry, getCountryPreset, getTimezoneForCountry } from "@/lib/constants/countryMappings";
import Box from "@mui/material/Box";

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
  const { mutateAsync: initializeTenant } = useInitializeTenant();
  const { mutateAsync: initializeGroupTenant } = useInitializeGroupTenant();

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

  return (
    <Box sx={{ p: { sm: 3, xs: 2 }, display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center' }}>
      <Box sx={{ top: { sm: 16 }, right: { sm: 16 } ,  position: 'absolute', top: 1, right: 1 }}>
        {import.meta.env.DEV && <CleanupTestUsers />}
      </Box>
      <Card sx={{ width: '100%', maxWidth: 'md', boxShadow: 3 }}>
        <CardHeader sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 }, textAlign: 'center', px: { sm: 3 }, pt: { sm: 4 } }}>
          <Box sx={{ mb: { sm: 2 } ,  display: 'flex', justifyContent: 'center', mb: 1.5 }}>
            <SchoolIcon sx={{ height: { sm: 48 }, width: { sm: 48 }, color: 'primary.main' }} />
          </Box>
          <CardTitle sx={{ fontSize: { sm: '1.5rem' }, fontWeight: 700 }}>
            Setup Your School
          </CardTitle>
          <CardDescription sx={{ fontSize: { sm: '1rem' } }}>
            Create your school administrator account to get started
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ px: { sm: 3 }, pb: { sm: 4 } }}>
          {!setupType ? (
            <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2.5 } ,  display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary', textAlign: 'center', mb: { sm: 3 } }}>
                Choose how you want to set up your account
              </Box>

              <Box sx={{ gap: { sm: 2 } ,  display: 'grid', gap: 1.5 }}>
                <Card
                  onClick={() => setSetupType("standalone")}
                >
                  <CardContent sx={{ p: { sm: 3 } }}>
                    <Box sx={{ gap: { sm: 2 }, display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                      <Box sx={{ p: { sm: 1.5, xs: 1 }, borderRadius: '8px', flexShrink: 0, bgcolor: 'primary.light' }}>
                        <ApartmentIcon sx={{ height: { sm: 24 }, width: { sm: 24 }, color: 'primary.main' }} />
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Box component="h3" sx={{ fontWeight: 600, fontSize: { sm: '1.125rem' }, mb: { sm: 1 } }}>
                          Standalone School
                        </Box>
                        <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>
                          Perfect for individual schools. Set up and manage a
                          single school with full administrative control.
                        </Box>
                      </Box>
                    </Box>
                  </CardContent>
                </Card>

                <Card
                  onClick={() => setSetupType("group")}
                >
                  <CardContent sx={{ p: { sm: 3 } }}>
                    <Box sx={{ gap: { sm: 2 }, display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                      <Box sx={{ p: { sm: 1.5, xs: 1 }, borderRadius: '8px', flexShrink: 0, bgcolor: 'primary.light' }}>
                        <BusinessIcon sx={{ height: { sm: 24 }, width: { sm: 24 }, color: 'primary.main' }} />
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Box component="h3" sx={{ fontWeight: 600, fontSize: { sm: '1.125rem' }, mb: { sm: 1 } }}>
                          Group of Schools
                        </Box>
                        <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>
                          Ideal for managing multiple schools under one
                          organization with centralized oversight and reporting.
                        </Box>
                      </Box>
                    </Box>
                  </CardContent>
                </Card>
              </Box>

              <Box sx={{ mt: { sm: 3 } ,  mt: 2, textAlign: 'center' }}>
                <Button
                  type="button"
                  variant="link"
                  sx={{ fontSize: { sm: '1rem' }, minHeight: '44px' }}
                  onClick={() => navigate("/auth")}
                >
                  Already have an account? Sign in
                </Button>
              </Box>
            </Box>
          ) : (
            <>
              <Box sx={{ flexDirection: { sm: 'row' }, alignItems: { sm: 'center' } ,  mb: 2, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSetupType(null)}
                  sx={{ minHeight: '44px' }}
                >
                  ← Change Setup Type
                </Button>
                <Box component="span" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>
                  {setupType === "standalone"
                    ? "Standalone School"
                    : "Group of Schools"}
                </Box>
              </Box>

              <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } ,  display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Box sx={{ gap: { sm: 1.5 } ,  display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleSocialSignup("google")}
                    sx={{ width: '100%', height: { sm: 48 }, fontSize: { sm: '1rem' } }}
                  >
                    <FcGoogle sx={{ mr: { sm: 1 }, height: { sm: 20 }, width: { sm: 20 } }} />
                    <Box component="span" sx={{ display: { sm: 'inline' } }}>Google</Box>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleSocialSignup("azure")}
                    sx={{ width: '100%', height: { sm: 48 }, fontSize: { sm: '1rem' } }}
                  >
                    <FaMicrosoft className="text-[#00A4EF]" sx={{ mr: { sm: 1 }, height: 16, width: 16 }} />
                    <Box component="span" sx={{ display: { sm: 'inline' } }}>Microsoft</Box>
                  </Button>
                </Box>

                <Box sx={{ gap: { sm: 1.5 } ,  display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleSocialSignup("facebook")}
                    sx={{ width: '100%', height: { sm: 48 } }}
                    aria-label="Sign up with Facebook"
                  >
                    <FaFacebook
                      className="text-[#1877F2]" sx={{ height: { sm: 20 }, width: { sm: 20 } }}
                      aria-hidden="true"
                    />
                    <span className="sr-only">Facebook</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleSocialSignup("twitter")}
                    aria-label="Sign up with Twitter"
                    sx={{ width: '100%', height: { sm: 48 } }}
                  >
                    <FaXTwitter
                      sx={{ height: { sm: 20 }, width: { sm: 20 } }}
                      aria-hidden="true"
                    />
                    <span className="sr-only">Twitter</span>
                  </Button>
                </Box>

                <Box sx={{ position: 'relative' }}>
                  <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center' }}>
                    <Separator sx={{ width: '100%' }} />
                  </Box>
                  <Box sx={{ position: 'relative', display: 'flex', justifyContent: 'center', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                    <Box component="span" sx={{ bgcolor: 'background.default', px: 1, color: 'text.secondary' }}>
                      Or continue with email
                    </Box>
                  </Box>
                </Box>
              </Box>

              <Box component="form" onSubmit={handleSignup} sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 2 }} noValidate>
                <Box sx={{ gridTemplateColumns: { sm: 'repeat(2, 1fr)' }, gap: { sm: 2 } ,  display: 'grid', gridTemplateColumns: 'repeat(1, minmax(0, 1fr))', gap: 1.5 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label htmlFor="firstName" sx={{ fontSize: { sm: '1rem' } }}>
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
                      sx={{ height: { sm: 48 }, fontSize: '1rem' }}
                      required
                    />
                    {errors.firstName && (
                      <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'error.main' }}>
                        {errors.firstName}
                      </Box>
                    )}
                  </Box>

                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label htmlFor="lastName" sx={{ fontSize: { sm: '1rem' } }}>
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
                      sx={{ height: { sm: 48 }, fontSize: '1rem' }}
                      required
                    />
                    {errors.lastName && (
                      <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'error.main' }}>
                        {errors.lastName}
                      </Box>
                    )}
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="email" sx={{ fontSize: { sm: '1rem' } }}>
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
                    sx={{ height: { sm: 48 }, fontSize: '1rem' }}
                    required
                  />
                  {errors.email && (
                    <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'error.main' }}>
                      {errors.email}
                    </Box>
                  )}
                </Box>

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
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Label
                        htmlFor="schoolName"
                        sx={{ fontSize: { sm: '1rem' } }}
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
                        sx={{ height: { sm: 48 }, fontSize: '1rem' }}
                        required
                      />
                      {errors.schoolName && (
                        <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'error.main' }}>
                          {errors.schoolName}
                        </Box>
                      )}
                    </Box>


                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label htmlFor="schoolType">School Type *</Label>
                        <Select
                          value={formData.schoolType}
                          onValueChange={(value) =>
                            setFormData({ ...formData, schoolType: value })
                          }
                        >
                          <SelectTrigger id="schoolType" sx={{ height: { sm: 48 } }}>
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
                          <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'error.main' }}>
                            {errors.schoolType}
                          </Box>
                        )}
                      </Box>

                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label htmlFor="country">Country *</Label>
                        <Select
                          value={formData.country}
                          onValueChange={(value) =>
                            setFormData({ ...formData, country: value })
                          }
                        >
                          <SelectTrigger id="country" sx={{ height: { sm: 48 } }}>
                            <SelectValue placeholder="Select country" />
                          </SelectTrigger>
                          <SelectContent sx={{ maxHeight: '300px' }}>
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
                          </SelectContent>
                        </Select>
                        {errors.country && (
                          <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'error.main' }}>
                            {errors.country}
                          </Box>
                        )}
                        {/* Currency & Timezone auto-populated from selected country */}
                        {formData.country && (
                          <Box sx={{ mt: { sm: 1.5, xs: 1 }, p: { sm: 1.5, xs: 1 }, borderRadius: '6px', border: 1, borderColor: 'divider', bgcolor: 'action.hover' }}>
                            <Box sx={{ gap: { sm: 1.5 } ,  display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
                              <div>
                                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Currency</Box>
                                <Box component="p" sx={{ fontSize: { sm: '1rem' }, fontWeight: 600, color: 'primary.main' }}>
                                  {getCurrencyForCountry(formData.country)}
                                </Box>
                              </div>
                              <div>
                                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Timezone</Box>
                                <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, fontWeight: 500, color: 'text.primary' }}>
                                  {getTimezoneForCountry(formData.country)}
                                </Box>
                              </div>
                            </Box>
                            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1, pt: 1, borderTop: 1, borderColor: 'divider' }}>
                              Auto-detected: {getCountryPreset(formData.country)?.name}
                            </Box>
                          </Box>
                        )}
                      </Box>
                    </Box>
                  </>
                )}

                <Button
                  type="submit"
                  sx={{ width: '100%', height: { sm: 48 }, fontSize: '1rem' }}
                  disabled={isLoading}
                >
                  {isLoading && (
                    <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
                  )}
                  Create Account & Continue
                </Button>
              </Box>

              <Box sx={{ mt: { sm: 3 } ,  mt: 2.5, textAlign: 'center' }}>
                <Button
                  type="button"
                  variant="link"
                  sx={{ fontSize: { sm: '1rem' }, minHeight: '44px' }}
                  onClick={() => navigate("/auth")}
                >
                  Already have an account? Sign in
                </Button>
              </Box>

              <Box sx={{ fontSize: { sm: '0.875rem' } ,  mt: 1, textAlign: 'center', fontSize: '0.75rem', color: 'text.secondary' }}>
                <p>By creating an account, you agree to our Terms of Service</p>
              </Box>
            </>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}

export default SchoolAdminSignup;
