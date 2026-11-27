import { useState, useEffect, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodFormResolver } from "@/lib/forms/zodFormResolver";
import { getUser as getCurrentUser } from "@/lib/auth/authService";
import {
  loadCountryPresets as apiLoadCountryPresets,
  getCountryPresetDetails,
  initializeOrganization,
} from "@/lib/api/org-basics";
import { useToast } from "@/hooks/useToast";
import { prodConsole } from "@/lib/production-logger";
import { orgBasicsSchema, type OrgBasicsForm, type CountryPreset } from "./orgBasicsSchema";

export function useOrgBasicsForm(onNext?: () => void) {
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
    resolver: zodFormResolver(orgBasicsSchema),
    defaultValues: {
      countryPresetId: "",
      locale: "en-US",
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
    mode: "onTouched",
    reValidateMode: "onChange",
  });

  // Handler for when form validation fails
  const onInvalid = (formErrors: typeof errors) => {
    const errorMessages = Object.entries(formErrors).reduce((acc, [key, value]) => {
      acc[key] = (value as { message?: string })?.message || 'Unknown error';
      return acc;
    }, {} as Record<string, string>);

    prodConsole.warn("[OrgBasicsStep] Form validation failed:", errorMessages);

    const firstErrorKey = Object.keys(formErrors)[0];
    const firstError = Object.values(formErrors)[0];
    let errorMessage = "Please fill in all required fields correctly.";

    if (firstError && "message" in firstError) {
      errorMessage = (firstError as { message: string }).message || errorMessage;
    }

    const fieldNames = Object.keys(formErrors).join(", ");

    toast({
      title: "Validation Error",
      description: `${errorMessage} (Fields: ${fieldNames})`,
      variant: "destructive",
    });

    // Scroll to the first field with an error
    if (firstErrorKey) {
      const errorElement =
        document.getElementById(firstErrorKey) ||
        document.querySelector(`[name="${firstErrorKey}"]`) ||
        document.getElementById(`${firstErrorKey}-error`);
      if (errorElement) {
        errorElement.scrollIntoView({ behavior: "smooth", block: "center" });
        // Focus the field if possible
        if ("focus" in errorElement && typeof (errorElement as HTMLElement).focus === "function") {
          (errorElement as HTMLElement).focus();
        }
      }
    }
  };

  const selectedCountry = watch("countryPresetId") ?? "";

  const loadData = useCallback(async () => {
    try {
      const presets = await apiLoadCountryPresets();
      setCountryPresets(presets);
    } catch (error) {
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
  }, [toast]);

  useEffect(() => {
    void loadData(); // void: loadData catches and surfaces its own errors
  }, [loadData]);

  // Auto-load timezone and locale when country is selected
  useEffect(() => {
    if (!selectedCountry) return;

    const loadCountryDetails = async () => {
      try {
        const countryPreset = await getCountryPresetDetails(selectedCountry);

        if (!countryPreset) {
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.warn("Country preset not found for ID:", selectedCountry);
          return;
        }

        if (countryPreset.timezone) {
          setValue("timezone", countryPreset.timezone, { shouldValidate: false });
        }

        if (countryPreset.currency) {
          setValue("currency", countryPreset.currency, { shouldValidate: false });
        }
      } catch (error) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Error loading country details:", error);
      }
    };

    void loadCountryDetails(); // void: loadCountryDetails catches and logs its own errors
  }, [selectedCountry, setValue]);

  // Auto-generate slug from org name
  useEffect(() => {
    const subscription = watch((value, { name }) => {
      if (name === "orgName" && value.orgName) {
        const slug = value.orgName
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "");
        setValue("slug", slug, { shouldValidate: false });
      }
    });
    return () => subscription.unsubscribe();
  }, [watch, setValue]);

  const onSubmit = async (data: OrgBasicsForm) => {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.info("onSubmit called with data:", data);
    setIsSaving(true);
    try {
      const user = await getCurrentUser();
      if (!user) {
        toast({
          title: "Authentication Required",
          description: "Please log in to save organization details.",
          variant: "destructive",
        });
        setIsSaving(false);
        return;
      }

      interface UserMetadata {
        setup_type?: string;
        full_name?: string;
        [key: string]: unknown;
      }
      const setupType = (user.user_metadata as UserMetadata)?.setup_type;
      const isGroupSignup = setupType === "group";

      const payload = {
        setupType: isGroupSignup ? 'group' : 'standalone' as 'group' | 'standalone',
        orgName: data.orgName,
        slug: data.slug,
        countryPresetId: data.countryPresetId,
        currency: data.currency,
        timezone: data.timezone,
        locale: data.locale,
        address: data.address,
        city: data.city,
        postalCode: data.postalCode,
        phone: data.phone,
        email: data.email,
        website: data.website,
        principalName: data.principalName,
        establishedYear: data.establishedYear,
        curriculum: data.curriculum,
        boardingType: data.boardingType,
        gender: data.gender,
        capacity: data.capacity,
        // Only a standalone setup creates a school leaf (schools.level); a
        // group root has none, so its schools carry their own level.
        ...(isGroupSignup ? {} : { institutionLevel: data.institutionLevel }),
      };

      await initializeOrganization({
        ...payload,
        setupType: isGroupSignup ? 'group' : 'standalone'
      });

      toast({
        title: "Success",
        description: "Organization basics saved successfully",
      });

      // Advance to the next onboarding step instead of reloading the page
      if (onNext) {
        onNext();
      } else {
        // Fallback: reload if no onNext callback (should not happen in practice)
        window.location.reload();
      }

    } catch (error) {
      prodConsole.error("Failed to save org basics:", error);
      const errorMessage = error instanceof Error ? error.message : "Failed to save organization basics";
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return {
    register,
    handleSubmit,
    setValue,
    watch,
    errors,
    onInvalid,
    onSubmit,
    countryPresets,
    selectedCountry,
    isLoading,
    isSaving,
  };
}
