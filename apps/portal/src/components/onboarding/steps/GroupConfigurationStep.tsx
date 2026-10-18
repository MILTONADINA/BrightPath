import { useState, useEffect } from "react";
import Box from "@mui/material/Box";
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
import type { OnboardingStepProps } from "@/types/onboarding";
import { ALL_AFRICAN_COUNTRIES } from "@/lib/constants/countries";
import { GroupCountStep } from "./GroupCountStep";
import { SchoolDetailCard } from "./SchoolDetailCard";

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
  const [defaultCurrency, setDefaultCurrency] = useState<string>("");
  const { toast } = useToast();

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<GroupConfigForm>({
    resolver: zodResolver(groupConfigSchema),
    defaultValues: {
      numberOfSchools: 1,
      currency: "",
      schools: [],
    },
    mode: "onChange",
  });

  const { fields, replace } = useFieldArray({
    control,
    name: "schools",
  });

  const numberOfSchools = watch("numberOfSchools");
  const currency = watch("currency");

  useEffect(() => {
    const loadUserCurrency = async () => {
      try {
        const user = await getCurrentOnboardingUser();
        if (!user) return;
        const tenantId = await getUserTenantId(user.id);
        if (!tenantId) return;
        const curr = await getTenantCurrency(tenantId);
        if (curr) {
          setDefaultCurrency(curr);
          setValue("currency", curr);
        }
      } catch (error) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Failed to load user currency:", error);
      }
    };
    void loadUserCurrency(); // void: loadUserCurrency catches and logs its own errors
  }, [setValue]);

  const handleContinueToDetails = () => {
    const count = numberOfSchools;
    if (count < 1 || count > 50) {
      toast({ title: "Invalid number", description: "Please enter between 1 and 50 schools", variant: "destructive" });
      return;
    }
    if (!currency) {
      toast({
        title: "Currency required",
        description: "Select the currency this school group will use.",
        variant: "destructive",
      });
      return;
    }
    const newSchools = Array.from({ length: count }, () => ({
      name: "", level: "secondary", country: COUNTRIES[0].code,
      principalName: "", principalEmail: "", principalPhone: "",
    }));
    replace(newSchools);
    setStep("details");
  };

  const onSubmit = async (data: GroupConfigForm) => {
    setIsSaving(true);
    try {
      const user = await getCurrentOnboardingUser();
      if (!user) {
        toast({ title: "Authentication Required", description: "Please log in to save configuration.", variant: "destructive" });
        setIsSaving(false);
        return;
      }
      try { await updateUserSetupType("group"); } catch (err) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.warn("Failed to update user setup_type:", err);
      }
      const existingMetadata = (await getOnboardingStateMetadata(user.id, "school_admin")) || {};
      await updateOnboardingStateMetadata(user.id, "school_admin", {
        ...existingMetadata,
        group_configuration: {
          numberOfSchools: data.numberOfSchools, currency: data.currency,
          schools: data.schools, configured_at: new Date().toISOString(),
        },
      });
      toast({ title: "Configuration Saved", description: `Your group of ${data.numberOfSchools} school${data.numberOfSchools > 1 ? "s" : ""} has been configured` });
      onNext();
    } catch (error: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to save group configuration:", error);
      toast({ title: "Error", description: error instanceof Error ? error.message : "Failed to save configuration", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const onInvalid = (formErrors: typeof errors) => {
    const firstError = Object.values(formErrors)[0];
    let errorMessage = "Please fill in all required fields correctly.";
    if (firstError) {
      if (Array.isArray(firstError)) {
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
    toast({ title: "Validation Error", description: errorMessage, variant: "destructive" });
  };

  if (step === "count") {
    return (
      <GroupCountStep
        numberOfSchoolsRegister={register("numberOfSchools")}
        currency={currency}
        defaultCurrency={defaultCurrency}
        errors={errors}
        onCurrencyChange={(value) => setValue("currency", value)}
        onContinue={handleContinueToDetails}
        onSkip={onSkip}
      />
    );
  }

  return (
    <Card sx={{ maxWidth: '4xl', mx: 'auto' }}>
      <CardHeader>
        <Box sx={{ bgcolor: 'action.selected', mx: 'auto', width: 48, height: 48, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 1 }}>
          <BusinessIcon sx={{ height: 24, width: 24, color: 'primary.main' }} />
        </Box>
        <CardTitle>School Details ({fields.length} of {numberOfSchools})</CardTitle>
        <CardDescription>Provide details for each school in your group</CardDescription>
      </CardHeader>
      <CardContent>
        <Box component="form" onSubmit={(e) => { void handleSubmit(onSubmit, onInvalid)(e); }} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {fields.map((field, index) => (
              <SchoolDetailCard
                key={field.id}
                index={index}
                fieldId={field.id}
                register={register}
                watch={watch}
                setValue={setValue}
                errors={errors}
              />
            ))}
          </Box>

          <Card sx={{ bgcolor: 'action.hover' }}>
            <CardContent sx={{ pt: 3 }}>
              <Box sx={{ display: 'flex', gap: 1.5 }}>
                <InfoIcon sx={{ height: 20, width: 20, color: 'text.secondary', flexShrink: 0, mt: 0.25 }} />
                <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  <p>Each principal will receive an invitation to set up their school once you complete the onboarding process.</p>
                </Box>
              </Box>
            </CardContent>
          </Card>

          <Box sx={{ display: 'flex', gap: 1.5, pt: 2 }}>
            <Button type="button" variant="outline" onClick={() => setStep("count")}>Back</Button>
            <Button type="submit" disabled={isSaving} sx={{ flex: 1 }}>
              {isSaving && <CircularProgress size={16} sx={{ mr: 1 }} />}
              Continue to Plan Selection
            </Button>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
