import { useState, useMemo } from "react";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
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
import type { OnboardingStepProps } from "@/types/onboarding";
import { validateContrast } from "@/lib/accessibility/contrast-validator";
import { ColorPickerField } from "./ColorPickerField";
import { BrandingPreview } from "./BrandingPreview";

const brandingSchema = z.object({
  primaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Must be a valid hex color"),
  secondaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Must be a valid hex color"),
  accentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Must be a valid hex color"),
});

type BrandingForm = z.infer<typeof brandingSchema>;

export function BrandingStep({ onNext, onSkip }: OnboardingStepProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [activeFilled, setActiveFilled] = useState<"primary" | "secondary">("primary");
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
      secondaryColor: "#4f46e5",
      accentColor: "#db2777",
    },
    mode: "onChange",
  });

  const onInvalid = (formErrors: typeof errors) => {
    const firstError = Object.values(formErrors)[0];
    let errorMessage = "Please fill in all required fields correctly.";
    if (firstError && "message" in firstError) {
      errorMessage = (firstError as { message: string }).message || errorMessage;
    }
    toast({ title: "Validation Error", description: errorMessage, variant: "destructive" });
  };

  const colors = watch();

  const primaryContrast = useMemo(() => {
    if (!colors.primaryColor || !/^#[0-9A-Fa-f]{6}$/.test(colors.primaryColor)) return null;
    return validateContrast(colors.primaryColor, "#ffffff", "normal");
  }, [colors.primaryColor]);

  const secondaryContrast = useMemo(() => {
    if (!colors.secondaryColor || !/^#[0-9A-Fa-f]{6}$/.test(colors.secondaryColor)) return null;
    return validateContrast(colors.secondaryColor, "#ffffff", "normal");
  }, [colors.secondaryColor]);

  const accentContrast = useMemo(() => {
    if (!colors.accentColor || !/^#[0-9A-Fa-f]{6}$/.test(colors.accentColor)) return null;
    return validateContrast(colors.accentColor, "#ffffff", "normal");
  }, [colors.accentColor]);

  const hasContrastIssues = primaryContrast?.isCritical || secondaryContrast?.isCritical || accentContrast?.isCritical;

  const onSubmit = async (data: BrandingForm) => {
    setIsSaving(true);
    try {
      await updateMyOnboardingState({
        metadata: {
          branding: {
            primaryColor: data.primaryColor,
            secondaryColor: data.secondaryColor,
            accentColor: data.accentColor,
          },
        },
      });
      toast({ title: "Success", description: "Branding settings saved successfully" });
      onNext();
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: (error instanceof Error ? error.message : String(error)) || "Failed to save branding settings",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Resolve displayed values based on activeFilled toggle
  const primaryDisplayColor = activeFilled === "primary" ? colors.primaryColor : colors.secondaryColor;
  const secondaryDisplayColor = activeFilled === "primary" ? colors.secondaryColor : colors.primaryColor;
  const primaryFieldKey = activeFilled === "primary" ? "primaryColor" : "secondaryColor";
  const secondaryFieldKey = activeFilled === "primary" ? "secondaryColor" : "primaryColor";

  return (
    <Card sx={{ maxWidth: '2xl', mx: 'auto' }}>
      <CardHeader>
        <CardTitle>Customize Your Branding</CardTitle>
        <CardDescription>Set your school's brand colors to personalize the platform</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit, onInvalid)}>
          <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}>
            <ColorPickerField
              id="primaryColor"
              label="Primary Color"
              colorValue={primaryDisplayColor}
              textValue={primaryDisplayColor}
              onColorChange={(v) => setValue(primaryFieldKey, v, { shouldDirty: true, shouldValidate: true })}
              onTextChange={(v) => setValue(primaryFieldKey, v, { shouldDirty: true, shouldValidate: true })}
              placeholder="#0066cc"
              error={
                (activeFilled === "primary" ? errors.primaryColor?.message : errors.secondaryColor?.message) ||
                undefined
              }
              contrastResult={primaryContrast}
              ariaLabel="Primary color hex value"
            />

            <ColorPickerField
              id="secondaryColor"
              label="Secondary Color"
              colorValue={secondaryDisplayColor}
              textValue={secondaryDisplayColor}
              onColorChange={(v) => setValue(secondaryFieldKey, v, { shouldDirty: true, shouldValidate: true })}
              onTextChange={(v) => setValue(secondaryFieldKey, v, { shouldDirty: true, shouldValidate: true })}
              placeholder="#6366f1"
              error={
                (activeFilled === "primary" ? errors.secondaryColor?.message : errors.primaryColor?.message) ||
                undefined
              }
              contrastResult={secondaryContrast}
              ariaLabel="Secondary color hex value"
            />

            <ColorPickerField
              id="accentColor"
              label="Accent Color"
              colorValue={colors.accentColor}
              textValue={colors.accentColor}
              onColorChange={(v) => setValue("accentColor", v, { shouldDirty: true, shouldValidate: true })}
              onTextChange={(v) => setValue("accentColor", v, { shouldDirty: true, shouldValidate: true })}
              placeholder="#ec4899"
              error={errors.accentColor?.message}
              contrastResult={accentContrast}
              ariaLabel="Accent color hex value"
            />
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

          <BrandingPreview
            primaryColor={colors.primaryColor}
            secondaryColor={colors.secondaryColor}
            accentColor={colors.accentColor}
            activeFilled={activeFilled}
            onSetActiveFilled={setActiveFilled}
          />

          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', pt: 2 }}>
            {onSkip && (
              <Button type="button" variant="outline" onClick={() => onSkip("Using default branding")}>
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
