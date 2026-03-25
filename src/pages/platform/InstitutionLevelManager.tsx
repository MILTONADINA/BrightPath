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
import Box from "@mui/material/Box";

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
    icon: <SchoolIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />,
  },
  {
    key: "secondary",
    name: "Secondary Schools",
    description: "High schools (Forms 1-4/6), exam-focused with boarding options",
    icon: <BusinessIcon sx={{ height: 20, width: 20, color: 'success.main' }} />,
  },
  {
    key: "tertiary",
    name: "Tertiary / University",
    description: "Universities and colleges with GPA-based systems, course registration",
    icon: <AccountBalanceIcon sx={{ height: 20, width: 20, color: 'secondary.main' }} />,
  },
  {
    key: "tvet",
    name: "TVET Institutions",
    description: "Technical and vocational training with competency-based assessment",
    icon: <EngineeringIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />,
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
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite' }} />
        </Box>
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
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Institution Levels</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Control which institution types are available for new signups
          </Box>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Available Institution Types</CardTitle>
            <CardDescription>
              Toggle institution levels on or off. Disabled levels will not appear in signup.
              Existing tenants are not affected.
            </CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {INSTITUTION_LEVELS.map((level) => {
              const isEnabled = settings?.[level.key] ?? true;
              const count = tenantCounts?.[level.key] || 0;

              return (
                <Box
                  key={level.key} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2 }}>
                    <Box sx={{ p: 1, bgcolor: 'action.hover', borderRadius: '8px' }}>
                      {level.icon}
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Label htmlFor={level.key} sx={{ fontSize: '1rem', fontWeight: 500 }}>
                          {level.name}
                        </Label>
                        <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                          {count} active
                        </Badge>
                        {isEnabled ? (
                          <Badge sx={{ fontSize: '0.75rem', bgcolor: 'success.light', color: 'success.main' }}>Live</Badge>
                        ) : (
                          <Badge variant="secondary" sx={{ fontSize: '0.75rem' }}>Disabled</Badge>
                        )}
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{level.description}</Box>
                    </Box>
                  </Box>
                  <Switch
                    id={level.key}
                    checked={isEnabled}
                    onCheckedChange={(checked) =>
                      toggleMutation.mutate({ level: level.key, enabled: checked })
                    }
                    disabled={toggleMutation.isPending}
                  />
                </Box>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>How It Works</CardTitle>
          </CardHeader>
          <CardContent sx={{ fontSize: '0.875rem', color: 'text.secondary', display: 'flex', flexDirection: 'column', gap: 1 }}>
            <p>
              <strong>Enabled levels</strong> appear in the signup flow when new schools register.
            </p>
            <p>
              <strong>Disabled levels</strong> are hidden from signup but existing tenants continue to operate normally.
            </p>
            <Box component="p" sx={{ color: 'warning.dark', fontWeight: 500 }}>
              ⚠️ Disabling a level does not affect existing tenants of that type.
            </Box>
          </CardContent>
        </Card>
      </Box>
    </DashboardLayout>
  );
}
