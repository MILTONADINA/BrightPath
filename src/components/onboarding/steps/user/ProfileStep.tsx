import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { updateMyProfile } from "@/lib/api/profile";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { OnboardingStepProps } from "@/types/onboarding";
import { TIMEZONES } from "@/lib/constants/timezones";
import { LOCALES } from "@/lib/constants/locales";
import { Box } from "@mui/material";

const profileSchema = z.object({
  fullName: z.string().min(2, "Name must be at least 2 characters"),
  phone: z.string().optional(),
  timezone: z.string().min(1, "Please select a timezone"),
  locale: z.string().min(1, "Please select a language"),
});

type ProfileForm = z.infer<typeof profileSchema>;

export function ProfileStep({ onNext }: OnboardingStepProps) {
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      locale: "en-US",
    },
  });

  const onSubmit = async (data: ProfileForm) => {
    setIsSaving(true);
    try {
      // Update profile via backend API
      await updateMyProfile({
        full_name: data.fullName,
        phone: data.phone || undefined,
      });

      // Save additional preferences to onboarding state via backend API
      await updateMyOnboardingState({
        metadata: {
          timezone: data.timezone,
          locale: data.locale,
        },
      });

      toast({
        title: "Success",
        description: "Profile updated successfully",
      });

      onNext();
    } catch (error: unknown) {
      toast({
        title: "Error",
        description:
          (error instanceof Error ? error.message : String(error)) ||
          "Failed to update profile",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card sx={{ maxWidth: 'md', mx: 'auto' }}>
      <CardHeader>
        <CardTitle>Complete Your Profile</CardTitle>
        <CardDescription>Tell us a bit about yourself</CardDescription>
      </CardHeader>
      <CardContent>
        <Box component="form" onSubmit={handleSubmit(onSubmit)} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="fullName">Full Name *</Label>
            <Input
              id="fullName"
              {...register("fullName")}
              placeholder="John Doe"
              aria-invalid={!!errors.fullName}
            />
            {errors.fullName && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                {errors.fullName.message}
              </Box>
            )}
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="phone">Phone Number (Optional)</Label>
            <Input
              id="phone"
              {...register("phone")}
              placeholder="+254700000000"
              aria-invalid={!!errors.phone}
            />
            {errors.phone && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.phone.message}</Box>
            )}
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="timezone">Timezone *</Label>
            <Select
              value={watch("timezone")}
              onValueChange={(value: string) => {
                setValue("timezone", value, { shouldValidate: true });
              }}
            >
              <SelectTrigger id="timezone">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIMEZONES.map((tz) => (
                  <SelectItem key={tz.value} value={tz.value}>
                    {tz.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Auto-detected from your device
            </Box>
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="locale">Language *</Label>
            <Select
              value={watch("locale")}
              onValueChange={(value: string) => {
                setValue("locale", value, { shouldValidate: true });
              }}
            >
              <SelectTrigger id="locale">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LOCALES.map((locale) => (
                  <SelectItem key={locale.value} value={locale.value}>
                    {locale.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
          <Button type="submit" disabled={isSaving} sx={{ width: '100%' }}>
            {isSaving && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
            Continue
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}
