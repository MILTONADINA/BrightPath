import { useState, useMemo } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import PaletteIcon from "@mui/icons-material/Palette";
import WarningIcon from "@mui/icons-material/Warning";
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
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { OnboardingStepProps } from "@/types/onboarding";
import { validateContrast } from "@/lib/accessibility/contrast-validator";

const brandingSchema = z.object({
  primaryColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Must be a valid hex color"),
  secondaryColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Must be a valid hex color"),
  accentColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Must be a valid hex color"),
});

type BrandingForm = z.infer<typeof brandingSchema>;

export function BrandingStep({ onNext, onSkip }: OnboardingStepProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [activeFilled, setActiveFilled] = useState<"primary" | "secondary">(
    "primary"
  );
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<BrandingForm>({
    resolver: zodResolver(brandingSchema),
    defaultValues: {
      // WCAG AA compliant defaults (verified 4.5:1+ contrast on white)
      primaryColor: "#0066cc",   // 5.57:1 ✅
      secondaryColor: "#4f46e5", // 6.29:1 ✅ (darker indigo)
      accentColor: "#db2777",    // 4.60:1 ✅ (darker pink)
    },
    mode: "onChange",
  });

  // Handler for validation errors
  const onInvalid = (formErrors: typeof errors) => {
    const firstError = Object.values(formErrors)[0];
    let errorMessage = "Please fill in all required fields correctly.";
    if (firstError && "message" in firstError) {
      errorMessage = (firstError as { message: string }).message || errorMessage;
    }
    toast({ title: "Validation Error", description: errorMessage, variant: "destructive" });
  };

  const colors = watch();

  // Validate contrast for primary and secondary colors against white background
  const primaryContrast = useMemo(() => {
    if (
      !colors.primaryColor ||
      !/^#[0-9A-Fa-f]{6}$/.test(colors.primaryColor)
    ) {
      return null;
    }
    return validateContrast(colors.primaryColor, "#ffffff", "normal");
  }, [colors.primaryColor]);

  const secondaryContrast = useMemo(() => {
    if (
      !colors.secondaryColor ||
      !/^#[0-9A-Fa-f]{6}$/.test(colors.secondaryColor)
    ) {
      return null;
    }
    return validateContrast(colors.secondaryColor, "#ffffff", "normal");
  }, [colors.secondaryColor]);

  const accentContrast = useMemo(() => {
    if (!colors.accentColor || !/^#[0-9A-Fa-f]{6}$/.test(colors.accentColor)) {
      return null;
    }
    return validateContrast(colors.accentColor, "#ffffff", "normal");
  }, [colors.accentColor]);

  // Check if any contrast issues exist
  const hasContrastIssues =
    primaryContrast?.isCritical ||
    secondaryContrast?.isCritical ||
    accentContrast?.isCritical;

  const onSubmit = async (data: BrandingForm) => {
    setIsSaving(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      // Fetch existing metadata first
      const { data: existingState } = await supabase
        .from("onboarding_state")
        .select("metadata")
        .eq("user_id", user.id)
        .eq("persona", "school_admin")
        .single();

      const existingMetadata =
        (existingState?.metadata as Record<string, unknown>) || {};

      // Save branding metadata to onboarding state
      const { error } = await supabase
        .from("onboarding_state")
        .update({
          metadata: {
            ...existingMetadata,
            branding: {
              primaryColor: data.primaryColor,
              secondaryColor: data.secondaryColor,
              accentColor: data.accentColor,
            },
          },
        })
        .eq("user_id", user.id)
        .eq("persona", "school_admin");

      if (error) throw error;

      toast({
        title: "Success",
        description: "Branding settings saved successfully",
      });

      onNext();
    } catch (error: unknown) {
      toast({
        title: "Error",
        description:
          (error instanceof Error ? error.message : String(error)) ||
          "Failed to save branding settings",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card className="max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>Customize Your Branding</CardTitle>
        <CardDescription>
          Set your school's brand colors to personalize the platform
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-6">
          <div className="grid gap-6 md:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="primaryColor">Primary Color</Label>
              <div className="flex gap-2">
                <Input
                  id="primaryColor"
                  type="color"
                  value={
                    activeFilled === "primary"
                      ? colors.primaryColor
                      : colors.secondaryColor
                  }
                  onChange={(e) => {
                    const field =
                      activeFilled === "primary"
                        ? "primaryColor"
                        : "secondaryColor";
                    setValue(field, e.target.value, {
                      shouldDirty: true,
                      shouldValidate: true,
                    });
                  }}
                  className="h-10 w-16 cursor-pointer"
                />
                <Input
                  id="primaryColorText"
                  type="text"
                  value={
                    activeFilled === "primary"
                      ? colors.primaryColor
                      : colors.secondaryColor
                  }
                  onChange={(e) => {
                    const field =
                      activeFilled === "primary"
                        ? "primaryColor"
                        : "secondaryColor";
                    setValue(field, e.target.value, {
                      shouldDirty: true,
                      shouldValidate: true,
                    });
                  }}
                  placeholder="#0066cc"
                  className="flex-1 font-mono text-sm"
                  aria-label="Primary color hex value"
                />
              </div>
              {activeFilled === "primary" && errors.primaryColor && (
                <p className="text-sm text-destructive">
                  {errors.primaryColor.message}
                </p>
              )}
              {activeFilled === "secondary" && errors.secondaryColor && (
                <p className="text-sm text-destructive">
                  {errors.secondaryColor.message}
                </p>
              )}
              {primaryContrast && (
                <div className="mt-1">
                  {primaryContrast.passes ? (
                    <p className="text-xs text-green-600 dark:text-green-400 flex items-center gap-1">
                      <CheckCircleIcon className="h-3 w-3" />
                      {primaryContrast.message}
                    </p>
                  ) : (
                    <div className="flex items-start gap-2 p-2 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-md">
                      <WarningIcon className="h-3 w-3 text-amber-600 dark:text-amber-500 mt-0.5 flex-shrink-0" />
                      <div className="text-xs text-amber-800 dark:text-amber-200">
                        {primaryContrast.message}
                        {primaryContrast.suggestion && (
                          <span className="block mt-1 text-amber-700 dark:text-amber-300">
                            💡 Tip: {primaryContrast.suggestion}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="secondaryColor">Secondary Color</Label>
              <div className="flex gap-2">
                <Input
                  id="secondaryColor"
                  type="color"
                  value={
                    activeFilled === "primary"
                      ? colors.secondaryColor
                      : colors.primaryColor
                  }
                  onChange={(e) => {
                    const field =
                      activeFilled === "primary"
                        ? "secondaryColor"
                        : "primaryColor";
                    setValue(field, e.target.value, {
                      shouldDirty: true,
                      shouldValidate: true,
                    });
                  }}
                  className="h-10 w-16 cursor-pointer"
                />
                <Input
                  id="secondaryColorText"
                  type="text"
                  value={
                    activeFilled === "primary"
                      ? colors.secondaryColor
                      : colors.primaryColor
                  }
                  onChange={(e) => {
                    const field =
                      activeFilled === "primary"
                        ? "secondaryColor"
                        : "primaryColor";
                    setValue(field, e.target.value, {
                      shouldDirty: true,
                      shouldValidate: true,
                    });
                  }}
                  placeholder="#6366f1"
                  className="flex-1 font-mono text-sm"
                  aria-label="Secondary color hex value"
                />
              </div>
              {activeFilled === "primary" && errors.secondaryColor && (
                <p className="text-sm text-destructive">
                  {errors.secondaryColor.message}
                </p>
              )}
              {activeFilled === "secondary" && errors.primaryColor && (
                <p className="text-sm text-destructive">
                  {errors.primaryColor.message}
                </p>
              )}
              {secondaryContrast && (
                <div className="mt-1">
                  {secondaryContrast.passes ? (
                    <p className="text-xs text-green-600 dark:text-green-400 flex items-center gap-1">
                      <CheckCircleIcon className="h-3 w-3" />
                      {secondaryContrast.message}
                    </p>
                  ) : (
                    <div className="flex items-start gap-2 p-2 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-md">
                      <WarningIcon className="h-3 w-3 text-amber-600 dark:text-amber-500 mt-0.5 flex-shrink-0" />
                      <div className="text-xs text-amber-800 dark:text-amber-200">
                        {secondaryContrast.message}
                        {secondaryContrast.suggestion && (
                          <span className="block mt-1 text-amber-700 dark:text-amber-300">
                            💡 Tip: {secondaryContrast.suggestion}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="accentColor">Accent Color</Label>
              <div className="flex gap-2">
                <Input
                  id="accentColor"
                  type="color"
                  value={colors.accentColor}
                  onChange={(e) =>
                    setValue("accentColor", e.target.value, {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }
                  className="h-10 w-16 cursor-pointer"
                />
                <Input
                  id="accentColorText"
                  type="text"
                  {...register("accentColor")}
                  placeholder="#ec4899"
                  className="flex-1 font-mono text-sm"
                  aria-label="Accent color hex value"
                />
              </div>
              {errors.accentColor && (
                <p className="text-sm text-destructive">
                  {errors.accentColor.message}
                </p>
              )}
              {accentContrast && (
                <div className="mt-1">
                  {accentContrast.passes ? (
                    <p className="text-xs text-green-600 dark:text-green-400 flex items-center gap-1">
                      <CheckCircleIcon className="h-3 w-3" />
                      {accentContrast.message}
                    </p>
                  ) : (
                    <div className="flex items-start gap-2 p-2 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-md">
                      <WarningIcon className="h-3 w-3 text-amber-600 dark:text-amber-500 mt-0.5 flex-shrink-0" />
                      <div className="text-xs text-amber-800 dark:text-amber-200">
                        {accentContrast.message}
                        {accentContrast.suggestion && (
                          <span className="block mt-1 text-amber-700 dark:text-amber-300">
                            💡 Tip: {accentContrast.suggestion}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {hasContrastIssues && (
            <div className="flex items-start gap-3 p-4 mb-4 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg">
              <WarningIcon className="h-5 w-5 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
              <div className="text-sm text-blue-900 dark:text-blue-100">
                <p className="font-medium mb-1">💡 Accessibility Tip</p>
                <p>
                  Some colors you've chosen may be harder to read for people with visual differences. 
                  No worries! You can adjust them now or change them later in Settings.
                </p>
              </div>
            </div>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <PaletteIcon className="h-4 w-4" />
                Preview
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <div
                  className="h-24 rounded-lg border"
                  style={{
                    backgroundColor:
                      activeFilled === "primary"
                        ? colors.primaryColor
                        : colors.secondaryColor,
                  }}
                >
                  <div className="h-full flex items-center justify-center text-primary-foreground font-medium">
                    Primary
                  </div>
                </div>
                <div
                  className="h-24 rounded-lg border"
                  style={{
                    backgroundColor:
                      activeFilled === "primary"
                        ? colors.secondaryColor
                        : colors.primaryColor,
                  }}
                >
                  <div className="h-full flex items-center justify-center text-primary-foreground font-medium">
                    Secondary
                  </div>
                </div>
                <div
                  className="h-24 rounded-lg border"
                  style={{ backgroundColor: colors.accentColor }}
                >
                  <div className="h-full flex items-center justify-center text-primary-foreground font-medium">
                    Accent
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex gap-2">
                  <Button
                    type="button"
                    onClick={() => setActiveFilled("primary")}
                    aria-pressed={activeFilled === "primary"}
                    variant={activeFilled === "primary" ? undefined : "outline"}
                    style={
                      activeFilled === "primary"
                        ? {
                            backgroundColor: colors.primaryColor,
                            borderColor: colors.primaryColor,
                            color: "#fff",
                          }
                        : {
                            backgroundColor: "transparent",
                            color: colors.primaryColor,
                            borderColor: colors.primaryColor,
                          }
                    }
                    title="Click to preview as filled"
                  >
                    Primary Button
                  </Button>
                  <Button
                    type="button"
                    onClick={() => setActiveFilled("secondary")}
                    aria-pressed={activeFilled === "secondary"}
                    variant={
                      activeFilled === "secondary" ? undefined : "outline"
                    }
                    style={
                      activeFilled === "secondary"
                        ? {
                            backgroundColor: colors.secondaryColor,
                            borderColor: colors.secondaryColor,
                            color: "#fff",
                          }
                        : {
                            backgroundColor: "transparent",
                            color: colors.secondaryColor,
                            borderColor: colors.secondaryColor,
                          }
                    }
                    title="Click to preview as filled"
                  >
                    Secondary Button
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-2 justify-end pt-4">
            {onSkip && (
              <Button
                type="button"
                variant="outline"
                onClick={() => onSkip("Using default branding")}
              >
                Skip for Now
              </Button>
            )}
            <Button type="submit" disabled={isSaving}>
              {isSaving && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
              Save & Continue
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
