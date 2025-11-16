/**
 * Locale Settings Page
 * Manage language and regional preferences
 */

import { useLocale } from "@/hooks/useLocale";
import { AccessibilitySettings } from "@/components/accessibility/AccessibilitySettings";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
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
    <div className="container mx-auto px-6 sm:px-4 py-10 sm:py-8 max-w-4xl">
      <div className="mb-8 sm:mb-6">
        <h1 className="text-5xl sm:text-3xl font-bold">Language & Regional Settings</h1>
        <p className="text-xl sm:text-base text-muted-foreground mt-3 sm:mt-2">
          Customize how dates, times, and text are displayed
        </p>
      </div>

      <div className="space-y-8 sm:space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Language</CardTitle>
            <CardDescription>
              Choose your preferred language for the interface
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 sm:space-y-4">
            <div className="space-y-3 sm:space-y-2">
              <Label htmlFor="locale" className="text-lg sm:text-sm">Display Language</Label>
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
            </div>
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
          <CardContent className="space-y-6 sm:space-y-4">
            <div className="space-y-3 sm:space-y-2">
              <Label htmlFor="date-format" className="text-lg sm:text-sm">Date Format</Label>
              <Select
                value={userPreference?.date_format || 'MM/DD/YYYY'}
                onValueChange={(value) => handleChange('date_format', value)}
                disabled={isUpdating}
              >
                <SelectTrigger id="date-format" className="min-h-[56px] sm:min-h-[44px] text-lg sm:text-base">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MM/DD/YYYY" className="text-lg sm:text-base min-h-[56px] sm:min-h-[44px]">MM/DD/YYYY (US)</SelectItem>
                  <SelectItem value="DD/MM/YYYY" className="text-lg sm:text-base min-h-[56px] sm:min-h-[44px]">DD/MM/YYYY (UK)</SelectItem>
                  <SelectItem value="YYYY-MM-DD" className="text-lg sm:text-base min-h-[56px] sm:min-h-[44px]">YYYY-MM-DD (ISO)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-3 sm:space-y-2">
              <Label htmlFor="time-format" className="text-lg sm:text-sm">Time Format</Label>
              <Select
                value={userPreference?.time_format || '12h'}
                onValueChange={(value) => handleChange('time_format', value)}
                disabled={isUpdating}
              >
                <SelectTrigger id="time-format" className="min-h-[56px] sm:min-h-[44px] text-lg sm:text-base">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="12h" className="text-lg sm:text-base min-h-[56px] sm:min-h-[44px]">12-hour (AM/PM)</SelectItem>
                  <SelectItem value="24h" className="text-lg sm:text-base min-h-[56px] sm:min-h-[44px]">24-hour</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-3 sm:space-y-2">
              <Label htmlFor="timezone" className="text-lg sm:text-sm">Timezone</Label>
              <Select
                value={userPreference?.timezone || 'UTC'}
                onValueChange={(value) => handleChange('timezone', value)}
                disabled={isUpdating}
              >
                <SelectTrigger id="timezone" className="min-h-[56px] sm:min-h-[44px] text-lg sm:text-base">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="UTC" className="text-lg sm:text-base min-h-[56px] sm:min-h-[44px]">UTC</SelectItem>
                  <SelectItem value="America/New_York" className="text-lg sm:text-base min-h-[56px] sm:min-h-[44px]">Eastern Time (US)</SelectItem>
                  <SelectItem value="America/Chicago" className="text-lg sm:text-base min-h-[56px] sm:min-h-[44px]">Central Time (US)</SelectItem>
                  <SelectItem value="America/Los_Angeles" className="text-lg sm:text-base min-h-[56px] sm:min-h-[44px]">Pacific Time (US)</SelectItem>
                  <SelectItem value="Europe/London" className="text-lg sm:text-base min-h-[56px] sm:min-h-[44px]">London (UK)</SelectItem>
                  <SelectItem value="Europe/Paris" className="text-lg sm:text-base min-h-[56px] sm:min-h-[44px]">Paris (FR)</SelectItem>
                  <SelectItem value="Africa/Nairobi" className="text-lg sm:text-base min-h-[56px] sm:min-h-[44px]">Nairobi (KE)</SelectItem>
                  <SelectItem value="Asia/Dubai" className="text-lg sm:text-base min-h-[56px] sm:min-h-[44px]">Dubai (AE)</SelectItem>
                  <SelectItem value="Asia/Kolkata" className="text-lg sm:text-base min-h-[56px] sm:min-h-[44px]">Mumbai (IN)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
