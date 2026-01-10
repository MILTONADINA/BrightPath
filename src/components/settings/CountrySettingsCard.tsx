import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
        <CardTitle className="flex items-center gap-2">
          <PublicIcon className="h-5 w-5" />
          Country-Specific Settings
        </CardTitle>
        <CardDescription>
          Your school is configured for {preset.name}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <AttachMoneyIcon className="h-4 w-4" />
              Currency
            </div>
            <p className="text-sm text-muted-foreground">
              {currency.code} ({currency.symbol})
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <PhoneIcon className="h-4 w-4" />
              Phone Format
            </div>
            <p className="text-sm text-muted-foreground font-mono">
              {formats.phone?.mask || 'Not configured'}
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <CalendarTodayIcon className="h-4 w-4" />
              Date Format
            </div>
            <p className="text-sm text-muted-foreground">
              {formats.date || 'DD/MM/YYYY'}
            </p>
          </div>

          <div className="space-y-2">
            <div className="text-sm font-medium">Time Format</div>
            <p className="text-sm text-muted-foreground">
              {formats.time || '24h'}
            </p>
          </div>
        </div>

        <div className="pt-4 border-t">
          <h4 className="text-sm font-medium mb-2">Education System</h4>
          <div className="flex flex-wrap gap-2">
            {education.levels?.slice(0, 3).map((level) => (
              <Badge key={level.name || `level-${Math.random()}`} variant="outline">
                {level.name}
              </Badge>
            ))}
          </div>
          {education.examBoards && (
            <p className="text-sm text-muted-foreground mt-2">
              Exam Boards: {education.examBoards.join(', ')}
            </p>
          )}
        </div>

        <div className="pt-4 border-t">
          <h4 className="text-sm font-medium mb-2">Grading Scale</h4>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {education.gradeScales?.slice(0, 6).map((scale) => (
              <div key={scale.grade || `scale-${Math.random()}`} className="text-center p-2 border rounded-md">
                <div className="font-bold">{scale.grade}</div>
                <div className="text-xs text-muted-foreground">
                  {scale.min}-{scale.max}
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
