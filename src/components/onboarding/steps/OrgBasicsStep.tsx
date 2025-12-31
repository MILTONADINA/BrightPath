import { useState, useEffect } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { backendApi } from "@/lib/backend-api";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { OnboardingStepProps } from "@/types/onboarding";
import { TIMEZONES } from "@/lib/constants/timezones";
import { LOCALES } from "@/lib/constants/locales";

// ... (Schema update)
const orgBasicsSchema = z.object({
  // Basic info
  orgName: z
    .string()
    .min(2, "Organization name must be at least 2 characters")
    .max(100),
  slug: z
    .string()
    .min(3, "Slug must be at least 3 characters")
    .regex(/^[a-z0-9-]+$/, "Slug can only contain lowercase letters, numbers, and hyphens"),
  countryPresetId: z.string().min(1, "Please select a country"),
  currency: z.string().min(3, "Please select a currency"),
  timezone: z.string().min(1, "Please select a timezone"),
  locale: z.string().min(1, "Please select a language"),

  // Contact details
  address: z.string().optional(),
  city: z.string().optional(),
  postalCode: z.string().optional(),
  phone: z
    .string()
    .optional()
    .refine(
      (val) => !val || /^\+?[1-9]\d{1,14}$/.test(val.replace(/[\s\-()]/g, "")),
      "Please enter a valid phone number (E.164 format recommended, e.g. +254722123456)"
    ),
  email: z
    .string()
    .email("Please enter a valid email address")
    .optional()
    .or(z.literal("")),
  website: z
    .string()
    .url("Please enter a valid URL (e.g. https://example.com)")
    .optional()
    .or(z.literal("")),

  // School characteristics
  curriculum: z.string().optional(),
  boardingType: z.enum(["day", "boarding", "mixed"]).optional(),
  gender: z.enum(["co-ed", "boys", "girls"]).optional(),
  capacity: z
    .number()
    .int("Capacity must be a whole number")
    .positive("Capacity must be greater than 0")
    .max(50000, "Capacity seems unusually high, please verify")
    .optional()
    .or(z.literal(0).transform(() => undefined)),

  // Optional additional fields
  principalName: z.string().optional(),
  establishedYear: z
    .number()
    .int("Year must be a whole number")
    .min(1800, "Year seems too old")
    .max(new Date().getFullYear(), "Year cannot be in the future")
    .optional()
    .or(z.literal(0).transform(() => undefined)),
});

type OrgBasicsForm = z.infer<typeof orgBasicsSchema>;

interface CountryPreset {
  id: string;
  name: string;
}

