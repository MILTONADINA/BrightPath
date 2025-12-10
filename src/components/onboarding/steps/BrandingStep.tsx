import { useState, useMemo } from "react";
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
import { Loader2, Palette, AlertTriangle, CheckCircle } from "lucide-react";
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
      primaryColor: "#0066cc",
      secondaryColor: "#6366f1",
      accentColor: "#ec4899",
    },
  });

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
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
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
                      <CheckCircle className="h-3 w-3" />
                      {primaryContrast.message}
                    </p>
                  ) : (
                    <Alert
                      variant={
                        primaryContrast.isCritical ? "destructive" : "default"
                      }
                      className="py-2"
                    >
                      <AlertTriangle className="h-3 w-3" />
                      <AlertDescription className="text-xs">
                        {primaryContrast.message}
                        {primaryContrast.suggestion && (
                          <span className="block mt-1 text-muted-foreground">
                            {primaryContrast.suggestion}
                          </span>
                        )}
                      </AlertDescription>
                    </Alert>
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
                      <CheckCircle className="h-3 w-3" />
                      {secondaryContrast.message}
                    </p>
                  ) : (
                    <Alert
                      variant={
                        secondaryContrast.isCritical ? "destructive" : "default"
                      }
                      className="py-2"
                    >
                      <AlertTriangle className="h-3 w-3" />
                      <AlertDescription className="text-xs">
                        {secondaryContrast.message}
                        {secondaryContrast.suggestion && (
                          <span className="block mt-1 text-muted-foreground">
                            {secondaryContrast.suggestion}
                          </span>
                        )}
                      </AlertDescription>
                    </Alert>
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
                      <CheckCircle className="h-3 w-3" />
                      {accentContrast.message}
                    </p>
                  ) : (
                    <Alert
                      variant={
                        accentContrast.isCritical ? "destructive" : "default"
                      }
                      className="py-2"
                    >
                      <AlertTriangle className="h-3 w-3" />
                      <AlertDescription className="text-xs">
                        {accentContrast.message}
                        {accentContrast.suggestion && (
                          <span className="block mt-1 text-muted-foreground">
                            {accentContrast.suggestion}
                          </span>
                        )}
                      </AlertDescription>
                    </Alert>
                  )}
                </div>
              )}
            </div>
          </div>

          {hasContrastIssues && (
            <Alert variant="destructive" className="mb-4">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                Some colors do not meet WCAG 2.1 AA accessibility standards.
                This may affect readability for users with visual impairments.
                Consider adjusting the colors for better contrast.
              </AlertDescription>
            </Alert>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Palette className="h-4 w-4" />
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
              {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save & Continue
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
