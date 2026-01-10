/**
 * Locale Settings Page
 * Manage user locale and format preferences
 */

import LanguageIcon from "@mui/icons-material/Language";
import { ErrorState } from "@/components/shared/ErrorState";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLocale } from "@/hooks/useLocale";
import { useTranslation } from "react-i18next";

export default function LocaleSettingsPage() {
  const { t } = useTranslation('pages');
  const { supportedLocales, userPreference, currentLocale, isLoading, updatePreference, isUpdating, error } = useLocale();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  return (
    <div className="space-y-6">
      <PageHeader title="Locale Settings" description="Customize language and formats" />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Language</CardTitle>
            <LanguageIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold uppercase">{currentLocale}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Time Format</CardTitle>
            <AccessTimeIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{userPreference?.time_format || "12h"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Timezone</CardTitle>
            <CalendarTodayIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-lg font-bold text-purple-600">{userPreference?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Language</CardTitle><CardDescription>Choose your preferred language</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2">
            <Label>Locale</Label>
            <Select value={currentLocale} onValueChange={(v) => updatePreference({ locale_code: v })} disabled={isUpdating}>
              <SelectTrigger><SelectValue placeholder="Select locale" /></SelectTrigger>
              <SelectContent>
                {supportedLocales.map((l) => (<SelectItem key={l.id} value={l.locale_code}>{l.locale_name}</SelectItem>))}
                {supportedLocales.length === 0 && <SelectItem value="en">English</SelectItem>}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Date & Time</CardTitle><CardDescription>Configure date and time formats</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2">
            <Label>Date Format</Label>
            <Select value={userPreference?.date_format || "YYYY-MM-DD"} onValueChange={(v) => updatePreference({ date_format: v })} disabled={isUpdating}>
              <SelectTrigger><SelectValue placeholder="Date format" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="YYYY-MM-DD">2024-01-15</SelectItem>
                <SelectItem value="DD/MM/YYYY">15/01/2024</SelectItem>
                <SelectItem value="MM/DD/YYYY">01/15/2024</SelectItem>
                <SelectItem value="DD MMM YYYY">15 Jan 2024</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label>Time Format</Label>
            <Select value={userPreference?.time_format || "12h"} onValueChange={(v) => updatePreference({ time_format: v as '12h' | '24h' })} disabled={isUpdating}>
              <SelectTrigger><SelectValue placeholder="Time format" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="12h">12-hour (3:30 PM)</SelectItem>
                <SelectItem value="24h">24-hour (15:30)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label>Timezone</Label>
            <Select value={userPreference?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone} onValueChange={(v) => updatePreference({ timezone: v })} disabled={isUpdating}>
              <SelectTrigger><SelectValue placeholder="Timezone" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="UTC">UTC</SelectItem>
                <SelectItem value="Africa/Nairobi">Africa/Nairobi (EAT)</SelectItem>
                <SelectItem value="Africa/Lagos">Africa/Lagos (WAT)</SelectItem>
                <SelectItem value="Africa/Johannesburg">Africa/Johannesburg (SAST)</SelectItem>
                <SelectItem value="America/New_York">America/New York (EST)</SelectItem>
                <SelectItem value="Europe/London">Europe/London (GMT)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
