import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import Box from "@mui/material/Box";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import PhoneIcon from "@mui/icons-material/Phone";
import PublicIcon from "@mui/icons-material/Public";
import { Badge } from "@/components/ui/badge";
import { useCountryPreset } from "@/hooks/useCountryPreset";

interface CountrySettingsCardProps {
  tenantId: string;
}

export function CountrySettingsCard({ tenantId }: CountrySettingsCardProps) {
  const { preset, isLoading } = useCountryPreset(tenantId);

  if (isLoading || !preset) {
    return null;
  }

  const currency = preset.currency as { code: string; symbol: string; [key: string]: unknown };
  const formats = preset.formats as { phone?: { mask?: string }; date?: string; time?: string; [key: string]: unknown };
  const education = preset.education as { 
    levels?: Array<{ name: string; [key: string]: unknown }>; 
    examBoards?: string[];
    gradeScales?: Array<{ grade: string; min: number; max: number; [key: string]: unknown }>;
    [key: string]: unknown;
  };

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
              {currency.code} ({currency.symbol})
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', fontWeight: 500 }}>
              <PhoneIcon sx={{ height: 16, width: 16 }} />
              Phone Format
            </Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', fontFamily: 'monospace' }}>
              {formats.phone?.mask || 'Not configured'}
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', fontWeight: 500 }}>
              <CalendarTodayIcon sx={{ height: 16, width: 16 }} />
              Date Format
            </Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              {formats.date || 'DD/MM/YYYY'}
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Time Format</Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              {formats.time || '24h'}
            </Box>
          </Box>
        </Box>

        <Box sx={{ pt: 2, borderTop: 1, borderColor: 'divider' }}>
          <Box component="h4" sx={{ fontSize: '0.875rem', fontWeight: 500, mb: 1 }}>Education System</Box>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            {education.levels?.slice(0, 3).map((level) => (
              <Badge key={level.name || `level-${Math.random()}`} variant="outline">
                {level.name}
              </Badge>
            ))}
          </Box>
          {education.examBoards && (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 1 }}>
              Exam Boards: {education.examBoards.join(', ')}
            </Box>
          )}
        </Box>

        <Box sx={{ pt: 2, borderTop: 1, borderColor: 'divider' }}>
          <Box component="h4" sx={{ fontSize: '0.875rem', fontWeight: 500, mb: 1 }}>Grading Scale</Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }, gap: 1 }}>
            {education.gradeScales?.slice(0, 6).map((scale) => (
              <Box key={scale.grade || `scale-${Math.random()}`} sx={{ textAlign: 'center', p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                <Box sx={{ fontWeight: 'bold' }}>{scale.grade}</Box>
                <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  {scale.min}-{scale.max}
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
