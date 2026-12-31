/**
 * Feature Flags Manager
 * Platform Console - Toggle feature flags
 */


import CircularProgress from "@mui/material/CircularProgress";
import FlagIcon from "@mui/icons-material/Flag";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { featureFlags } from "@/lib/featureFlags";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import Typography from "@mui/material/Typography";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/useToast";
import { Badge } from "@/components/ui/badge";
import Box from "@mui/material/Box";
import { ErrorState } from "@/components/shared/ErrorState";

const SECTION_TITLE = { fontWeight: 600, lineHeight: 1.4, m: 0 } as const;

export default function FeatureFlagsManager() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: flags, isLoading, error, refetch } = useQuery({
    queryKey: ["platform-feature-flags"],
    queryFn: () => featureFlags.getAll(),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ key, value }: { key: string; value: boolean }) =>
      featureFlags.toggle(key, value),
    onSuccess: () => {
      toast({
        title: "Feature flag updated",
        description: "The feature flag has been toggled successfully",
      });
      void queryClient.invalidateQueries({ queryKey: ["platform-feature-flags"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: `Failed to toggle feature flag: ${error}`,
        variant: "destructive",
      });
    },
  });

  const getPhase = (key: string): string => {
    const phase1 = ["per_schema_isolation", "entitlements_v1", "otp_signup", "platform_console", "networks_flow", "payments_skeleton", "consents_enforcement"];
    const phase2 = ["payments_webhooks", "offline_packs"];
    const phase3 = ["analytics_kpis", "multilingual_packs"];

    if (phase1.includes(key)) return "Phase 1";
    if (phase2.includes(key)) return "Phase 2";
    if (phase3.includes(key)) return "Phase 3";
    return "Unknown";
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} />
      </Box>
    );
  }

  if (error) {
    return (
      <ErrorState
        error={error}
        title="Feature flags unavailable"
        message="The feature flag inventory could not be loaded. No flags have been changed."
        retry={() => { void refetch(); }}
      />
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Feature Flags</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>Manage platform feature toggles</Box>
      </div>

      <Card>
        <CardHeader>
          <Typography variant="h6" component="h2" sx={SECTION_TITLE}>All Feature Flags</Typography>
          <CardDescription>
            Toggle features on or off across the platform. Changes take effect immediately.
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {flags?.length === 0 && (
            <Box sx={{ color: 'text.secondary', py: 2, textAlign: 'center' }}>
              No feature flags configured.
            </Box>
          )}
          {flags?.map((flag) => {
            const isEnabled = typeof flag.value === "boolean"
              ? flag.value
              : Boolean(flag.value);

            return (
              <Box
                key={flag.key} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Label htmlFor={flag.key} sx={{ fontSize: '1rem', fontWeight: 500 }}>
                      {flag.key}
                    </Label>
                    <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                      {getPhase(flag.key)}
                    </Badge>
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{flag.description}</Box>
                </Box>
                <Switch
                  id={flag.key}
                  checked={isEnabled}
                  onCheckedChange={(checked) =>
                    toggleMutation.mutate({ key: flag.key, value: checked })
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
          <Typography variant="h6" component="h2" sx={SECTION_TITLE}>
            <FlagIcon aria-hidden sx={{ display: 'inline', height: 20, width: 20, mr: 1 }} />
            About Feature Flags
          </Typography>
        </CardHeader>
        <CardContent sx={{ fontSize: '0.875rem', color: 'text.secondary', display: 'flex', flexDirection: 'column', gap: 1 }}>
          <p>
            Feature flags allow you to enable or disable features across the platform without deploying new code.
          </p>
          <p>
            <strong>Phase 1</strong> features are core infrastructure (tenant isolation, auth, entitlements, platform console).
          </p>
          <p>
            <strong>Phase 2</strong> features add payment webhooks and offline capabilities.
          </p>
          <p>
            <strong>Phase 3</strong> features include advanced analytics and multilingual support.
          </p>
          <Box component="p" sx={{ color: 'warning.dark', fontWeight: 500 }}>
            ⚠️ Changes take effect immediately. Use caution in production.
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
