/**
 * Feature Flags Manager
 * Platform Console - Toggle feature flags
 */

import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import FlagIcon from "@mui/icons-material/Flag";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { featureFlags } from "@/lib/featureFlags";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";

export default function FeatureFlagsManager() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: flags, isLoading } = useQuery({
    queryKey: ["platform-feature-flags"],
    queryFn: () => featureFlags.getAll(),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ key, value }: { key: string; value: boolean }) =>
      featureFlags.toggle(key, value),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["platform-feature-flags"] });
      toast({
        title: "Feature flag updated",
        description: "The feature flag has been toggled successfully",
      });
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
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Feature Flags</h1>
        <p className="text-muted-foreground">Manage platform feature toggles</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Feature Flags</CardTitle>
          <CardDescription>
            Toggle features on or off across the platform. Changes take effect immediately.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {flags?.map((flag) => {
            const isEnabled = typeof flag.value === "boolean"
              ? flag.value
              : Boolean(flag.value);

            return (
              <div
                key={flag.key}
                className="flex items-center justify-between p-4 border rounded-lg"
              >
                <div className="flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <Label htmlFor={flag.key} className="text-base font-medium">
                      {flag.key}
                    </Label>
                    <Badge variant="outline" className="text-xs">
                      {getPhase(flag.key)}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{flag.description}</p>
                </div>
                <Switch
                  id={flag.key}
                  checked={isEnabled}
                  onCheckedChange={(checked) =>
                    toggleMutation.mutate({ key: flag.key, value: checked })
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
          <CardTitle>
            <FlagIcon className="inline h-5 w-5 mr-2" />
            About Feature Flags
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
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
          <p className="text-amber-600 font-medium">
            ⚠️ Changes take effect immediately. Use caution in production.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
