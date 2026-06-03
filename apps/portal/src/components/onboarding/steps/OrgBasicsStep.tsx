import CircularProgress from "@mui/material/CircularProgress";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { OnboardingStepProps } from "@/types/onboarding";
import { Box } from "@mui/material";
import { useOrgBasicsForm } from "./org-basics/useOrgBasicsForm";
import { OrgInfoForm } from "./org-basics/OrgInfoForm";
import { ContactSection } from "./org-basics/ContactSection";
import { SchoolCharacteristicsSection } from "./org-basics/SchoolCharacteristicsSection";
import { AdditionalInfoSection } from "./org-basics/AdditionalInfoSection";

export function OrgBasicsStep({ onNext }: OnboardingStepProps) {
  const {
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
  } = useOrgBasicsForm(onNext);

  if (isLoading) {
    return (
      <Card sx={{ maxWidth: '2xl', mx: 'auto' }}>
        <CardContent sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
          <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card sx={{ maxWidth: '2xl', mx: 'auto' }}>
      <CardHeader>
        <CardTitle>Organization Basics</CardTitle>
        <CardDescription>
          Set up your organization's fundamental information
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Box component="form" onSubmit={handleSubmit(onSubmit, onInvalid)} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <OrgInfoForm
            register={register}
            setValue={setValue}
            watch={watch}
            errors={errors}
            countryPresets={countryPresets}
            selectedCountry={selectedCountry}
            isLoading={isLoading}
          />

          <ContactSection register={register} errors={errors} />

          <SchoolCharacteristicsSection
            register={register}
            setValue={setValue}
            watch={watch}
            errors={errors}
          />

          <AdditionalInfoSection register={register} errors={errors} />

          {Object.keys(errors).length > 0 && (
            <Box sx={{ p: 1.5, bgcolor: 'error.light', borderRadius: 1, color: 'error.dark', fontSize: '0.875rem' }}>
              Please fix the highlighted errors above before continuing.
            </Box>
          )}

          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', pt: 2, borderTop: 1, borderColor: 'divider' }}>
            <Button type="submit" disabled={isSaving}>
              {isSaving && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
              Continue
            </Button>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
