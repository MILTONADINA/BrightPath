import { useState } from 'react';
import { browserStore } from '@/lib/auth/durable-auth-storage';
import CircularProgress from '@mui/material/CircularProgress';
import { useForm } from 'react-hook-form';
import { zodFormResolver } from '@/lib/forms/zodFormResolver';
import { z } from 'zod';
import { updateNotificationPreferences } from '@/lib/api/notifications';
import { upsertAccessibilityPreferences } from '@/lib/api/analytics';
import { useToast } from '@/hooks/useToast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import type { OnboardingStepProps } from '@/types/onboarding';
import { Box } from '@mui/material';

const preferencesSchema = z.object({
  emailNotifications: z.boolean(),
  smsNotifications: z.boolean(),
  whatsappNotifications: z.boolean(),
  pushNotifications: z.boolean(),
  gradesNotifications: z.boolean(),
  attendanceNotifications: z.boolean(),
  feeNotifications: z.boolean(),
  reducedMotion: z.boolean(),
});

type PreferencesForm = z.infer<typeof preferencesSchema>;

export function PreferencesStep({ onNext, onSkip }: OnboardingStepProps) {
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();

  const { watch, setValue, handleSubmit } = useForm<PreferencesForm>({
    resolver: zodFormResolver(preferencesSchema),
    defaultValues: {
      emailNotifications: true,
      smsNotifications: false,
      whatsappNotifications: false,
      pushNotifications: true,
      gradesNotifications: true,
      attendanceNotifications: true,
      feeNotifications: true,
      reducedMotion: false,
    },
  });

  const prefs = watch();

  const onSubmit = async (data: PreferencesForm) => {
    setIsSaving(true);
    try {
      // Save preferences via backend API
      await updateNotificationPreferences({
        email: data.emailNotifications,
        sms: data.smsNotifications,
        whatsapp: data.whatsappNotifications,
        push: data.pushNotifications,
        categories: {
          grades: data.gradesNotifications,
          attendance: data.attendanceNotifications,
          fees: data.feeNotifications,
          announcements: true,
        },
      });
      await upsertAccessibilityPreferences({ reduce_motion: data.reducedMotion });

      const stored = browserStore.getItem('accessibilityPreferences');
      let existing: Record<string, unknown> = {};
      if (stored) {
        try {
          existing = JSON.parse(stored) as Record<string, unknown>;
        } catch {
          existing = {};
        }
      }
      browserStore.setItem(
        'accessibilityPreferences',
        JSON.stringify({
          ...existing,
          reduce_motion: data.reducedMotion,
        })
      );
      document.documentElement.classList.toggle('reduced-motion', data.reducedMotion);

      toast({
        title: 'Success',
        description: 'Preferences saved successfully',
      });

      onNext();
    } catch (error: unknown) {
      toast({
        title: 'Error',
        description:
          (error instanceof Error ? error.message : String(error)) || 'Failed to save preferences',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card sx={{ maxWidth: '2xl', mx: 'auto' }}>
      <CardHeader>
        <CardTitle>Notification Preferences</CardTitle>
        <CardDescription>Choose how you want to receive notifications</CardDescription>
      </CardHeader>
      <CardContent>
        <Box
          component="form"
          onSubmit={(e) => {
            void handleSubmit(onSubmit)(e);
          }}
          sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}
        >
          <Card>
            <CardHeader>
              <CardTitle sx={{ fontSize: '1rem' }}>Notification Channels</CardTitle>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Label htmlFor="email">Email Notifications</Label>
                <Switch
                  id="email"
                  checked={prefs.emailNotifications}
                  onCheckedChange={(checked) => setValue('emailNotifications', checked)}
                />
              </Box>

              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Label htmlFor="sms">SMS Notifications</Label>
                <Switch
                  id="sms"
                  checked={prefs.smsNotifications}
                  onCheckedChange={(checked) => setValue('smsNotifications', checked)}
                />
              </Box>

              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Label htmlFor="whatsapp">WhatsApp Notifications</Label>
                <Switch
                  id="whatsapp"
                  checked={prefs.whatsappNotifications}
                  onCheckedChange={(checked) => setValue('whatsappNotifications', checked)}
                />
              </Box>

              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Label htmlFor="push">Push Notifications</Label>
                <Switch
                  id="push"
                  checked={prefs.pushNotifications}
                  onCheckedChange={(checked) => setValue('pushNotifications', checked)}
                />
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle sx={{ fontSize: '1rem' }}>What to Notify About</CardTitle>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                  <Label htmlFor="grades">Grade Updates</Label>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    When new grades are published
                  </Box>
                </Box>
                <Switch
                  id="grades"
                  checked={prefs.gradesNotifications}
                  onCheckedChange={(checked) => setValue('gradesNotifications', checked)}
                />
              </Box>

              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                  <Label htmlFor="attendance">Attendance Alerts</Label>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Absences and late arrivals
                  </Box>
                </Box>
                <Switch
                  id="attendance"
                  checked={prefs.attendanceNotifications}
                  onCheckedChange={(checked) => setValue('attendanceNotifications', checked)}
                />
              </Box>

              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                  <Label htmlFor="fees">Fee Reminders</Label>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Payment due dates and receipts
                  </Box>
                </Box>
                <Switch
                  id="fees"
                  checked={prefs.feeNotifications}
                  onCheckedChange={(checked) => setValue('feeNotifications', checked)}
                />
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle sx={{ fontSize: '1rem' }}>Accessibility</CardTitle>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                  <Label htmlFor="reducedMotion">Reduced Motion</Label>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Minimize animations and transitions
                  </Box>
                </Box>
                <Switch
                  id="reducedMotion"
                  checked={prefs.reducedMotion}
                  onCheckedChange={(checked) => setValue('reducedMotion', checked)}
                />
              </Box>
            </CardContent>
          </Card>

          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
            {onSkip && (
              <Button type="button" variant="outline" onClick={() => onSkip('Using defaults')}>
                Skip for Now
              </Button>
            )}
            <Button type="submit" disabled={isSaving}>
              {isSaving && <CircularProgress size={16} sx={{ mr: 1 }} />}
              Save &amp; Continue
            </Button>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
