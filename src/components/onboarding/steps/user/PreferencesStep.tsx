import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import type { OnboardingStepProps } from "@/types/onboarding";

const preferencesSchema = z.object({
  emailNotifications: z.boolean(),
  smsNotifications: z.boolean(),
  whatsappNotifications: z.boolean(),
  pushNotifications: z.boolean(),
  gradesNotifications: z.boolean(),
  attendanceNotifications: z.boolean(),
  feeNotifications: z.boolean(),
  quietHoursEnabled: z.boolean(),
  reducedMotion: z.boolean(),
});

type PreferencesForm = z.infer<typeof preferencesSchema>;

export function PreferencesStep({ onNext, onSkip }: OnboardingStepProps) {
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();

  const {
    watch,
    setValue,
    handleSubmit,
  } = useForm<PreferencesForm>({
    resolver: zodResolver(preferencesSchema),
    defaultValues: {
      emailNotifications: true,
      smsNotifications: false,
      whatsappNotifications: false,
      pushNotifications: true,
      gradesNotifications: true,
      attendanceNotifications: true,
      feeNotifications: true,
      quietHoursEnabled: false,
      reducedMotion: false,
    },
  });

  const prefs = watch();

  const onSubmit = async (data: PreferencesForm) => {
    setIsSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      // Save preferences to notification_preferences table
      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id")
        .eq("id", user.id)
        .single();

      if (!profile) throw new Error("Profile not found");

      const { error } = await supabase
        .from("notification_preferences")
        .upsert({
          user_id: user.id,
          tenant_id: profile.tenant_id,
          email_enabled: data.emailNotifications,
          sms_enabled: data.smsNotifications,
          whatsapp_enabled: data.whatsappNotifications,
          push_enabled: data.pushNotifications,
          grades_notifications: data.gradesNotifications,
          attendance_notifications: data.attendanceNotifications,
          fee_notifications: data.feeNotifications,
          quiet_hours_enabled: data.quietHoursEnabled,
        });

      if (error) throw error;

      toast({
        title: "Success",
        description: "Preferences saved successfully",
      });

      onNext();
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: (error instanceof Error ? error.message : String(error)) || "Failed to save preferences",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card className="max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>Notification Preferences</CardTitle>
        <CardDescription>
          Choose how you want to receive notifications
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Notification Channels</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <Label htmlFor="email">Email Notifications</Label>
                <Switch
                  id="email"
                  checked={prefs.emailNotifications}
                  onCheckedChange={(checked) => setValue("emailNotifications", checked)}
                />
              </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="sms">SMS Notifications</Label>
                <Switch
                  id="sms"
                  checked={prefs.smsNotifications}
                  onCheckedChange={(checked) => setValue("smsNotifications", checked)}
                />
              </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="whatsapp">WhatsApp Notifications</Label>
                <Switch
                  id="whatsapp"
                  checked={prefs.whatsappNotifications}
                  onCheckedChange={(checked) => setValue("whatsappNotifications", checked)}
                />
              </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="push">Push Notifications</Label>
                <Switch
                  id="push"
                  checked={prefs.pushNotifications}
                  onCheckedChange={(checked) => setValue("pushNotifications", checked)}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">What to Notify About</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="grades">Grade Updates</Label>
                  <p className="text-sm text-muted-foreground">
                    When new grades are published
                  </p>
                </div>
                <Switch
                  id="grades"
                  checked={prefs.gradesNotifications}
                  onCheckedChange={(checked) => setValue("gradesNotifications", checked)}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="attendance">Attendance Alerts</Label>
                  <p className="text-sm text-muted-foreground">
                    Absences and late arrivals
                  </p>
                </div>
                <Switch
                  id="attendance"
                  checked={prefs.attendanceNotifications}
                  onCheckedChange={(checked) => setValue("attendanceNotifications", checked)}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="fees">Fee Reminders</Label>
                  <p className="text-sm text-muted-foreground">
                    Payment due dates and receipts
                  </p>
                </div>
                <Switch
                  id="fees"
                  checked={prefs.feeNotifications}
                  onCheckedChange={(checked) => setValue("feeNotifications", checked)}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Accessibility</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="quietHours">Quiet Hours</Label>
                  <p className="text-sm text-muted-foreground">
                    No notifications from 10 PM to 7 AM
                  </p>
                </div>
                <Switch
                  id="quietHours"
                  checked={prefs.quietHoursEnabled}
                  onCheckedChange={(checked) => setValue("quietHoursEnabled", checked)}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="reducedMotion">Reduced Motion</Label>
                  <p className="text-sm text-muted-foreground">
                    Minimize animations and transitions
                  </p>
                </div>
                <Switch
                  id="reducedMotion"
                  checked={prefs.reducedMotion}
                  onCheckedChange={(checked) => setValue("reducedMotion", checked)}
                />
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-2 justify-end">
            {onSkip && (
              <Button
                type="button"
                variant="outline"
                onClick={() => onSkip("Using defaults")}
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
