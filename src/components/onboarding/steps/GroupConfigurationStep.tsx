import { useState, useEffect } from "react";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import BusinessIcon from "@mui/icons-material/Business";
import CircularProgress from "@mui/material/CircularProgress";
import InfoIcon from "@mui/icons-material/Info";
import { useForm, useFieldArray } from "react-hook-form";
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
import type { OnboardingStepProps } from "@/types/onboarding";

import { INSTITUTION_LEVELS } from "@/lib/constants/institution-levels";
import {
  ALL_AFRICAN_COUNTRIES,
  AFRICAN_CURRENCIES,
} from "@/lib/constants/countries";

// Local adapter for existing component structure if needed, or use directly
const COUNTRIES = ALL_AFRICAN_COUNTRIES;

const schoolSchema = z.object({
  name: z.string().min(2, "School name must be at least 2 characters"),
  level: z.string().min(1, "Please select institution level"),
  country: z.string().min(1, "Please select country"),
  principalName: z.string().min(2, "Principal name is required"),
  principalEmail: z.string().email("Invalid email address"),
  principalPhone: z.string().min(5, "Phone number is required"),
});

const groupConfigSchema = z.object({
  numberOfSchools: z.coerce
    .number()
    .min(1, "Must have at least 1 school")
    .max(50, "Maximum 50 schools"),
  currency: z.string().min(3, "Please select currency"),
  schools: z.array(schoolSchema),
});

type GroupConfigForm = z.infer<typeof groupConfigSchema>;

