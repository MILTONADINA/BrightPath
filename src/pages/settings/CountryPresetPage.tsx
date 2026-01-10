/**
 * Country Preset Page
 * View country-specific configuration presets
 */

import PublicIcon from "@mui/icons-material/Public";
import { ErrorState } from "@/components/shared/ErrorState";
import SchoolIcon from "@mui/icons-material/School";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useCountryPreset } from "@/hooks/useCountryPreset";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "react-i18next";

export default function CountryPresetPage() {
  const { t } = useTranslation('pages');
  const { profile, error: authError } = useAuth();
  const { preset, isLoading, formatCurrency, formatDate, error } = useCountryPreset(profile?.tenant_id);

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
  const gradeScales = preset?.education?.gradeScales || [];
  const educationLevels = preset?.education?.levels || [];
  const examBoards = preset?.education?.examBoards || [];

  return (
    <div className="space-y-6">
      <PageHeader title="Country Settings" description="Region-specific configuration" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Country</CardTitle>
            <PublicIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-xl font-bold">{preset?.name || "Not Set"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Currency</CardTitle>
            <AttachMoneyIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-xl font-bold text-green-600">{preset?.currency || "-"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Date Format</CardTitle>
            <CalendarTodayIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-lg font-bold text-purple-600">{preset?.formats?.date || "Default"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Exam Boards</CardTitle>
            <SchoolIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-xl font-bold text-orange-600">{examBoards.length}</div></CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Format Examples</CardTitle><CardDescription>How data is displayed</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between py-2 border-b">
              <span className="text-muted-foreground">Currency Format</span>
              <span className="font-medium">{formatCurrency(1234.56)}</span>
            </div>
            <div className="flex justify-between py-2 border-b">
              <span className="text-muted-foreground">Date Format</span>
              <span className="font-medium">{formatDate(new Date())}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">Phone Format</span>
              <span className="font-medium">{preset?.formats?.phone?.mask || "Default"}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Education System</CardTitle><CardDescription>Grade scales and levels</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between py-2 border-b">
              <span className="text-muted-foreground">Grade Scales</span>
              <span className="font-medium">{gradeScales.length} configured</span>
            </div>
            <div className="flex justify-between py-2 border-b">
              <span className="text-muted-foreground">Education Levels</span>
              <span className="font-medium">{educationLevels.length} levels</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">Exam Boards</span>
              <span className="font-medium">{examBoards.length} boards</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {!preset && (
        <Card>
          <CardContent className="text-center py-12 text-muted-foreground">
            <PublicIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
            <p>No country preset configured</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
