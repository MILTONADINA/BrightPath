import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Globe, DollarSign, Calendar, Phone } from "lucide-react";
import { useCountryPreset } from "@/hooks/useCountryPreset";

interface CountrySettingsCardProps {
  tenantId: string;
}

export function CountrySettingsCard({ tenantId }: CountrySettingsCardProps) {
  const { preset, isLoading } = useCountryPreset(tenantId);

  if (isLoading || !preset) {
    return null;
  }

  const currency = preset.currency as any;
  const formats = preset.formats as any;
  const education = preset.education as any;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Globe className="h-5 w-5" />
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
              <DollarSign className="h-4 w-4" />
              Currency
            </div>
            <p className="text-sm text-muted-foreground">
              {currency.code} ({currency.symbol})
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Phone className="h-4 w-4" />
              Phone Format
            </div>
            <p className="text-sm text-muted-foreground font-mono">
              {formats.phone?.mask || 'Not configured'}
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Calendar className="h-4 w-4" />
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
            {education.levels?.slice(0, 3).map((level: any, index: number) => (
              <Badge key={index} variant="outline">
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
            {education.gradeScales?.slice(0, 6).map((scale: any, index: number) => (
              <div key={index} className="text-center p-2 border rounded-md">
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
