import { useQuery } from "@tanstack/react-query";
import BoltIcon from "@mui/icons-material/Bolt";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ChatIcon from "@mui/icons-material/Chat";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import InventoryIcon from "@mui/icons-material/Inventory";
import PeopleIcon from "@mui/icons-material/People";
import StorageIcon from "@mui/icons-material/Storage";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { useAuth } from "@/contexts/AuthContext";
import { fetchActivePlanInstance } from "@/lib/api/settings";
import { formatCurrency } from "@/lib/utils";
import { annualSaving } from "./plan-pricing";
import { useUsageTracking, type UsageData } from "@/hooks/useUsageTracking";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { useState } from "react";
import { UpgradeRequestDialog } from "./UpgradeRequestDialog";
import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";

export function PlanSettings() {
  const { profile } = useAuth();
  const [isUpgradeDialogOpen, setIsUpgradeDialogOpen] = useState(false);

  const { currentUsage: usage } = useUsageTracking();
  const typedUsage = usage as UsageData | null | undefined;

  const { data: planInstance, isLoading: planLoading, error: planError, refetch: refetchPlan } = useQuery({
    queryKey: ["current-plan", profile?.tenant_id],
    queryFn: async () => {
      return (await fetchActivePlanInstance()) ?? null;
    },
    enabled: !!profile?.tenant_id,
  });

  if (planLoading) {
    return <div>Loading plan information...</div>;
  }
  // INV-TRUTH-001: a failed subscription read must not relabel the tenant as
  // "Free Plan" with invented active/monthly/zero-price defaults.
  if (planError) return <ErrorState error={planError} title="Failed to load plan information"
    retry={() => void refetchPlan()} />;

  type TemplateSnapshot = {
    name?: string;
    features?: Record<string, unknown>;
    parameters?: Record<string, unknown>;
  };

  // `tenants.currency` is VarChar(3) DEFAULT 'KES'; a legacy NULL means that
  // default. It is NOT a display guess — it is what the tenant is billed in.
  const planCurrency = planInstance?.currency ?? "KES";
  const annualSavingPercent = annualSaving(
    planInstance?.monthly_price,
    planInstance?.annual_price,
  );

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


  return (
    <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 3 } }}>
      {/* Current Plan Card */}
      <Card>
        <CardHeader sx={{ p: { md: 3 } }}>
          <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: 'space-between', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>

              <Box sx={{ height: { md: 40 }, width: { md: 40 }, borderRadius: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'primary.light', opacity: 0.8 }}>
                <InventoryIcon sx={{ height: { md: 20 }, width: { md: 20 }, color: 'primary.main' }} />
              </Box>
              <div>
                <CardTitle sx={{ fontSize: { md: '1.25rem' } }}>{planInstance?.template?.name || "Free Plan"}</CardTitle>
                <CardDescription sx={{ fontSize: { md: '0.875rem' } }}>Your current subscription plan</CardDescription>
              </div>
            </Box>
            <Button onClick={() => setIsUpgradeDialogOpen(true)} sx={{ width: { sm: 'auto' }, height: { md: 36 } }}>
              <TrendingUpIcon sx={{ mr: 1, height: { md: 16 }, width: { md: 16 } }} />
              <Box component="span" sx={{ fontSize: '0.875rem' }}>Request Upgrade</Box>
            </Button>
          </Box>
        </CardHeader>

        <CardContent sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 3 }, p: { md: 3 } }}>
          {/* Plan Info */}
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { lg: 'repeat(3, 1fr)' } }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Status</Box>
              <Badge variant={planInstance?.status === "active" ? "default" : "secondary"}>
                {planInstance?.status || "active"}
              </Badge>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Billing Cycle</Box>
              <Box sx={{ fontWeight: 500, textTransform: 'capitalize' }}>{planInstance?.cadence || "monthly"}</Box>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Renewal Date</Box>
              <Box sx={{ fontWeight: 500, display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <CalendarTodayIcon sx={{ height: 16, width: 16 }} />
                {/* INV-TIME-002: end_date is a lossy API label derived from
                    expires_at @db.Timestamptz, not @db.Date. Do not re-zone it. */}
                {planInstance?.end_date || "No end date"}
              </Box>
            </Box>
          </Box>

          <Separator />

          {/* Pricing.
              The unit used to be a "KES" literal on both lines, for all 54
              markets — plan_definitions has no currency column, so the payload
              carried none and the component supplied one. It now comes from
              `tenants.currency`. The "(save 15%)" was a literal too: it stated
              a discount nobody computed, and it was printed even when the
              annual price was DEARER than twelve months. */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Current Price</Box>
            <Box sx={{ fontSize: '1.875rem', fontWeight: 700 }}>
              {formatCurrency(Number(planInstance?.monthly_price || 0), planCurrency)}
              <Box component="span" sx={{ fontSize: '1rem', fontWeight: 400, color: 'text.secondary' }}>/month</Box>
            </Box>
            {planInstance?.cadence === "annual" && planInstance?.annual_price && (
              <Box sx={{ fontSize: '0.875rem', color: 'success.main' }}>
                or {formatCurrency(Number(planInstance.annual_price), planCurrency)}/year
                {annualSavingPercent !== null && ` (save ${annualSavingPercent}%)`}
              </Box>
            )}
          </Box>
        </CardContent>
      </Card>

      {/* Usage Card */}
      <Card>
        <CardHeader>
          <CardTitle>Usage &amp; Limits</CardTitle>
          <CardDescription>Monitor your resource consumption</CardDescription>
        </CardHeader>

        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* Seats */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                <span>Student Seats</span>
              </Box>
               <Box component="span" sx={{ color: getUsagePercentage(Number(usage?.seats_used) || 0, Number(p.max_seats || 0)) >= 90 ? 'error.main' : getUsagePercentage(Number(usage?.seats_used) || 0, Number(p.max_seats || 0)) >= 75 ? 'warning.main' : 'success.main' }}>
                <span>{String(Number(typedUsage?.seats_used) || 0)} / {String(Number(p.max_seats || 0))}</span>
              </Box>
            </Box>
            <Progress value={getUsagePercentage(Number(usage?.seats_used) || 0, Number(p.max_seats || 0))} />
          </Box>

          {/* SMS */}
          {paramNumber('sms_quota') > 0 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <ChatIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                  <span>SMS Messages</span>
                </Box>
                <Box component="span" sx={{ color: getUsagePercentage(Number(usage?.sms_sent) || 0, Number(p.sms_quota || 0)) >= 90 ? 'error.main' : getUsagePercentage(Number(usage?.sms_sent) || 0, Number(p.sms_quota || 0)) >= 75 ? 'warning.main' : 'success.main' }}>
                  <span>{String(Number(typedUsage?.sms_sent) || 0)} / {String(Number(p.sms_quota || 0))}</span>
                </Box>
              </Box>
              <Progress value={getUsagePercentage(Number(usage?.sms_sent) || 0, Number(p.sms_quota || 0))} />
            </Box>
          )}

          {/* WhatsApp */}
          {paramNumber('whatsapp_quota') > 0 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <ChatIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                  <span>WhatsApp Messages</span>
                </Box>
                <Box component="span" sx={{ color: getUsagePercentage(Number(usage?.whatsapp_sent) || 0, Number(p.whatsapp_quota || 0)) >= 90 ? 'error.main' : getUsagePercentage(Number(usage?.whatsapp_sent) || 0, Number(p.whatsapp_quota || 0)) >= 75 ? 'warning.main' : 'success.main' }}>
                  <span>{String(Number(typedUsage?.whatsapp_sent) || 0)} / {String(Number(p.whatsapp_quota || 0))}</span>
                </Box>
              </Box>
              <Progress value={getUsagePercentage(Number(usage?.whatsapp_sent) || 0, Number(p.whatsapp_quota || 0))} />
            </Box>
          )}

          {/* Storage */}
          {paramNumber('storage_gb') > 0 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <StorageIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                  <span>Storage</span>
                </Box>
                <Box component="span" sx={{ color: getUsagePercentage(Number(typedUsage?.storage_gb) || 0, Number(p.storage_gb || 0)) >= 90 ? 'error.main' : getUsagePercentage(Number(typedUsage?.storage_gb) || 0, Number(p.storage_gb || 0)) >= 75 ? 'warning.main' : 'success.main' }}>
                  {(Number(typedUsage?.storage_gb) || 0).toFixed(2)} GB / {Number(p.storage_gb || 0)} GB
                </Box>
              </Box>
              <Progress value={getUsagePercentage(Number(typedUsage?.storage_gb) || 0, Number(p.storage_gb || 0))} />
            </Box>
          )}

          {/* API Calls — the backend does not track per-tenant API calls, so
              usage comes back null. Show an honest "Not tracked" row instead of
              a misleading "0 / quota" healthy bar. */}
          {paramNumber('api_calls') > 0 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <BoltIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                  <span>API Calls</span>
                </Box>
                {typedUsage?.api_calls == null ? (
                  <Box component="span" sx={{ color: 'text.secondary' }}>
                    Not tracked / {(Number(p.api_calls || 0) || 0).toLocaleString()}
                  </Box>
                ) : (
                  <Box component="span" sx={{ color: getUsagePercentage(Number(usage?.api_calls) || 0, Number(p.api_calls || 0)) >= 90 ? 'error.main' : getUsagePercentage(Number(usage?.api_calls) || 0, Number(p.api_calls || 0)) >= 75 ? 'warning.main' : 'success.main' }}>
                    {Number(typedUsage?.api_calls) || 0} / {(Number(p.api_calls || 0) || 0).toLocaleString()}
                  </Box>
                )}
              </Box>
              {typedUsage?.api_calls != null && (
                <Progress value={getUsagePercentage(Number(usage?.api_calls) || 0, Number(p.api_calls || 0))} />
              )}
            </Box>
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
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
            {Object.entries(features).map(([key, enabled]) => {
              const enabledBool = Boolean(enabled);
              return (
                <Box key={key} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {enabledBool ? (
                    <CheckIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                  ) : (
                    <CloseIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                  )}
                  <Box component="span" sx={{ color: enabledBool ? 'text.primary' : 'text.secondary' }}>
                    {key.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())}
                  </Box>
                </Box>
              );
            })}
          </Box>
        </CardContent>
      </Card>

      {/* Upgrade Request Dialog */}
      <UpgradeRequestDialog
        open={isUpgradeDialogOpen}
        onOpenChange={setIsUpgradeDialogOpen}
        currentPlan={planInstance}
      />
    </Box>
  );
}
