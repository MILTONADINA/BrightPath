import { useState, useMemo } from "react";
import Box from "@mui/material/Box";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import PaletteIcon from "@mui/icons-material/Palette";
import WarningIcon from "@mui/icons-material/Warning";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { updateMyOnboardingState } from "@/lib/api/onboarding";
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
      // Save branding metadata to onboarding state via backend API
      // The backend handles merging metadata
      await updateMyOnboardingState({
        metadata: {
          branding: {
            primaryColor: data.primaryColor,
            secondaryColor: data.secondaryColor,
            accentColor: data.accentColor,
          },
        },
      });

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
    <Card sx={{ maxWidth: '2xl', mx: 'auto' }}>
      <CardHeader>
        <CardTitle>Customize Your Branding</CardTitle>
        <CardDescription>
          Set your school's brand colors to personalize the platform
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit, onInvalid)}>
          <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="primaryColor">Primary Color</Label>
              <Box sx={{ display: 'flex', gap: 1 }}>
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
                  sx={{ height: 40, width: 64, cursor: 'pointer' }}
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
                  sx={{ flex: 1, fontFamily: 'monospace', fontSize: '0.875rem' }}
                  aria-label="Primary color hex value"
                />
              </Box>
              {activeFilled === "primary" && errors.primaryColor && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                  {errors.primaryColor.message}
                </Box>
              )}
              {activeFilled === "secondary" && errors.secondaryColor && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                  {errors.secondaryColor.message}
                </Box>
              )}
              {primaryContrast && (
                <Box sx={{ mt: 0.5 }}>
                  {primaryContrast.passes ? (
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'success.main', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <CheckCircleIcon sx={{ height: 12, width: 12 }} />
                      {primaryContrast.message}
                    </Box>
                  ) : (
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, p: 1, bgcolor: 'warning.light', border: 1, borderColor: 'warning.main', borderRadius: 1 }}>
                      <WarningIcon sx={{ height: 12, width: 12, color: 'warning.dark', mt: 0.25, flexShrink: 0 }} />
                      <Box sx={{ fontSize: '0.75rem', color: 'warning.dark' }}>
                        {primaryContrast.message}
                        {primaryContrast.suggestion && (
                          <Box component="span" sx={{ display: 'block', mt: 0.5 }}>
                            Tip: {primaryContrast.suggestion}
                          </Box>
                        )}
                      </Box>
                    </Box>
                  )}
                </Box>
              )}
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="secondaryColor">Secondary Color</Label>
              <Box sx={{ display: 'flex', gap: 1 }}>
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
                  sx={{ height: 40, width: 64, cursor: 'pointer' }}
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
                  sx={{ flex: 1, fontFamily: 'monospace', fontSize: '0.875rem' }}
                  aria-label="Secondary color hex value"
                />
              </Box>
              {activeFilled === "primary" && errors.secondaryColor && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                  {errors.secondaryColor.message}
                </Box>
              )}
              {activeFilled === "secondary" && errors.primaryColor && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                  {errors.primaryColor.message}
                </Box>
              )}
              {secondaryContrast && (
                <Box sx={{ mt: 0.5 }}>
                  {secondaryContrast.passes ? (
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'success.main', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <CheckCircleIcon sx={{ height: 12, width: 12 }} />
                      {secondaryContrast.message}
                    </Box>
                  ) : (
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, p: 1, bgcolor: 'warning.light', border: 1, borderColor: 'warning.main', borderRadius: 1 }}>
                      <WarningIcon sx={{ height: 12, width: 12, color: 'warning.dark', mt: 0.25, flexShrink: 0 }} />
                      <Box sx={{ fontSize: '0.75rem', color: 'warning.dark' }}>
                        {secondaryContrast.message}
                        {secondaryContrast.suggestion && (
                          <Box component="span" sx={{ display: 'block', mt: 0.5 }}>
                            Tip: {secondaryContrast.suggestion}
                          </Box>
                        )}
                      </Box>
                    </Box>
                  )}
                </Box>
              )}
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="accentColor">Accent Color</Label>
              <Box sx={{ display: 'flex', gap: 1 }}>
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
                  sx={{ height: 40, width: 64, cursor: 'pointer' }}
                />
                <Input
                  id="accentColorText"
                  type="text"
                  {...register("accentColor")}
                  placeholder="#ec4899"
                  sx={{ flex: 1, fontFamily: 'monospace', fontSize: '0.875rem' }}
                  aria-label="Accent color hex value"
                />
              </Box>
              {errors.accentColor && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                  {errors.accentColor.message}
                </Box>
              )}
              {accentContrast && (
                <Box sx={{ mt: 0.5 }}>
                  {accentContrast.passes ? (
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'success.main', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <CheckCircleIcon sx={{ height: 12, width: 12 }} />
                      {accentContrast.message}
                    </Box>
                  ) : (
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, p: 1, bgcolor: 'warning.light', border: 1, borderColor: 'warning.main', borderRadius: 1 }}>
                      <WarningIcon sx={{ height: 12, width: 12, color: 'warning.dark', mt: 0.25, flexShrink: 0 }} />
                      <Box sx={{ fontSize: '0.75rem', color: 'warning.dark' }}>
                        {accentContrast.message}
                        {accentContrast.suggestion && (
                          <Box component="span" sx={{ display: 'block', mt: 0.5 }}>
                            Tip: {accentContrast.suggestion}
                          </Box>
                        )}
                      </Box>
                    </Box>
                  )}
                </Box>
              )}
            </Box>
          </Box>

          {hasContrastIssues && (
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, p: 2, mb: 2, bgcolor: 'info.light', border: 1, borderColor: 'info.main', borderRadius: 2, mt: 3 }}>
              <WarningIcon sx={{ height: 20, width: 20, color: 'info.dark', mt: 0.25, flexShrink: 0 }} />
              <Box sx={{ fontSize: '0.875rem', color: 'info.dark' }}>
                <Box component="p" sx={{ fontWeight: 500, mb: 0.5 }}>Accessibility Tip</Box>
                <Box component="p">
                  Some colors you've chosen may be harder to read for people with visual differences.
                  No worries! You can adjust them now or change them later in Settings.
                </Box>
              </Box>
            </Box>
          )}

          <Card sx={{ mt: 3 }}>
            <CardHeader>
              <CardTitle sx={{ fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 1 }}>
                <PaletteIcon sx={{ height: 16, width: 16 }} />
                Preview
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, 1fr)' }, mb: 2 }}>
                <Box
                  sx={{ height: 96, borderRadius: 2, border: 1, borderColor: 'divider' }}
                  style={{
                    backgroundColor:
                      activeFilled === "primary"
                        ? colors.primaryColor
                        : colors.secondaryColor,
                  }}
                >
                  <Box sx={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 500 }}>
                    Primary
                  </Box>
                </Box>
                <Box
                  sx={{ height: 96, borderRadius: 2, border: 1, borderColor: 'divider' }}
                  style={{
                    backgroundColor:
                      activeFilled === "primary"
                        ? colors.secondaryColor
                        : colors.primaryColor,
                  }}
                >
                  <Box sx={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 500 }}>
                    Secondary
                  </Box>
                </Box>
                <Box
                  sx={{ height: 96, borderRadius: 2, border: 1, borderColor: 'divider' }}
                  style={{ backgroundColor: colors.accentColor }}
                >
                  <Box sx={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 500 }}>
                    Accent
                  </Box>
                </Box>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box sx={{ display: 'flex', gap: 1 }}>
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
                </Box>
              </Box>
            </CardContent>
          </Card>

          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', pt: 2 }}>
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
              {isSaving && <CircularProgress sx={{ mr: 1, height: 16, width: 16 }} />}
              Save & Continue
            </Button>
          </Box>
        </form>
      </CardContent>
    </Card>
  );
}
