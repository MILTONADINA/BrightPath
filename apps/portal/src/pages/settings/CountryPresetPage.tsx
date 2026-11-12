/**
 * Country Preset Page
 *
 * The legacy country preset is inventory, not an evidenced country profile
 * (feature 11, Assumptions). The selected profile card is shown first and is
 * the authority for phone, address and name rules; the preset's phone mask is
 * no longer displayed because no national phone pattern may drive input
 * (FR-004).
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
import Alert from "@mui/material/Alert";
import { CountryProfileCard } from "@/features/country-profiles/CountryProfileCard";

import Box from "@mui/material/Box";

export default function CountryPresetPage() {

  const { profile, } = useAuth();
  const { preset, isLoading, formatCurrency, formatDate, error, reload } = useCountryPreset(profile?.tenant_id);

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }

  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
        retry={() => void reload()}
      />
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Country Settings" description="Region-specific configuration" />

      <CountryProfileCard />

      <Alert severity="info">
        The values below come from an older country preset. They are shown for reference and do not decide which phone numbers, addresses or names are accepted.
      </Alert>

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
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Grading System</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'orange.600' }}>{preset?.grading_system || "Not specified"}</Box></CardContent>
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
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1 }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>Date Format</Box>
              <Box component="span" sx={{ fontWeight: 500 }}>{formatDate(new Date())}</Box>
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Regional Configuration</CardTitle><CardDescription>Fields owned by the country preset contract</CardDescription></CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>Language</Box>
              <Box component="span" sx={{ fontWeight: 500 }}>{preset?.language || "Not specified"}</Box>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>Time zone</Box>
              <Box component="span" sx={{ fontWeight: 500 }}>{preset?.timezone || "Not specified"}</Box>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1 }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>Grading System</Box>
              <Box component="span" sx={{ fontWeight: 500 }}>{preset?.grading_system || "Not specified"}</Box>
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
