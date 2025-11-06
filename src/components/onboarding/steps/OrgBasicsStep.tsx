import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client.ts";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import type { OnboardingStepProps } from "@/types/onboarding";

const orgBasicsSchema = z.object({
  orgName: z.string().min(2, "Organization name must be at least 2 characters").max(100),
  countryPresetId: z.string().min(1, "Please select a country"),
  timezone: z.string().min(1, "Please select a timezone"),
  locale: z.string().min(1, "Please select a language"),
});

type OrgBasicsForm = z.infer<typeof orgBasicsSchema>;

interface CountryPreset {
  id: string;
  name: string;
}

export function OrgBasicsStep({ onNext, correlationId }: OnboardingStepProps) {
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
    resolver: zodResolver(orgBasicsSchema),
    defaultValues: {
      locale: "en-US",
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
  });

  const selectedCountry = watch("countryPresetId");

  const loadCountryPresets = async () => {
    try {
      const { data, error } = await supabase
        .from("country_presets")
        .select("id, name")
        .order("name");

      if (error) throw error;
      setCountryPresets(data || []);
    } catch (error: unknown) {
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
  };

  useEffect(() => {
    loadCountryPresets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSubmit = async (data: OrgBasicsForm) => {
    setIsSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast({
          title: "Authentication Required",
          description: "Please log in to save organization details.",
          variant: "destructive",
        });
        setIsSaving(false);
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id")
        .eq("id", user.id)
        .single();

      if (!profile?.tenant_id) throw new Error("No tenant found");

      // Update tenant with selected country preset and org name
      const { error: tenantError } = await supabase
        .from("tenants")
        .update({
          name: data.orgName,
          country_preset_id: data.countryPresetId,
        })
        .eq("id", profile.tenant_id);

      if (tenantError) throw tenantError;

      // Save additional metadata to onboarding state
      const { error: stateError } = await supabase
        .from("onboarding_state")
        .update({
          metadata: {
            timezone: data.timezone,
            locale: data.locale,
            country_preset_id: data.countryPresetId,
          },
        })
        .eq("user_id", user.id)
        .eq("persona", "owner");

      if (stateError) throw stateError;

      toast({
        title: "Success",
        description: "Organization basics saved successfully",
      });

      onNext();
    } catch (error: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to save org basics:", error);
      toast({
        title: "Error",
        description: (error instanceof Error ? error.message : String(error)) || "Failed to save organization basics",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <Card className="max-w-2xl mx-auto">
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>Organization Basics</CardTitle>
        <CardDescription>
          Set up your organization's fundamental information
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="orgName">Organization Name *</Label>
            <Input
              id="orgName"
              {...register("orgName")}
              placeholder="e.g., Springfield High School"
              aria-invalid={!!errors.orgName}
              aria-describedby={errors.orgName ? "orgName-error" : undefined}
            />
            {errors.orgName && (
              <p id="orgName-error" className="text-sm text-destructive">
                {errors.orgName.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="countryPresetId">Country *</Label>
            <Select
              value={selectedCountry}
              onValueChange={(value: string) => {
                setValue("countryPresetId", value, { shouldValidate: true });
              }}
            >
              <SelectTrigger id="countryPresetId" aria-invalid={!!errors.countryPresetId}>
                <SelectValue placeholder="Select your country" />
              </SelectTrigger>
              <SelectContent>
                {countryPresets.map((preset) => (
                  <SelectItem key={preset.id} value={preset.id}>
                    {preset.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.countryPresetId && (
              <p className="text-sm text-destructive">
                {errors.countryPresetId.message}
              </p>
            )}
            <p className="text-sm text-muted-foreground">
              Sets currency, education system, and format defaults
            </p>
          </div>

          <div className="space-y-2">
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
                <SelectItem value="Africa/Nairobi">Africa/Nairobi (EAT)</SelectItem>
                <SelectItem value="Africa/Lagos">Africa/Lagos (WAT)</SelectItem>
                <SelectItem value="Africa/Johannesburg">Africa/Johannesburg (SAST)</SelectItem>
                <SelectItem value="Africa/Cairo">Africa/Cairo (EET)</SelectItem>
                <SelectItem value="Europe/London">Europe/London (GMT/BST)</SelectItem>
                <SelectItem value="Europe/Paris">Europe/Paris (CET/CEST)</SelectItem>
                <SelectItem value="America/New_York">America/New_York (EST/EDT)</SelectItem>
                <SelectItem value="America/Chicago">America/Chicago (CST/CDT)</SelectItem>
                <SelectItem value="America/Denver">America/Denver (MST/MDT)</SelectItem>
                <SelectItem value="America/Los_Angeles">America/Los_Angeles (PST/PDT)</SelectItem>
                <SelectItem value="Asia/Dubai">Asia/Dubai (GST)</SelectItem>
                <SelectItem value="Asia/Kolkata">Asia/Kolkata (IST)</SelectItem>
                <SelectItem value="Asia/Singapore">Asia/Singapore (SGT)</SelectItem>
                <SelectItem value="Asia/Tokyo">Asia/Tokyo (JST)</SelectItem>
                <SelectItem value="Australia/Sydney">Australia/Sydney (AEDT/AEST)</SelectItem>
                <SelectItem value="Pacific/Auckland">Pacific/Auckland (NZDT/NZST)</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground">
              Auto-detected from your device
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="locale">Language / Locale *</Label>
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
                <SelectItem value="en-US">English (US)</SelectItem>
                <SelectItem value="en-GB">English (UK)</SelectItem>
                <SelectItem value="en-KE">English (Kenya)</SelectItem>
                <SelectItem value="sw-KE">Swahili (Kenya)</SelectItem>
                <SelectItem value="fr-FR">Français</SelectItem>
                <SelectItem value="es-ES">Español</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex gap-2 justify-end pt-4">
            <Button
              type="submit"
              disabled={isSaving}
            >
              {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Continue
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
