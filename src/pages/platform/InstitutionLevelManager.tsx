/**
 * Institution Level Configuration
 * Platform Console - Control which institution levels are available
 * Allows owner to enable/disable primary, secondary, tertiary, TVET
 */

import CircularProgress from "@mui/material/CircularProgress";
import { ErrorState } from "@/components/shared/ErrorState";
import SchoolIcon from "@mui/icons-material/School";
import BusinessIcon from "@mui/icons-material/Business";
import AccountBalanceIcon from "@mui/icons-material/AccountBalance";
import EngineeringIcon from "@mui/icons-material/Engineering";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/useToast";
import { Badge } from "@/components/ui/badge";
import { DashboardLayout } from "@/components/DashboardLayout";
import {
  usePlatformSettingsValue,
  useSavePlatformSettingsValue,
} from "@/hooks/usePlatformSettings";
import { useTenantCountsByLevel } from "@/hooks/usePlatformSettings";
import { useTranslation } from "react-i18next";

interface InstitutionLevel {
  key: string;
  name: string;
  description: string;
  icon: React.ReactNode;
  enabled: boolean;
}

const INSTITUTION_LEVELS: Omit<InstitutionLevel, "enabled">[] = [
  {
    key: "primary",
    name: "Primary Schools",
    description: "Elementary schools (Grades 1-8), focus on foundational education",
    icon: <SchoolIcon className="h-5 w-5 text-blue-500" />,
  },
  {
    key: "secondary",
    name: "Secondary Schools",
    description: "High schools (Forms 1-4/6), exam-focused with boarding options",
    icon: <BusinessIcon className="h-5 w-5 text-green-500" />,
  },
  {
    key: "tertiary",
    name: "Tertiary / University",
    description: "Universities and colleges with GPA-based systems, course registration",
    icon: <AccountBalanceIcon className="h-5 w-5 text-purple-500" />,
  },
  {
    key: "tvet",
    name: "TVET Institutions",
    description: "Technical and vocational training with competency-based assessment",
    icon: <EngineeringIcon className="h-5 w-5 text-orange-500" />,
  },
];

const DEFAULT_LEVELS = { primary: true, secondary: true, tertiary: true, tvet: true };

export default function InstitutionLevelManager() {
  const { t } = useTranslation('pages');
  const { toast, error: toastError } = useToast();

  // Use hooks instead of inline Supabase calls
  const { data: settings, isLoading, error: settingsError } = usePlatformSettingsValue<Record<string, boolean>>("institution_levels_enabled");
  const saveMutation = useSavePlatformSettingsValue();
  const { data: tenantCounts, error: tenantCountsError } = useTenantCountsByLevel();

  const enabledSettings = settings || DEFAULT_LEVELS;

  const handleToggle = (level: string, enabled: boolean) => {
    const newSettings = { ...enabledSettings, [level]: enabled };
    saveMutation.mutate({
      key: "institution_levels_enabled",
      value: newSettings,
    }, {
      onSuccess: () => {
        toast({
          title: `${level} ${enabled ? "enabled" : "disabled"}`,
          description: `New tenants ${enabled ? "can now" : "cannot"} select ${level} as their institution type.`,
        });
      },
      onError: (error) => {
        toast({
          title: "Error",
          description: `Failed to update setting: ${error}`,
          variant: "destructive",
        });
      },
    });
  };


  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <CircularProgress className="h-8 w-8 animate-spin" />
        </div>
      </DashboardLayout>
    );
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
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Institution Levels</h1>
          <p className="text-muted-foreground">
            Control which institution types are available for new signups
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Available Institution Types</CardTitle>
            <CardDescription>
              Toggle institution levels on or off. Disabled levels will not appear in signup.
              Existing tenants are not affected.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {INSTITUTION_LEVELS.map((level) => {
              const isEnabled = settings?.[level.key] ?? true;
              const count = tenantCounts?.[level.key] || 0;

              return (
                <div
                  key={level.key}
                  className="flex items-center justify-between p-4 border rounded-lg"
                >
                  <div className="flex items-start gap-4">
                    <div className="p-2 bg-muted rounded-lg">
                      {level.icon}
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Label htmlFor={level.key} className="text-base font-medium">
                          {level.name}
                        </Label>
                        <Badge variant="outline" className="text-xs">
                          {count} active
                        </Badge>
                        {isEnabled ? (
                          <Badge className="text-xs bg-green-100 text-green-800">Live</Badge>
                        ) : (
                          <Badge variant="secondary" className="text-xs">Disabled</Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">{level.description}</p>
                    </div>
                  </div>
                  <Switch
                    id={level.key}
                    checked={isEnabled}
                    onCheckedChange={(checked) =>
                      toggleMutation.mutate({ level: level.key, enabled: checked })
                    }
                    disabled={toggleMutation.isPending}
                  />
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>How It Works</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>
              <strong>Enabled levels</strong> appear in the signup flow when new schools register.
            </p>
            <p>
              <strong>Disabled levels</strong> are hidden from signup but existing tenants continue to operate normally.
            </p>
            <p className="text-amber-600 font-medium">
              ⚠️ Disabling a level does not affect existing tenants of that type.
            </p>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
