import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import FlagIcon from "@mui/icons-material/Flag";
import { Switch } from "@/components/ui/switch";
import { useTenantFeatureFlags } from "@/hooks/useTenantFeatureFlags";

export const FeatureFlagsManager = ({ tenantId }: { tenantId?: string }) => {
  const { flags, isLoading, toggleFlag } = useTenantFeatureFlags(tenantId);

  if (isLoading) {
    return <div>Loading feature flags...</div>;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FlagIcon className="h-5 w-5" />
          Feature Flags
        </CardTitle>
        <CardDescription>Control feature availability and rollouts</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {flags?.map((flag) => (
            <div
              key={flag.id}
              className="flex items-center justify-between border-b pb-4 last:border-0"
            >
              <div className="space-y-1">
                <p className="text-sm font-medium">{flag.feature_key}</p>
                {flag.rollout_percentage !== undefined && flag.rollout_percentage !== null && (
                  <p className="text-xs text-muted-foreground">
                    Rollout: {flag.rollout_percentage}%
                  </p>
                )}
              </div>
              <Switch
                checked={flag.is_enabled}
                onCheckedChange={(checked) =>
                  toggleFlag({ id: flag.id, is_enabled: checked })
                }
              />
            </div>
          ))}
          {!flags || flags.length === 0 && (
            <div className="text-center text-muted-foreground py-8">
              <FlagIcon className="h-8 w-8 mx-auto mb-2" />
              <p>No feature flags configured</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
