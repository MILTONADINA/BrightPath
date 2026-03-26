/**
 * Locale Settings Page
 * Manage language and regional preferences
 */

import { useLocale } from "@/hooks/useLocale";
import { AccessibilitySettings } from "@/components/accessibility/AccessibilitySettings";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import Box from "@mui/material/Box";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function LocaleSettings() {
  const { supportedLocales, userPreference, updatePreference, isUpdating } = useLocale();

  const handleChange = (key: string, value: string) => {
    updatePreference({ [key]: value });
  };

  return (
    <Box sx={{ px: { sm: 2 }, py: { sm: 4 } ,  maxWidth: '56rem', mx: 'auto', px: 3, py: 5 }}>
      <Box sx={{ mb: { sm: 3 } ,  mb: 4 }}>
        <Box component="h1" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700 }}>Language & Regional Settings</Box>
        <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary', mt: { sm: 1 } }}>
          Customize how dates, times, and text are displayed
        </Box>
      </Box>

      <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 3 } ,  display: 'flex', flexDirection: 'column', gap: 4 }}>
        <Card>
          <CardHeader>
            <CardTitle>Language</CardTitle>
            <CardDescription>
              Choose your preferred language for the interface
            </CardDescription>
          </CardHeader>
          <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
            <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } ,  display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Label htmlFor="locale" sx={{ fontSize: { sm: '0.875rem' } }}>Display Language</Label>
              <Select
                value={userPreference?.locale_code || 'en'}
                onValueChange={(value) => handleChange('locale_code', value)}
                disabled={isUpdating}
              >
                <SelectTrigger id="locale">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {supportedLocales.map((locale) => (
                    <SelectItem key={locale.id} value={locale.locale_code}>
                      {locale.locale_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
          </CardContent>
        </Card>

        {/* Accessibility Settings */}
        <AccessibilitySettings />

        <Card>
          <CardHeader>
            <CardTitle>Date & Time Formats</CardTitle>
            <CardDescription>
              Customize how dates and times are displayed
            </CardDescription>
          </CardHeader>
          <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
            <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } ,  display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Label htmlFor="date-format" sx={{ fontSize: { sm: '0.875rem' } }}>Date Format</Label>
              <Select
                value={userPreference?.date_format || 'MM/DD/YYYY'}
                onValueChange={(value) => handleChange('date_format', value)}
                disabled={isUpdating}
              >
                <SelectTrigger id="date-format" sx={{ minHeight: { sm: '44px' }, fontSize: { sm: '1rem' } }}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MM/DD/YYYY" sx={{ fontSize: { sm: '1rem' }, minHeight: { sm: '44px' } }}>MM/DD/YYYY (US)</SelectItem>
                  <SelectItem value="DD/MM/YYYY" sx={{ fontSize: { sm: '1rem' }, minHeight: { sm: '44px' } }}>DD/MM/YYYY (UK)</SelectItem>
                  <SelectItem value="YYYY-MM-DD" sx={{ fontSize: { sm: '1rem' }, minHeight: { sm: '44px' } }}>YYYY-MM-DD (ISO)</SelectItem>
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } ,  display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Label htmlFor="time-format" sx={{ fontSize: { sm: '0.875rem' } }}>Time Format</Label>
              <Select
                value={userPreference?.time_format || '12h'}
                onValueChange={(value) => handleChange('time_format', value)}
                disabled={isUpdating}
              >
                <SelectTrigger id="time-format" sx={{ minHeight: { sm: '44px' }, fontSize: { sm: '1rem' } }}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="12h" sx={{ fontSize: { sm: '1rem' }, minHeight: { sm: '44px' } }}>12-hour (AM/PM)</SelectItem>
                  <SelectItem value="24h" sx={{ fontSize: { sm: '1rem' }, minHeight: { sm: '44px' } }}>24-hour</SelectItem>
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } ,  display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Label htmlFor="timezone" sx={{ fontSize: { sm: '0.875rem' } }}>Timezone</Label>
              <Select
                value={userPreference?.timezone || 'UTC'}
                onValueChange={(value) => handleChange('timezone', value)}
                disabled={isUpdating}
              >
                <SelectTrigger id="timezone" sx={{ minHeight: { sm: '44px' }, fontSize: { sm: '1rem' } }}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="UTC" sx={{ fontSize: { sm: '1rem' }, minHeight: { sm: '44px' } }}>UTC</SelectItem>
                  <SelectItem value="America/New_York" sx={{ fontSize: { sm: '1rem' }, minHeight: { sm: '44px' } }}>Eastern Time (US)</SelectItem>
                  <SelectItem value="America/Chicago" sx={{ fontSize: { sm: '1rem' }, minHeight: { sm: '44px' } }}>Central Time (US)</SelectItem>
                  <SelectItem value="America/Los_Angeles" sx={{ fontSize: { sm: '1rem' }, minHeight: { sm: '44px' } }}>Pacific Time (US)</SelectItem>
                  <SelectItem value="Europe/London" sx={{ fontSize: { sm: '1rem' }, minHeight: { sm: '44px' } }}>London (UK)</SelectItem>
                  <SelectItem value="Europe/Paris" sx={{ fontSize: { sm: '1rem' }, minHeight: { sm: '44px' } }}>Paris (FR)</SelectItem>
                  <SelectItem value="Africa/Nairobi" sx={{ fontSize: { sm: '1rem' }, minHeight: { sm: '44px' } }}>Nairobi (KE)</SelectItem>
                  <SelectItem value="Asia/Dubai" sx={{ fontSize: { sm: '1rem' }, minHeight: { sm: '44px' } }}>Dubai (AE)</SelectItem>
                  <SelectItem value="Asia/Kolkata" sx={{ fontSize: { sm: '1rem' }, minHeight: { sm: '44px' } }}>Mumbai (IN)</SelectItem>
                </SelectContent>
              </Select>
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}
