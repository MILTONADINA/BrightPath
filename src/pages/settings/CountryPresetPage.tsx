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
import Box from "@mui/material/Box";

export default function CountryPresetPage() {
  const { t } = useTranslation('pages');
  const { profile, error: authError } = useAuth();
  const { preset, isLoading, formatCurrency, formatDate, error } = useCountryPreset(profile?.tenant_id);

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
  const gradeScales = preset?.education?.gradeScales || [];
  const educationLevels = preset?.education?.levels || [];
  const examBoards = preset?.education?.examBoards || [];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Country Settings" description="Region-specific configuration" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Country</CardTitle>
            <PublicIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.25rem', fontWeight: 700 }}>{preset?.name || "Not Set"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Currency</CardTitle>
            <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'green.600' }}>{preset?.currency || "-"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Date Format</CardTitle>
            <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.125rem', fontWeight: 700, color: 'purple.600' }}>{preset?.formats?.date || "Default"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Exam Boards</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'orange.600' }}>{examBoards.length}</Box></CardContent>
        </Card>
      </Box>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader><CardTitle>Format Examples</CardTitle><CardDescription>How data is displayed</CardDescription></CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>Currency Format</Box>
              <Box component="span" sx={{ fontWeight: 500 }}>{formatCurrency(1234.56)}</Box>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>Date Format</Box>
              <Box component="span" sx={{ fontWeight: 500 }}>{formatDate(new Date())}</Box>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1 }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>Phone Format</Box>
              <Box component="span" sx={{ fontWeight: 500 }}>{preset?.formats?.phone?.mask || "Default"}</Box>
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Education System</CardTitle><CardDescription>Grade scales and levels</CardDescription></CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>Grade Scales</Box>
              <Box component="span" sx={{ fontWeight: 500 }}>{gradeScales.length} configured</Box>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>Education Levels</Box>
              <Box component="span" sx={{ fontWeight: 500 }}>{educationLevels.length} levels</Box>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1 }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>Exam Boards</Box>
              <Box component="span" sx={{ fontWeight: 500 }}>{examBoards.length} boards</Box>
            </Box>
          </CardContent>
        </Card>
      </Box>

      {!preset && (
        <Card>
          <CardContent sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
            <PublicIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
            <p>No country preset configured</p>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