export function GroupConfigurationStep({
  onNext,
  onSkip,
}: OnboardingStepProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [step, setStep] = useState<"count" | "details">("count");
  const [defaultCurrency, setDefaultCurrency] = useState<string>("KES");
  const { toast } = useToast();

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isValid },
  } = useForm<GroupConfigForm>({
    resolver: zodResolver(groupConfigSchema),
    defaultValues: {
      numberOfSchools: 1,
      currency: "KES",
      schools: [],
    },
    mode: "onChange", // Validate on change to update isValid
  });

  const { fields, replace } = useFieldArray({
    control,
    name: "schools",
  });

  const numberOfSchools = watch("numberOfSchools");
  const currency = watch("currency");

  // Load user's signup currency
  useEffect(() => {
    const loadUserCurrency = async () => {
      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();
        if (authError || !user) {
          return;
        }

        // Get profile first with proper error handling
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("tenant_id")
          .eq("id", user.id)
          .maybeSingle();

        if (profileError || !profile?.tenant_id) {
          return;
        }

        // Get tenant currency
        const { data: tenant, error: tenantError } = await supabase
          .from("tenants")
          .select("currency")
          .eq("id", profile.tenant_id)
          .maybeSingle();

        if (!tenantError && tenant?.currency) {
          setDefaultCurrency(tenant.currency);
          setValue("currency", tenant.currency);
        }
      } catch (error) {
        // Silent fail - currency is optional
        // Use production-safe logger
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Failed to load user currency:", error);
      }
    };
    loadUserCurrency();

    // setValue is stable from react-hook-form and doesn't need to be in deps
  }, [setValue]);

  const handleContinueToDetails = () => {
    const count = numberOfSchools;
    if (count < 1 || count > 50) {
      toast({
        title: "Invalid number",
        description: "Please enter between 1 and 50 schools",
        variant: "destructive",
      });
      return;
    }

    // Initialize school entries
    const newSchools = Array.from({ length: count }, () => ({
      name: "",
      level: "secondary",
      country: COUNTRIES[0].code,
      principalName: "",
      principalEmail: "",
      principalPhone: "",
    }));
    replace(newSchools);
    setStep("details");
  };

  const onSubmit = async (data: GroupConfigForm) => {
    setIsSaving(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        toast({
          title: "Authentication Required",
          description: "Please log in to save configuration.",
          variant: "destructive",
        });
        setIsSaving(false);
        return;
      }

      // Ensure user metadata has setup_type='group'
      const { error: userUpdateError } = await supabase.auth.updateUser({
        data: { setup_type: "group" },
      });

      if (userUpdateError) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.warn("Failed to update user setup_type:", userUpdateError);
        // Continue anyway, as onboarding_state is the primary source for this step
      }

      // Get existing metadata first
      const { data: existingState } = await supabase
        .from("onboarding_state")
        .select("metadata")
        .eq("user_id", user.id)
        .eq("persona", "school_admin")
        .single();

      const existingMetadata =
        (existingState?.metadata as Record<string, unknown>) || {};

      // Save group configuration to onboarding state metadata
      const { error: stateError } = await supabase
        .from("onboarding_state")
        .update({
          metadata: {
            ...existingMetadata,
            group_configuration: {
              numberOfSchools: data.numberOfSchools,
              currency: data.currency,
              schools: data.schools,
              configured_at: new Date().toISOString(),
            },
          },
        })
        .eq("user_id", user.id)
        .eq("persona", "school_admin");

      if (stateError) throw stateError;

      toast({
        title: "Configuration Saved",
        description: `Your group of ${data.numberOfSchools} school${
          data.numberOfSchools > 1 ? "s" : ""
        } has been configured`,
      });

      onNext();
    } catch (error: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to save group configuration:", error);
      toast({
        title: "Error",
        description:
          error instanceof Error
            ? error.message
            : "Failed to save configuration",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Handler for when form validation fails
  const onInvalid = (formErrors: typeof errors) => {
    // Find the first error to display
    const firstError = Object.values(formErrors)[0];
    let errorMessage = "Please fill in all required fields correctly.";
    
    if (firstError) {
      if (Array.isArray(firstError)) {
        // Handle array field errors (schools array)
        const schoolError = firstError.find((e) => e);
        if (schoolError) {
          const fieldError = Object.values(schoolError as Record<string, { message?: string }>)[0];
          if (fieldError && typeof fieldError === "object" && "message" in fieldError) {
            errorMessage = fieldError.message || errorMessage;
          }
        }
      } else if ("message" in firstError) {
        errorMessage = (firstError as { message: string }).message || errorMessage;
      }
    }

    toast({
      title: "Validation Error",
      description: errorMessage,
      variant: "destructive",
    });
  };

  if (step === "count") {
    return (
      <Card className="max-w-2xl mx-auto">
        <CardHeader>
          <div className="mx-auto w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-2">
            <BusinessIcon className="h-6 w-6 text-primary" />
          </div>
          <CardTitle>Configure Your School Group</CardTitle>
          <CardDescription>
            Let's set up your group of schools and payment preferences
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="numberOfSchools">
                Number of schools in your group *
              </Label>
              <Input
                id="numberOfSchools"
                type="number"
                min="1"
                max="50"
                {...register("numberOfSchools")}
                placeholder="e.g., 5"
              />
              {errors.numberOfSchools && (
                <p className="text-sm text-destructive">
                  {errors.numberOfSchools.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Payment currency *</Label>
              <Select
                value={currency}
                onValueChange={(value) => setValue("currency", value)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AFRICAN_CURRENCIES.map((currencyItem) => (
                    <SelectItem
                      key={currencyItem.code}
                      value={currencyItem.code}
                    >
                      {currencyItem.code} - {currencyItem.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Default: {defaultCurrency} (from your signup). You can change
                this if needed.
              </p>
              {errors.currency && (
                <p className="text-sm text-destructive">
                  {errors.currency.message}
                </p>
              )}
            </div>
          </div>

          <Card className="bg-muted/50">
            <CardContent className="pt-6">
              <div className="flex gap-3">
                <InfoIcon className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-0.5" />
                <div className="text-sm text-muted-foreground">
                  <p>
                    You'll provide details for each school in the next step,
                    including school name, level, country, and principal
                    information.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-3 pt-4">
            {onSkip && (
              <Button
                type="button"
                variant="outline"
                onClick={() => onSkip("Will configure schools later")}
              >
                Skip for Now
              </Button>
            )}
            <Button
              type="button"
              onClick={handleContinueToDetails}
              className="flex-1"
            >
              Continue to School Details
              <ArrowForwardIcon className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="max-w-4xl mx-auto">
      <CardHeader>
        <div className="mx-auto w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-2">
          <BusinessIcon className="h-6 w-6 text-primary" />
        </div>
        <CardTitle>
          School Details ({fields.length} of {numberOfSchools})
        </CardTitle>
        <CardDescription>
          Provide details for each school in your group
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-6">
          <div className="space-y-6">
            {fields.map((field, index) => (
              <Card key={field.id} className="border-2">
                <CardHeader className="pb-4">
                  <CardTitle className="text-base">
                    School {index + 1}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2 md:col-span-2">
                      <Label htmlFor={`schools.${index}.name`}>
                        School name *
                      </Label>
                      <Input
                        id={`schools.${index}.name`}
                        {...register(`schools.${index}.name`)}
                        placeholder="e.g., Greenwood Secondary School"
                      />
                      {errors.schools?.[index]?.name && (
                        <p className="text-sm text-destructive">
                          {errors.schools[index]?.name?.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label>
                        Institution level *
                      </Label>
                      <Select
                        value={watch(`schools.${index}.level`)}
                        onValueChange={(value) =>
                          setValue(`schools.${index}.level`, value)
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {INSTITUTION_LEVELS.map((level) => (
                            <SelectItem key={level.value} value={level.value}>
                              {level.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {errors.schools?.[index]?.level && (
                        <p className="text-sm text-destructive">
                          {errors.schools[index]?.level?.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label>
                        Country *
                      </Label>
                      <Select
                        value={watch(`schools.${index}.country`)}
                        onValueChange={(value) =>
                          setValue(`schools.${index}.country`, value)
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {COUNTRIES.map((country) => (
                            <SelectItem key={country.code} value={country.code}>
                              {country.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {errors.schools?.[index]?.country && (
                        <p className="text-sm text-destructive">
                          {errors.schools[index]?.country?.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2 md:col-span-2">
                      <Label htmlFor={`schools.${index}.principalName`}>
                        Principal name *
                      </Label>
                      <Input
                        id={`schools.${index}.principalName`}
                        {...register(`schools.${index}.principalName`)}
                        placeholder="e.g., John Kamau"
                      />
                      {errors.schools?.[index]?.principalName && (
                        <p className="text-sm text-destructive">
                          {errors.schools[index]?.principalName?.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor={`schools.${index}.principalEmail`}>
                        Principal email *
                      </Label>
                      <Input
                        id={`schools.${index}.principalEmail`}
                        type="email"
                        {...register(`schools.${index}.principalEmail`)}
                        placeholder="principal@school.com"
                      />
                      {errors.schools?.[index]?.principalEmail && (
                        <p className="text-sm text-destructive">
                          {errors.schools[index]?.principalEmail?.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor={`schools.${index}.principalPhone`}>
                        Principal phone *
                      </Label>
                      <Input
                        id={`schools.${index}.principalPhone`}
                        {...register(`schools.${index}.principalPhone`)}
                        placeholder="+254712345678"
                      />
                      {errors.schools?.[index]?.principalPhone && (
                        <p className="text-sm text-destructive">
                          {errors.schools[index]?.principalPhone?.message}
                        </p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="bg-muted/50">
            <CardContent className="pt-6">
              <div className="flex gap-3">
                <InfoIcon className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-0.5" />
                <div className="text-sm text-muted-foreground">
                  <p>
                    Each principal will receive an invitation to set up their
                    school once you complete the onboarding process.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setStep("count")}
            >
              Back
            </Button>
            <Button type="submit" disabled={isSaving} className="flex-1">
              {isSaving && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
              Continue to Plan Selection
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