export function OrgBasicsStep({ onNext }: OnboardingStepProps) {
  const [countryPresets, setCountryPresets] = useState<CountryPreset[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<OrgBasicsForm>({
    resolver: zodResolver(orgBasicsSchema),
    defaultValues: {
      countryPresetId: "",
      locale: "en-US",
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
    mode: "onChange", // Validate on change to update isValid
  });

  // Handler for when form validation fails
  const onInvalid = (formErrors: typeof errors) => {
    const firstError = Object.values(formErrors)[0];
    let errorMessage = "Please fill in all required fields correctly.";
    
    if (firstError && "message" in firstError) {
      errorMessage = (firstError as { message: string }).message || errorMessage;
    }

    toast({
      title: "Validation Error",
      description: errorMessage,
      variant: "destructive",
    });
  };

  const selectedCountry = watch("countryPresetId") ?? "";

  const loadCountryPresets = async () => {
    try {
      const { data, error } = await supabase
        .from("country_presets")
        .select("id, name")
        .order("name");

      if (error) throw error;
      setCountryPresets(
        (data || []).map((p) => ({
          id: p.id,
          name: p.name || "Unknown Country",
        }))
      );
    } catch (error: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to load country presets:", error);
      toast({
        title: "Error",
        description: "Failed to load country presets",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadCountryPresets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-load timezone and locale when country is selected
  useEffect(() => {
    if (!selectedCountry) return;

    const loadCountryDetails = async () => {
      try {
        // Use actual DB columns: timezone, date_format, academic_structure (not 'formats')
        const { data: countryPreset, error } = await supabase
          .from("country_presets")
          .select("currency, timezone")
          .eq("id", selectedCountry)
          .maybeSingle();

        if (error) {
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.error("Failed to load country preset details:", error);
          return;
        }

        if (!countryPreset) {
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.warn("Country preset not found for ID:", selectedCountry);
          return;
        }

        // Auto-set timezone if available
        if (countryPreset.timezone) {
          setValue("timezone", countryPreset.timezone, {
            shouldValidate: true,
          });
        }

        // Auto-set currency if available
        if (countryPreset.currency) {
          setValue("currency", countryPreset.currency, {
            shouldValidate: true,
          });
        }

        // Locale is already set to default 'en-US' in defaultValues
      } catch (error) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Error loading country details:", error);
      }
    };

    loadCountryDetails();
  }, [selectedCountry, setValue]);

  // Auto-generate slug from org name
  useEffect(() => {
    const subscription = watch((value, { name }) => {
      if (name === "orgName" && value.orgName) {
        // Simple slug generation: lowercase, replace non-alphanumeric with hyphen
        const slug = value.orgName
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, ""); // Remove leading/trailing hyphens
        setValue("slug", slug, { shouldValidate: true });
      }
    });
    return () => subscription.unsubscribe();
  }, [watch, setValue]);

  useEffect(() => {
    if (Object.keys(errors).length > 0) {
      // Log error messages to avoid circular JSON structure issues
      const errorMessages = Object.entries(errors).reduce((acc, [key, value]) => {
        acc[key] = value?.message || 'Unknown error';
        return acc;
      }, {} as Record<string, string>);
      console.error("DEBUG: Form Validation Errors:", errorMessages);
    }
  }, [errors]);

  // When country changes, update currency if preset has it
  // This logic is already partly in loadCountryDetails but we need to ensure it persists
  // The loadCountryDetails effect above handles it via setValue("currency"...) if found.
  // We just need to ensure the form has a default currency if nothing selected.


  const onSubmit = async (data: OrgBasicsForm) => {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.info("onSubmit called with data:", data);
    setIsSaving(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        toast({
          title: "Authentication Required",
          description: "Please log in to save organization details.",
          variant: "destructive",
        });
        setIsSaving(false);
        return;
      }

      // Determine if this is a group/network signup
      interface UserMetadata {
        setup_type?: string;
        full_name?: string;
        [key: string]: unknown;
      }
      const setupType = (user.user_metadata as UserMetadata)?.setup_type;
      const isGroupSignup = setupType === "group";

      // Check if profile exists
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("tenant_id, full_name, email")
        .eq("id", user.id)
        .maybeSingle();

      let tenantId: string;

      // If no profile exists, create tenant and profile first
      if (
        !profile ||
        (profileError &&
          "code" in profileError &&
          profileError.code === "PGRST116")
      ) {
        // Get user metadata for name/email
        const fullName =
          (user.user_metadata as UserMetadata)?.full_name ||
          user.email?.split("@")[0] ||
          "User";
        const userEmail = user.email || "";

        // Get country preset details
        const { data: countryPreset, error: countryPresetError } =
          await supabase
            .from("country_presets")
            .select("id, currency")
            .eq("id", data.countryPresetId)
            .maybeSingle();

        if (countryPresetError) {
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.error(
            "Error fetching country preset:",
            countryPresetError
          );
          throw new Error(
            `Failed to load country preset: ${countryPresetError.message}`
          );
        }

        if (!countryPreset) {
          throw new Error("Selected country preset not found");
        }

        // Currency is now from the form
        const currencyCode = data.currency || countryPreset?.currency || "KES";

        // Extract country code from id (e.g. "KE")
        const countryCode = countryPreset.id || "KE";

        // Use different RPC for group vs standalone signup
        // RPC returns JSON object with: { success, tenant_id, organization_id?, user_id, message }
        let initData: {
          success?: boolean;
          tenant_id?: string;
          organization_id?: string;
          school_id?: string;
          user_id?: string;
          message?: string;
        } | null;
        let initError: {
          code?: string;
          message?: string;
          details?: string;
          hint?: string;
        } | null;

        if (isGroupSignup) {
          // Group signup: Create tenant WITHOUT school initially
          const result = await supabase.rpc(
            "initialize_tenant_for_group_signup",
            {
              p_organization_name: data.orgName,  // FIXED: was p_org_name
              p_country_code: countryCode,
              p_currency: currencyCode,
              p_full_name: fullName,
              p_email: userEmail,
            }
          );
          initData = result.data;
          initError = result.error;

          // NEW: Auto-create first school for group users during onboarding
          // This ensures they can complete onboarding steps (like academic structure)
          // They can add more schools later from owner dashboard
          if (!initError && initData?.tenant_id) {  // FIXED: was initData[0]?.tenant_id
            const { prodConsole } = await import("@/lib/production-logger");
            prodConsole.info("Creating first school for group user during onboarding");

            const { data: schoolData, error: schoolError } = await supabase
              .from("organizations")
              .insert({
                tenant_id: initData.tenant_id,  // FIXED: was initData[0].tenant_id
                name: data.orgName,
                type: "secondary", // Maps to institution_level type
                is_active: true,
              })
              .select("id")
              .single();

            if (schoolError) {
              prodConsole.error("Failed to create first school for group user:", schoolError);
              // Don't throw - user can add schools later from owner dashboard
            } else if (schoolData) {
              // Add school_id to result so it gets assigned to profile
              initData.school_id = schoolData.id;  // FIXED: was initData[0].school_id
              prodConsole.info("Successfully created first school for group user:", schoolData.id);
            }
          }
        } else {
          // Standalone signup: Create tenant WITH school
          const result = await supabase.rpc("initialize_tenant_for_signup", {
            p_school_name: data.orgName,
            p_country_code: countryCode,
            p_currency: currencyCode,
            p_school_type: "secondary", // Default, can be changed later
            p_full_name: fullName,
            p_email: userEmail,
          });
          initData = result.data;
          initError = result.error;

          // Map organization_id to school_id for consistency
          if (initData?.organization_id) {
            initData.school_id = initData.organization_id;
          }
        }

        if (initError || !initData) {
          // Provide more helpful error message for database type issues
          let errorMessage =
            initError?.message || "Failed to create organization";

          // Handle specific error cases with user-friendly messages
          if (
            errorMessage.includes("institution_level") ||
            errorMessage.includes("does not exist")
          ) {
            errorMessage =
              "Database configuration error: The institution_level type is missing. Please contact support or check database migrations.";
          } else if (
            errorMessage.includes("Not authenticated") ||
            initError?.code === "PGRST301"
          ) {
            errorMessage =
              "Your session has expired. Please refresh the page and try again.";
          } else if (
            errorMessage.includes("tenant_id") ||
            errorMessage.includes("NOT NULL")
          ) {
            errorMessage =
              "Failed to create organization due to missing required data. Please try again or contact support.";
          } else if (initError?.code === "23505") {
            // Unique constraint violation
            errorMessage =
              "An organization with this name already exists. Please use a different name.";
          } else if (initError?.code === "23503") {
            // Foreign key violation
            errorMessage = "Database integrity error. Please contact support.";
          }

          // Log full error details for debugging
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.error("Failed to initialize tenant for signup:", {
            code: initError?.code,
            message: initError?.message,
            details: initError?.details,
            hint: initError?.hint,
            isGroupSignup,
          });

          throw new Error(errorMessage);
        }

        tenantId = initData?.tenant_id;  // FIXED: was initData[0]?.tenant_id
        if (!tenantId) {
          throw new Error("Failed to get tenant ID after creation");
        }

        // CRITICAL: Assign user role after tenant creation
        // This is required for the dashboard to know where to redirect the user
        const roleToAssign = isGroupSignup ? "owner" : "school_admin";
        try {
          await backendApi.post('/user-roles/upsert', {
            user_id: user.id,
            role: roleToAssign,
            tenant_id: tenantId,
          });
        } catch (roleErr) {
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.error("Failed to assign user role:", roleErr);
          // Don't throw - role may have been created by trigger, continue anyway
        }

        // CRITICAL: Update user profile with tenant_id (and school_id for standalone)
        const schoolId = initData?.school_id || null;
        try {
          await backendApi.post('/profiles/upsert', {
            id: user.id,
            tenant_id: tenantId,
            school_id: schoolId,
            full_name: fullName,
            email: userEmail,
          });
        } catch (profileErr) {
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.error("Failed to update profile:", profileErr);
          // Don't throw - profile may exist, continue anyway
        }

        // Wait a moment for profile to be available
        await new Promise((resolve) => setTimeout(resolve, 500));
      } else {
        if (!profile.tenant_id) {
          throw new Error("No tenant found in profile");
        }
        tenantId = profile.tenant_id as string;
      }

      // Update tenant slug if it changed
      // This is allowed since we enabled RLS on tenants table for authenticated users
      if (tenantId && data.slug) {
        const { error: slugError } = await supabase
          .from("tenants")
          .update({ slug: data.slug })
          .eq("id", tenantId);

        if (slugError) {
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.error("Failed to update tenant slug:", slugError);
          // We don't block progress on this, as the tenant is created/valid
        }
      }

      // Update tenant with selected country code and org name
      // Safely fetch country code first
      let countryCode: string | undefined;
      if (data.countryPresetId) {
        const { data: preset } = await supabase
          .from("country_presets")
          .select("id")
          .eq("id", data.countryPresetId)
          .maybeSingle();
        countryCode = preset?.id;
      }

      // We intentionally update country_code, as country_preset_id does not exist on tenants table
      // Don't throw if this fails - it might be an RLS issue
      const { error: tenantError } = await supabase
        .from("tenants")
        .update({
          name: data.orgName,
          country_code: countryCode,
        })
        .eq("id", tenantId);

      if (tenantError) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Failed to update tenant details:", tenantError);
        // Continue even if tenant update fails
      }

      // Update organization with all the collected details
      // Get the organization ID from the tenant's default/first organization
      const { data: orgs, error: orgsError } = await supabase
        .from("organizations")
        .select("id")
        .eq("tenant_id", tenantId)
        .limit(1);

      if (orgsError) throw orgsError;

      if (orgs && orgs.length > 0) {
        const orgId = orgs[0].id;

        // Update organization with comprehensive details
        // Don't throw if this fails - it might be an RLS issue or constraint
        const { error: orgUpdateError } = await supabase
          .from("organizations")
          .update({
            name: data.orgName,
            address: data.address || null,
            city: data.city || null,
            postal_code: data.postalCode || null,
            phone: data.phone || null,
            email: data.email || null,
            website: data.website || null,
            principal_name: data.principalName || null,
            established_year: data.establishedYear || null,
            settings: {
              curriculum: data.curriculum || null,
              boarding_type: data.boardingType || null,
              gender: data.gender || null,
              capacity: data.capacity || null,
              // Preserve existing settings
              ...(orgs[0] as any).settings || {},
            },
          })
          .eq("id", orgId);

        if (orgUpdateError) {
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.error("Failed to update organization:", orgUpdateError);
          // Don't throw - this is enhancement data, continue anyway
        }
      }

      // Save additional metadata to onboarding state
      // Update or create onboarding state with tenant_id
      const { data: existingState } = await supabase
        .from("onboarding_state")
        .select("id, metadata")
        .eq("user_id", user.id)
        .eq("persona", "school_admin")
        .maybeSingle();

      if (existingState) {
        // Update existing state
        const { error: stateError } = await supabase
          .from("onboarding_state")
          .update({
            tenant_id: tenantId, // Ensure tenant_id is set
            metadata: {
              ...((existingState.metadata as Record<string, unknown>) || {}),
              timezone: data.timezone,
              locale: data.locale,
              country_preset_id: data.countryPresetId,
            },
          })
          .eq("id", existingState.id);

        if (stateError) {
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.error("Failed to update onboarding state:", stateError);
          // Don't throw -- allow flow to proceed
        }
      } else {
        // Create new onboarding state if it doesn't exist
        // Set current_step to 1 since user just completed step 0 (org basics)
        const { error: stateError } = await supabase
          .from("onboarding_state")
          .insert({
            user_id: user.id,
            tenant_id: tenantId,
            persona: "school_admin",
            current_step: 1, // User completed step 0, so move to step 1
            total_steps: 9,
            completed_steps: [0], // Mark step 0 as completed (INTEGER array)
            skipped_steps: [],
            metadata: {
              timezone: data.timezone,
              locale: data.locale,
              country_preset_id: data.countryPresetId,
            },
          });

        if (stateError) {
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.error("Failed to create onboarding state:", stateError);
          // Don't throw -- allow flow to proceed
        }
      }

      toast({
        title: "Success",
        description: "Organization basics saved successfully",
      });

      onNext();
    } catch (error: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to save org basics:", error);
      toast({
        title: "Error",
        description:
          (error instanceof Error ? error.message : String(error)) ||
          "Failed to save organization basics",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <Card className="max-w-2xl mx-auto">
        <CardContent className="flex items-center justify-center py-12">
          <CircularProgress className="h-8 w-8 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>Organization Basics</CardTitle>
        <CardDescription>
          Set up your organization's fundamental information
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="orgName">Organization Name *</Label>
            <Input
              id="orgName"
              {...register("orgName")}
              placeholder="e.g., Springfield High School"
              aria-invalid={!!errors.orgName}
              aria-describedby={errors.orgName ? "orgName-error" : undefined}
            />
            {errors.orgName && (
              <p id="orgName-error" className="text-sm text-destructive">
                {errors.orgName.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="slug">School URL (Slug) *</Label>
            <div className="flex items-center">
              <span className="text-sm text-muted-foreground mr-1">brightpath.africa/</span>
              <Input
                id="slug"
                {...register("slug")}
                placeholder="school-name"
                className="font-mono text-sm"
                aria-invalid={!!errors.slug}
              />
            </div>
            {errors.slug && (
              <p className="text-sm text-destructive">{errors.slug.message}</p>
            )}
            <p className="text-xs text-muted-foreground">
              This will be your unique address on BrightPath
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="countryPresetId">Country *</Label>
            <Select
              value={selectedCountry || ""}
              onValueChange={(value: string) => {
                setValue("countryPresetId", value, { shouldValidate: true });
              }}
              disabled={isLoading || countryPresets.length === 0}
            >
              <SelectTrigger
                id="countryPresetId"
                aria-invalid={!!errors.countryPresetId}
              >
                <SelectValue
                  placeholder={
                    isLoading ? "Loading countries..." : "Select your country"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {countryPresets.length === 0 ? (
                  <div className="px-2 py-1.5 text-sm text-muted-foreground">
                    No countries available
                  </div>
                ) : (
                  countryPresets.map((preset) => (
                    <SelectItem key={preset.id} value={preset.id}>
                      {preset.name}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
            {errors.countryPresetId && (
              <p className="text-sm text-destructive">
                {errors.countryPresetId.message}
              </p>
            )}
            <p className="text-sm text-muted-foreground">
              Sets currency, education system, and format defaults
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="currency">Currency *</Label>
            <Select
              value={watch("currency") || ""}
              onValueChange={(value) => setValue("currency", value, { shouldValidate: true })}
            >
              <SelectTrigger id="currency">
                <SelectValue placeholder="Select currency" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="KES">KES - Kenyan Shilling</SelectItem>
                <SelectItem value="USD">USD - US Dollar</SelectItem>
                <SelectItem value="UGX">UGX - Ugandan Shilling</SelectItem>
                <SelectItem value="TZS">TZS - Tanzanian Shilling</SelectItem>
                <SelectItem value="RWF">RWF - Rwandan Franc</SelectItem>
                <SelectItem value="NGN">NGN - Nigerian Naira</SelectItem>
                <SelectItem value="ZAR">ZAR - South African Rand</SelectItem>
                <SelectItem value="EGP">EGP - Egyptian Pound</SelectItem>
                <SelectItem value="GBP">GBP - British Pound</SelectItem>
                <SelectItem value="EUR">EUR - Euro</SelectItem>
              </SelectContent>
            </Select>
            {errors.currency && (
              <p className="text-sm text-destructive">{errors.currency.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="timezone">Timezone *</Label>
            <Select
              value={watch("timezone") ?? undefined}
              onValueChange={(value: string) => {
                setValue("timezone", value, { shouldValidate: true });
              }}
            >
              <SelectTrigger id="timezone">
                <SelectValue placeholder="Select timezone" />
              </SelectTrigger>
              <SelectContent>
                {TIMEZONES.map((tz) => (
                  <SelectItem key={tz.value} value={tz.value}>
                    {tz.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground">
              Auto-detected from your device
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="locale">Language / Locale *</Label>
            <Select
              value={watch("locale") ?? undefined}
              onValueChange={(value: string) => {
                setValue("locale", value, { shouldValidate: true });
              }}
            >
              <SelectTrigger id="locale">
                <SelectValue placeholder="Select language" />
              </SelectTrigger>
              <SelectContent>
                {LOCALES.map((locale) => (
                  <SelectItem key={locale.value} value={locale.value}>
                    {locale.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Contact Details Section */}
          <div className="space-y-4 pt-4 border-t">
            <h3 className="text-lg font-semibold">Contact Information</h3>

            <div className="space-y-2">
              <Label htmlFor="address">Physical Address</Label>
              <textarea
                id="address"
                {...register("address")}
                className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                placeholder="e.g., 123 Uhuru Highway, Westlands"
                rows={3}
              />
              {errors.address && (
                <p className="text-sm text-destructive">{errors.address.message}</p>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="city">City / Town</Label>
                <Input
                  id="city"
                  {...register("city")}
                  placeholder="e.g., Nairobi"
                />
                {errors.city && (
                  <p className="text-sm text-destructive">{errors.city.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="postalCode">Postal Code</Label>
                <Input
                  id="postalCode"
                  {...register("postalCode")}
                  placeholder="e.g., 00100"
                />
                {errors.postalCode && (
                  <p className="text-sm text-destructive">{errors.postalCode.message}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  {...register("phone")}
                  type="tel"
                  placeholder="+254722123456"
                />
                {errors.phone && (
                  <p className="text-sm text-destructive">{errors.phone.message}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  Include country code (e.g., +254 for Kenya)
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">School Email</Label>
                <Input
                  id="email"
                  {...register("email")}
                  type="email"
                  placeholder="info@school.edu"
                />
                {errors.email && (
                  <p className="text-sm text-destructive">{errors.email.message}</p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="website">Website</Label>
              <Input
                id="website"
                {...register("website")}
                type="url"
                placeholder="https://www.school.edu"
              />
              {errors.website && (
                <p className="text-sm text-destructive">{errors.website.message}</p>
              )}
            </div>
          </div>

          {/* School Characteristics Section */}
          <div className="space-y-4 pt-4 border-t">
            <h3 className="text-lg font-semibold">School Characteristics</h3>

            <div className="space-y-2">
              <Label htmlFor="curriculum">Curriculum</Label>
              <Select
                value={watch("curriculum") ?? ""}
                onValueChange={(value: string) => {
                  setValue("curriculum", value, { shouldValidate: true });
                }}
              >
                <SelectTrigger id="curriculum">
                  <SelectValue placeholder="Select curriculum (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="kcse">KCSE (Kenya Certificate of Secondary Education)</SelectItem>
                  <SelectItem value="kcpe">KCPE (Kenya Certificate of Primary Education)</SelectItem>
                  <SelectItem value="cbc">CBC (Competency-Based Curriculum)</SelectItem>
                  <SelectItem value="igcse">IGCSE (International General Certificate)</SelectItem>
                  <SelectItem value="ib">IB (International Baccalaureate)</SelectItem>
                  <SelectItem value="cambridge">Cambridge International</SelectItem>
                  <SelectItem value="american">American Curriculum</SelectItem>
                  <SelectItem value="british">British Curriculum</SelectItem>
                  <SelectItem value="french">French Baccalaureate</SelectItem>
                  <SelectItem value="waec">WAEC (West African Examinations Council)</SelectItem>
                  <SelectItem value="neco">NECO (National Examinations Council)</SelectItem>
                  <SelectItem value="zimsec">ZIMSEC (Zimbabwe School Examinations Council)</SelectItem>
                  <SelectItem value="other">Other / Mixed</SelectItem>
                </SelectContent>
              </Select>
              {errors.curriculum && (
                <p className="text-sm text-destructive">{errors.curriculum.message}</p>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="boardingType">Boarding Type</Label>
                <Select
                  value={watch("boardingType") ?? ""}
                  onValueChange={(value: "day" | "boarding" | "mixed") => {
                    setValue("boardingType", value, { shouldValidate: true });
                  }}
                >
                  <SelectTrigger id="boardingType">
                    <SelectValue placeholder="Select type (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="day">Day School Only</SelectItem>
                    <SelectItem value="boarding">Boarding School Only</SelectItem>
                    <SelectItem value="mixed">Day & Boarding</SelectItem>
                  </SelectContent>
                </Select>
                {errors.boardingType && (
                  <p className="text-sm text-destructive">{errors.boardingType.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="gender">Gender</Label>
                <Select
                  value={watch("gender") ?? ""}
                  onValueChange={(value: "co-ed" | "boys" | "girls") => {
                    setValue("gender", value, { shouldValidate: true });
                  }}
                >
                  <SelectTrigger id="gender">
                    <SelectValue placeholder="Select gender (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="co-ed">Co-Educational (Mixed)</SelectItem>
                    <SelectItem value="boys">Boys Only</SelectItem>
                    <SelectItem value="girls">Girls Only</SelectItem>
                  </SelectContent>
                </Select>
                {errors.gender && (
                  <p className="text-sm text-destructive">{errors.gender.message}</p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="capacity">Student Capacity</Label>
              <Input
                id="capacity"
                {...register("capacity", {
                  setValueAs: (v) => (v === "" || v === null ? undefined : Number(v)),
                })}
                type="number"
                min="0"
                max="50000"
                placeholder="e.g., 1500"
              />
              {errors.capacity && (
                <p className="text-sm text-destructive">{errors.capacity.message}</p>
              )}
              <p className="text-xs text-muted-foreground">
                Maximum number of students the school can accommodate
              </p>
            </div>
          </div>

          {/* Additional Information Section */}
          <div className="space-y-4 pt-4 border-t">
            <h3 className="text-lg font-semibold">Additional Information</h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="principalName">Principal / Head Teacher Name</Label>
                <Input
                  id="principalName"
                  {...register("principalName")}
                  placeholder="e.g., Dr. Jane Smith"
                />
                {errors.principalName && (
                  <p className="text-sm text-destructive">{errors.principalName.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="establishedYear">Year Established</Label>
                <Input
                  id="establishedYear"
                  {...register("establishedYear", {
                    setValueAs: (v) => (v === "" || v === null ? undefined : Number(v)),
                  })}
                  type="number"
                  min="1800"
                  max={new Date().getFullYear()}
                  placeholder="e.g., 1985"
                />
                {errors.establishedYear && (
                  <p className="text-sm text-destructive">{errors.establishedYear.message}</p>
                )}
              </div>
            </div>
          </div>

          <div className="flex gap-2 justify-end pt-4 border-t">
            <Button type="submit" disabled={isSaving}>
              {isSaving && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
              Continue
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
