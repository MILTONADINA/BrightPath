import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import Box from "@mui/material/Box";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import PublicIcon from "@mui/icons-material/Public";
import { useCountryPreset } from "@/hooks/useCountryPreset";
import { ErrorState } from "@/components/shared/ErrorState";

interface CountrySettingsCardProps {
  tenantId: string;
}

export function CountrySettingsCard({ tenantId }: CountrySettingsCardProps) {
  const { preset, isLoading, error, refetch } = useCountryPreset(tenantId);

  if (isLoading) {
    return null;
  }
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Country settings unavailable"
        message="BrightPath could not verify this tenant's country preset."
        retry={() => void refetch()}
      />
    );
  }
  if (!preset) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <PublicIcon sx={{ height: 20, width: 20 }} />
          Country-Specific Settings
        </CardTitle>
        <CardDescription>
          Your school is configured for {preset.name}
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(2, 1fr)' }, gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', fontWeight: 500 }}>
              <AttachMoneyIcon sx={{ height: 16, width: 16 }} />
              Currency
            </Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              {preset.currency}
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', fontWeight: 500 }}>
              <CalendarTodayIcon sx={{ height: 16, width: 16 }} />
              Date Format
            </Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              {preset.formats.date}
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', fontWeight: 500 }}>
              <PublicIcon sx={{ height: 16, width: 16 }} />
              Time Zone
            </Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              {preset.timezone}
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Grading System</Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              {preset.grading_system || 'Not specified'}
            </Box>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
