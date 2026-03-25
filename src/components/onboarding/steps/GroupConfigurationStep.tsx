import { useState, useEffect } from "react";
import Box from "@mui/material/Box";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import BusinessIcon from "@mui/icons-material/Business";
import CircularProgress from "@mui/material/CircularProgress";
import InfoIcon from "@mui/icons-material/Info";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  getCurrentOnboardingUser,
  getUserTenantId,
  getTenantCurrency,
  updateUserSetupType,
  getOnboardingStateMetadata,
  updateOnboardingStateMetadata,
} from "@/lib/api/onboarding";
import { useToast } from "@/hooks/useToast";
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
        const user = await getCurrentOnboardingUser();
        if (!user) return;

        const tenantId = await getUserTenantId(user.id);
        if (!tenantId) return;

        const currency = await getTenantCurrency(tenantId);
        if (currency) {
          setDefaultCurrency(currency);
          setValue("currency", currency);
        }
      } catch (error) {
        // Silent fail - currency is optional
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
      const user = await getCurrentOnboardingUser();
      if (!user) {
        toast({
          title: "Authentication Required",
          description: "Please log in to save configuration.",
          variant: "destructive",
        });
        setIsSaving(false);
        return;
      }

      // Update user setup_type
      try {
        await updateUserSetupType("group");
      } catch (err) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.warn("Failed to update user setup_type:", err);
      }

      // Get existing metadata first
      const existingMetadata = (await getOnboardingStateMetadata(user.id, "school_admin")) || {};

      // Save group configuration to onboarding state metadata
      await updateOnboardingStateMetadata(user.id, "school_admin", {
        ...existingMetadata,
        group_configuration: {
          numberOfSchools: data.numberOfSchools,
          currency: data.currency,
          schools: data.schools,
          configured_at: new Date().toISOString(),
        },
      });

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
      <Card sx={{ maxWidth: '2xl', mx: 'auto' }}>
        <CardHeader>
          <Box sx={{ mx: 'auto', width: 48, height: 48, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 1, bgcolor: 'action.selected' }}>
            <BusinessIcon sx={{ height: 24, width: 24, color: 'primary.main' }} />
          </Box>
          <CardTitle>Configure Your School Group</CardTitle>
          <CardDescription>
            Let's set up your group of schools and payment preferences
          </CardDescription>
        </CardHeader>
        <CardContent style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                  {errors.numberOfSchools.message}
                </Box>
              )}
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                Default: {defaultCurrency} (from your signup). You can change
                this if needed.
              </Box>
              {errors.currency && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                  {errors.currency.message}
                </Box>
              )}
            </Box>
          </Box>

          <Card sx={{ bgcolor: 'action.hover' }}>
            <CardContent sx={{ pt: 3 }}>
              <Box sx={{ display: 'flex', gap: 1.5 }}>
                <InfoIcon sx={{ height: 20, width: 20, color: 'text.secondary', flexShrink: 0, mt: 0.25 }} />
                <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  <p>
                    You'll provide details for each school in the next step,
                    including school name, level, country, and principal
                    information.
                  </p>
                </Box>
              </Box>
            </CardContent>
          </Card>

          <Box sx={{ display: 'flex', gap: 1.5, pt: 2 }}>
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
              sx={{ flex: 1 }}
            >
              Continue to School Details
              <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
            </Button>
          </Box>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card sx={{ maxWidth: '4xl', mx: 'auto' }}>
      <CardHeader>
        <Box sx={{ bgcolor: 'action.selected', mx: 'auto', width: 48, height: 48, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 1 }}>
          <BusinessIcon sx={{ height: 24, width: 24, color: 'primary.main' }} />
        </Box>
        <CardTitle>
          School Details ({fields.length} of {numberOfSchools})
        </CardTitle>
        <CardDescription>
          Provide details for each school in your group
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit, onInvalid)} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {fields.map((field, index) => (
              <Card key={field.id} sx={{ border: '2px solid', borderColor: 'divider' }}>
                <CardHeader sx={{ pb: 2 }}>
                  <CardTitle sx={{ fontSize: '1rem' }}>
                    School {index + 1}
                  </CardTitle>
                </CardHeader>
                <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' }, gap: 2 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, gridColumn: { md: 'span 2' } }}>
                      <Label htmlFor={`schools.${index}.name`}>
                        School name *
                      </Label>
                      <Input
                        id={`schools.${index}.name`}
                        {...register(`schools.${index}.name`)}
                        placeholder="e.g., Greenwood Secondary School"
                      />
                      {errors.schools?.[index]?.name && (
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                          {errors.schools[index]?.name?.message}
                        </Box>
                      )}
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                          {errors.schools[index]?.level?.message}
                        </Box>
                      )}
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                          {errors.schools[index]?.country?.message}
                        </Box>
                      )}
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, gridColumn: { md: 'span 2' } }}>
                      <Label htmlFor={`schools.${index}.principalName`}>
                        Principal name *
                      </Label>
                      <Input
                        id={`schools.${index}.principalName`}
                        {...register(`schools.${index}.principalName`)}
                        placeholder="e.g., John Kamau"
                      />
                      {errors.schools?.[index]?.principalName && (
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                          {errors.schools[index]?.principalName?.message}
                        </Box>
                      )}
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                          {errors.schools[index]?.principalEmail?.message}
                        </Box>
                      )}
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Label htmlFor={`schools.${index}.principalPhone`}>
                        Principal phone *
                      </Label>
                      <Input
                        id={`schools.${index}.principalPhone`}
                        {...register(`schools.${index}.principalPhone`)}
                        placeholder="+254712345678"
                      />
                      {errors.schools?.[index]?.principalPhone && (
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                          {errors.schools[index]?.principalPhone?.message}
                        </Box>
                      )}
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            ))}
          </Box>

          <Card sx={{ bgcolor: 'action.hover' }}>
            <CardContent sx={{ pt: 3 }}>
              <Box sx={{ display: 'flex', gap: 1.5 }}>
                <InfoIcon sx={{ height: 20, width: 20, color: 'text.secondary', flexShrink: 0, mt: 0.25 }} />
                <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  <p>
                    Each principal will receive an invitation to set up their
                    school once you complete the onboarding process.
                  </p>
                </Box>
              </Box>
            </CardContent>
          </Card>

          <Box sx={{ display: 'flex', gap: 1.5, pt: 2 }}>
            <Button
              type="button"
              variant="outline"
              onClick={() => setStep("count")}
            >
              Back
            </Button>
            <Button type="submit" disabled={isSaving} sx={{ flex: 1 }}>
              {isSaving && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
              Continue to Plan Selection
            </Button>
          </Box>
        </form>
      </CardContent>
    </Card>
  );
}
