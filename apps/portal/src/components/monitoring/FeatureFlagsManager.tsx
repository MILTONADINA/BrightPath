import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import FlagIcon from "@mui/icons-material/Flag";
import { Switch } from "@/components/ui/switch";
import { useTenantFeatureFlags } from "@/hooks/useTenantFeatureFlags";
import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";

export const FeatureFlagsManager = ({ tenantId }: { tenantId?: string }) => {
  const { flags, isLoading, error, refetch, toggleFlag } = useTenantFeatureFlags(tenantId);

  if (isLoading) {
    return <Box role="status">Loading feature flags...</Box>;
  }
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load feature flags"
        retry={() => void refetch()}
      />
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <FlagIcon sx={{ height: 20, width: 20 }} />
          Feature Flags
        </CardTitle>
        <CardDescription>Control feature availability and rollouts</CardDescription>
      </CardHeader>
      <CardContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {flags?.map((flag) => (
            <Box
              key={flag.id}
              sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: 1, borderColor: 'divider', pb: 2, '&:last-child': { borderBottom: 0 } }}
            >
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{flag.feature_key}</Box>
                {flag.rollout_percentage !== undefined && flag.rollout_percentage !== null && (
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    Rollout: {flag.rollout_percentage}%
                  </Box>
                )}
              </Box>
              <Switch
                checked={flag.is_enabled}
                onCheckedChange={(checked) =>
                  toggleFlag({ id: flag.id, is_enabled: checked })
                }
              />
            </Box>
          ))}
          {(!flags || flags.length === 0) && (
            <Box sx={{ textAlign: 'center', color: 'text.secondary', py: 4 }}>
              <FlagIcon sx={{ height: 32, width: 32, mx: 'auto', mb: 1 }} />
              <Box component="p">No feature flags configured</Box>
            </Box>
          )}
        </Box>
      </CardContent>
    </Card>
  );
};
