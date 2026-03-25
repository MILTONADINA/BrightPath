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
import Box from "@mui/material/Box";

export default function LocaleSettingsPage() {
  const { t } = useTranslation('pages');
  const { supportedLocales, userPreference, currentLocale, isLoading, updatePreference, isUpdating, error } = useLocale();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Locale Settings" description="Customize language and formats" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Language</CardTitle>
            <LanguageIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, textTransform: 'uppercase' }}>{currentLocale}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Time Format</CardTitle>
            <AccessTimeIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{userPreference?.time_format || "12h"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Timezone</CardTitle>
            <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.125rem', fontWeight: 700, color: 'purple.600' }}>{userPreference?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Language</CardTitle><CardDescription>Choose your preferred language</CardDescription></CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'grid', gap: 1 }}>
            <Label>Locale</Label>
            <Select value={currentLocale} onValueChange={(v) => updatePreference({ locale_code: v })} disabled={isUpdating}>
              <SelectTrigger><SelectValue placeholder="Select locale" /></SelectTrigger>
              <SelectContent>
                {supportedLocales.map((l) => (<SelectItem key={l.id} value={l.locale_code}>{l.locale_name}</SelectItem>))}
                {supportedLocales.length === 0 && <SelectItem value="en">English</SelectItem>}
              </SelectContent>
            </Select>
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Date & Time</CardTitle><CardDescription>Configure date and time formats</CardDescription></CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'grid', gap: 1 }}>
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
          </Box>
          <Box sx={{ display: 'grid', gap: 1 }}>
            <Label>Time Format</Label>
            <Select value={userPreference?.time_format || "12h"} onValueChange={(v) => updatePreference({ time_format: v as '12h' | '24h' })} disabled={isUpdating}>
              <SelectTrigger><SelectValue placeholder="Time format" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="12h">12-hour (3:30 PM)</SelectItem>
                <SelectItem value="24h">24-hour (15:30)</SelectItem>
              </SelectContent>
            </Select>
          </Box>
          <Box sx={{ display: 'grid', gap: 1 }}>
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
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
