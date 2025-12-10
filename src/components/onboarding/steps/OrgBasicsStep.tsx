import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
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
import { Loader2 } from "lucide-react";
import type { OnboardingStepProps } from "@/types/onboarding";
import { TIMEZONES } from "@/lib/constants/timezones";
import { LOCALES } from "@/lib/constants/locales";

const orgBasicsSchema = z.object({
  orgName: z
    .string()
    .min(2, "Organization name must be at least 2 characters")
    .max(100),
  countryPresetId: z.string().min(1, "Please select a country"),
  timezone: z.string().min(1, "Please select a timezone"),
  locale: z.string().min(1, "Please select a language"),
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
  });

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
          .select("timezone, date_format, currency, academic_structure")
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

        // Try to determine locale from academic_structure or default
        // academic_structure may contain language info
        if (countryPreset.academic_structure) {
          const structure =
            typeof countryPreset.academic_structure === "string"
              ? JSON.parse(countryPreset.academic_structure)
              : countryPreset.academic_structure;

          // Check if academic_structure has language info
          if (structure?.language) {
            const languages = String(structure.language)
              .split(",")
              .map((l: string) => l.trim());
            const locale = languages[0]?.includes("-")
              ? languages[0]
              : languages[0] === "ar"
              ? "ar-SA"
              : languages[0] === "fr"
              ? "fr-FR"
              : languages[0] === "sw"
              ? "sw-KE"
              : "en-US";
            setValue("locale", locale, { shouldValidate: true });
          }
        }
      } catch (error) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Error loading country details:", error);
      }
    };

    loadCountryDetails();
  }, [selectedCountry, setValue]);

  const onSubmit = async (data: OrgBasicsForm) => {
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
            .select("id, country_code, currency, timezone, date_format")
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

        // Currency is a simple string column
        const currencyCode = countryPreset.currency || "KES";

        // Extract country code
        const countryCode = countryPreset.country_code || "KE";

        // Use different RPC for group vs standalone signup
        let initData: { tenant_id?: string; school_id?: string }[] | null;
        let initError: {
          code?: string;
          message?: string;
          details?: string;
          hint?: string;
        } | null;

        if (isGroupSignup) {
          // Group signup: Create tenant WITHOUT school
          // Owner can add schools later from owner dashboard
          const result = await supabase.rpc(
            "initialize_tenant_for_group_signup",
            {
              p_org_name: data.orgName,
              p_country_code: countryCode,
              p_currency: currencyCode,
              p_full_name: fullName,
              p_email: userEmail,
            }
          );
          initData = result.data;
          initError = result.error;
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

        tenantId = initData[0]?.tenant_id;
        if (!tenantId) {
          throw new Error("Failed to get tenant ID after creation");
        }

        // CRITICAL: Assign user role after tenant creation
        // This is required for the dashboard to know where to redirect the user
        const roleToAssign = isGroupSignup ? "owner" : "school_admin";
        const { error: roleError } = await supabase.from("user_roles").upsert(
          {
            user_id: user.id,
            role: roleToAssign,
            tenant_id: tenantId,
          },
          { onConflict: "user_id,role" }
        );

        if (roleError) {
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.error("Failed to assign user role:", roleError);
          // Don't throw - role may have been created by trigger, continue anyway
        }

        // CRITICAL: Update user profile with tenant_id (and school_id for standalone)
        const schoolId = !isGroupSignup ? initData[0]?.school_id : null;
        const { error: profileError } = await supabase.from("profiles").upsert(
          {
            id: user.id,
            tenant_id: tenantId,
            school_id: schoolId,
            full_name: fullName,
            email: userEmail,
          },
          { onConflict: "id" }
        );

        if (profileError) {
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.error("Failed to update profile:", profileError);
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

      // Update tenant with selected country code and org name
      // Note: We intentionally update country_code, as country_preset_id does not exist on tenants table
      const { error: tenantError } = await supabase
        .from("tenants")
        .update({
          name: data.orgName,
          country_code: data.countryPresetId
            ? (
                await supabase
                  .from("country_presets")
                  .select("country_code")
                  .eq("id", data.countryPresetId)
                  .single()
              ).data?.country_code
            : undefined,
        })
        .eq("id", tenantId);

      if (tenantError) throw tenantError;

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

        if (stateError) throw stateError;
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
            completed_steps: ["step_0"], // Mark step 0 as completed
            skipped_steps: [],
            metadata: {
              timezone: data.timezone,
              locale: data.locale,
              country_preset_id: data.countryPresetId,
            },
          });

        if (stateError) throw stateError;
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
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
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
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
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

          <div className="flex gap-2 justify-end pt-4">
            <Button type="submit" disabled={isSaving}>
              {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Continue
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
