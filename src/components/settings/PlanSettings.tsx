import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { useUsageTracking, type UsageData } from "@/hooks/useUsageTracking";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import {
  Package,
  Calendar,
  Users,
  MessageSquare,
  HardDrive,
  Zap,
  TrendingUp,
  Check,
  X
} from "lucide-react";
import { useState } from "react";
import { UpgradeRequestDialog } from "./UpgradeRequestDialog";

export function PlanSettings() {
  const { profile } = useAuth();
  const [isUpgradeDialogOpen, setIsUpgradeDialogOpen] = useState(false);

  const { currentUsage: usage } = useUsageTracking();
  const typedUsage = usage as UsageData | null | undefined;

  // Fetch current plan instance
  const { data: planInstance, isLoading: planLoading } = useQuery({
    queryKey: ["current-plan", profile?.tenant_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("plan_instances")
        .select("*, template:plan_templates(*)")
        .eq("tenant_id", profile?.tenant_id || '')
        .eq("status", "active")
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        throw new Error('No active plan found for this tenant.');
      }
      return data;
    },
    enabled: !!profile?.tenant_id,
  });

  if (planLoading) {
    return <div>Loading plan information...</div>;
  }

  type TemplateSnapshot = {
    name?: string;
    features?: Record<string, unknown>;
    parameters?: Record<string, unknown>;
  };

  const templateSnapshot = planInstance?.template_snapshot as TemplateSnapshot | null;
  const features = (templateSnapshot?.features || {}) as Record<string, unknown>;
  const parameters = (templateSnapshot?.parameters || {}) as Record<string, unknown>;

  type TemplateParams = {
    max_seats?: number | string;
    sms_quota?: number | string;
    whatsapp_quota?: number | string;
    storage_gb?: number | string;
    api_calls?: number | string;
  };

  const p = parameters as TemplateParams;
  const paramNumber = (key: keyof TemplateParams) => {
    const v = p[key];
    if (typeof v === "number") return v;
    if (typeof v === "string") {
      const n = parseFloat(v);
      return isNaN(n) ? 0 : n;
    }
    return 0;
  };
  const getUsagePercentage = (used: number, limit: number) => {
    if (!limit || limit === 0) return 0;
    return Math.min((used / limit) * 100, 100);
  };

  const getUsageColor = (percentage: number) => {
    if (percentage >= 90) return "text-destructive";
    if (percentage >= 75) return "text-warning";
    return "text-success";
  };

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Current Plan Card */}
      <Card>
        <CardHeader className="p-4 md:p-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 md:h-10 md:w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Package className="h-4 w-4 md:h-5 md:w-5 text-primary" />
              </div>
              <div>
                <CardTitle className="text-lg md:text-xl">{planInstance?.template?.name || "Free Plan"}</CardTitle>
                <CardDescription className="text-xs md:text-sm">Your current subscription plan</CardDescription>
              </div>
            </div>
            <Button onClick={() => setIsUpgradeDialogOpen(true)} className="w-full sm:w-auto h-10 md:h-9">
              <TrendingUp className="mr-2 h-3 w-3 md:h-4 md:w-4" />
              <span className="text-sm">Request Upgrade</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 md:space-y-6 p-4 md:p-6">
          {/* Plan Info */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1">
              <div className="text-sm text-muted-foreground">Status</div>
              <Badge variant={planInstance?.status === "active" ? "default" : "secondary"}>
                {planInstance?.status || "active"}
              </Badge>
            </div>
            <div className="space-y-1">
              <div className="text-sm text-muted-foreground">Billing Cycle</div>
              <div className="font-medium capitalize">{planInstance?.cadence || "monthly"}</div>
            </div>
            <div className="space-y-1">
              <div className="text-sm text-muted-foreground">Renewal Date</div>
              <div className="font-medium flex items-center gap-1">
                <Calendar className="h-4 w-4" />
                {planInstance?.end_date
                  ? new Date(planInstance.end_date).toLocaleDateString()
                  : "No end date"}
              </div>
            </div>
          </div>

          <Separator />

          {/* Pricing */}
          <div className="space-y-2">
            <div className="text-sm text-muted-foreground">Current Price</div>
            <div className="text-3xl font-bold">
              KES {Number(planInstance?.monthly_price || 0).toLocaleString()}
              <span className="text-base font-normal text-muted-foreground">/month</span>
            </div>
            {planInstance?.cadence === "annual" && planInstance?.annual_price && (
              <div className="text-sm text-green-600">
                or KES {Number(planInstance.annual_price).toLocaleString()}/year (save 15%)
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Usage Card */}
      <Card>
        <CardHeader>
          <CardTitle>Usage & Limits</CardTitle>
          <CardDescription>Monitor your resource consumption</CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Seats */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-muted-foreground" />
                <span>Student Seats</span>
              </div>
               <span className={getUsageColor(getUsagePercentage(Number(usage?.seats_used) || 0, Number(p.max_seats || 0)))}>
                <span>{String(Number(typedUsage?.seats_used) || 0)} / {String(Number(p.max_seats || 0))}</span>
              </span>
            </div>
            <Progress value={getUsagePercentage(Number(usage?.seats_used) || 0, Number(p.max_seats || 0))} />
          </div>

          {/* SMS */}
          {paramNumber('sms_quota') > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-muted-foreground" />
                  <span>SMS Messages</span>
                </div>
                <span className={getUsageColor(getUsagePercentage(Number(usage?.sms_sent) || 0, Number(p.sms_quota || 0)))}>
                  <span>{String(Number(typedUsage?.sms_sent) || 0)} / {String(Number(p.sms_quota || 0))}</span>
                </span>
              </div>
              <Progress value={getUsagePercentage(Number(usage?.sms_sent) || 0, Number(p.sms_quota || 0))} />
            </div>
          )}

          {/* WhatsApp */}
          {paramNumber('whatsapp_quota') > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-muted-foreground" />
                  <span>WhatsApp Messages</span>
                </div>
                <span className={getUsageColor(getUsagePercentage(Number(usage?.whatsapp_sent) || 0, Number(p.whatsapp_quota || 0)))}>
                  <span>{String(Number(typedUsage?.whatsapp_sent) || 0)} / {String(Number(p.whatsapp_quota || 0))}</span>
                </span>
              </div>
              <Progress value={getUsagePercentage(Number(usage?.whatsapp_sent) || 0, Number(p.whatsapp_quota || 0))} />
            </div>
          )}

          {/* Storage */}
          {paramNumber('storage_gb') > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <HardDrive className="h-4 w-4 text-muted-foreground" />
                  <span>Storage</span>
                </div>
                <span className={getUsageColor(getUsagePercentage((Number(typedUsage?.storage_used_mb) || 0) / 1024, Number(p.storage_gb || 0)))}>
                  {((Number(typedUsage?.storage_used_mb) || 0) / 1024).toFixed(2)} GB / {Number(p.storage_gb || 0)} GB
                </span>
              </div>
              <Progress value={getUsagePercentage((Number(typedUsage?.storage_used_mb) || 0) / 1024, Number(p.storage_gb || 0))} />
            </div>
          )}

          {/* API Calls */}
          {paramNumber('api_calls') > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <Zap className="h-4 w-4 text-muted-foreground" />
                  <span>API Calls</span>
                </div>
                <span className={getUsageColor(getUsagePercentage(Number(usage?.api_calls) || 0, Number(p.api_calls || 0)))}>
                  {Number(typedUsage?.api_calls) || 0} / {(Number(p.api_calls || 0) || 0).toLocaleString()}
                </span>
              </div>
              <Progress value={getUsagePercentage(Number(usage?.api_calls) || 0, Number(p.api_calls || 0))} />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Features Card */}
      <Card>
        <CardHeader>
          <CardTitle>Plan Features</CardTitle>
          <CardDescription>Enabled capabilities for your plan</CardDescription>
        </CardHeader>

        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            {Object.entries(features).map(([key, enabled]) => {
              const enabledBool = Boolean(enabled as unknown as boolean);
              return (
                <div key={key} className="flex items-center gap-2">
                  {enabledBool ? (
                    <Check className="h-4 w-4 text-green-600" />
                  ) : (
                    <X className="h-4 w-4 text-muted-foreground" />
                  )}
                  <span className={enabledBool ? "text-foreground" : "text-muted-foreground"}>
                    {key.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())}
                  </span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Upgrade Request Dialog */}
      <UpgradeRequestDialog
        open={isUpgradeDialogOpen}
        onOpenChange={setIsUpgradeDialogOpen}
        currentPlan={planInstance ? {
          ...planInstance,
          tenant_id: planInstance.tenant_id || profile?.tenant_id || ''
        } as unknown : null}
      />
    </div>
  );
}
