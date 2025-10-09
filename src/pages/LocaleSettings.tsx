/**
 * Locale Settings Page
 * Manage language and regional preferences
 */

import { useLocale } from "@/hooks/useLocale";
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
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Language & Regional Settings</h1>
        <p className="text-muted-foreground mt-2">
          Customize how dates, times, and text are displayed
        </p>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Language</CardTitle>
            <CardDescription>
              Choose your preferred language for the interface
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="locale">Display Language</Label>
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

        <Card>
          <CardHeader>
            <CardTitle>Date & Time Formats</CardTitle>
            <CardDescription>
              Customize how dates and times are displayed
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="date-format">Date Format</Label>
              <Select
                value={userPreference?.date_format || 'MM/DD/YYYY'}
                onValueChange={(value) => handleChange('date_format', value)}
                disabled={isUpdating}
              >
                <SelectTrigger id="date-format">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MM/DD/YYYY">MM/DD/YYYY (US)</SelectItem>
                  <SelectItem value="DD/MM/YYYY">DD/MM/YYYY (UK)</SelectItem>
                  <SelectItem value="YYYY-MM-DD">YYYY-MM-DD (ISO)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="time-format">Time Format</Label>
              <Select
                value={userPreference?.time_format || '12h'}
                onValueChange={(value) => handleChange('time_format', value)}
                disabled={isUpdating}
              >
                <SelectTrigger id="time-format">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="12h">12-hour (AM/PM)</SelectItem>
                  <SelectItem value="24h">24-hour</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="timezone">Timezone</Label>
              <Select
                value={userPreference?.timezone || 'UTC'}
                onValueChange={(value) => handleChange('timezone', value)}
                disabled={isUpdating}
              >
                <SelectTrigger id="timezone">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="UTC">UTC</SelectItem>
                  <SelectItem value="America/New_York">Eastern Time (US)</SelectItem>
                  <SelectItem value="America/Chicago">Central Time (US)</SelectItem>
                  <SelectItem value="America/Los_Angeles">Pacific Time (US)</SelectItem>
                  <SelectItem value="Europe/London">London (UK)</SelectItem>
                  <SelectItem value="Europe/Paris">Paris (FR)</SelectItem>
                  <SelectItem value="Africa/Nairobi">Nairobi (KE)</SelectItem>
                  <SelectItem value="Asia/Dubai">Dubai (AE)</SelectItem>
                  <SelectItem value="Asia/Kolkata">Mumbai (IN)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
