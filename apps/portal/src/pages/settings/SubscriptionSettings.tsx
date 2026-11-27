/**
 * Subscription Settings Page
 * For tenants to view and manage their subscription
 */

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import ErrorIcon from "@mui/icons-material/Error";
import InventoryIcon from "@mui/icons-material/Inventory";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useEntitlements } from "@/hooks/useEntitlements";
import { useUsageTracking } from "@/hooks/useUsageTracking";
import { useAuth } from "@/contexts/AuthContext";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { format } from "date-fns";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import Box from "@mui/material/Box";
import { useNavigate } from "react-router-dom";
import { ErrorState } from "@/components/shared/ErrorState";

export default function SubscriptionSettings() {
  const {
    subscription,
    entitlements,
    isLoading,
    error,
    isKnown,
    refetch,
  } = useEntitlements();
  const { currentUsage } = useUsageTracking();
  const { hasRole } = useAuth();
  const navigate = useNavigate();

  // Resolve a per-feature limit from the tenant's real entitlements.
  // Returns null when the feature carries no numeric limit (i.e. unlimited).
  const limitFor = (featureKey: string): number | null => {
    const ent = entitlements.find(
      (e) => e.feature_key === featureKey,
    );
    const raw = ent?.limit_value;
    return typeof raw === "number" ? raw : null;
  };

  // Real usage figures from GET /analytics/usage/realtime (0 when the tenant
  // genuinely has none — not a fabricated placeholder).
  const usage = (currentUsage ?? {}) as {
    sms_sent?: number;
    whatsapp_sent?: number;
    storage_gb?: number;
  };
  const messagesSent = (usage.sms_sent ?? 0) + (usage.whatsapp_sent ?? 0);
  const storageGb = usage.storage_gb ?? 0;

  const messagesLimit = limitFor("messages") ?? limitFor("sms");
  const storageLimit = limitFor("storage_gb") ?? limitFor("storage");

  const pctOf = (used: number, limit: number | null): number =>
    limit && limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;

  // Resolve the billing surface for the current role. All targets are
  // registered routes (see .routes_resolved.json absolute[]).
  const billingRoute = (): string => {
    if (hasRole("platform_admin") || hasRole("vendor")) return "/platform-admin/subscriptions";
    if (hasRole("school_owner") || hasRole("owner")) return "/owner/billing";
    return "/finance/subscription-billing";
  };

  const goToBilling = () => { void navigate(billingRoute()); /* void: router navigation does not reject unhandled */ };
  const goToPlans = () => { void navigate("/platform/subscription-plans"); /* void: router navigation does not reject unhandled */ };

  if (isLoading) {
    return <LoadingSpinner size="lg" text="Loading subscription..." />;
  }

  if (error || isKnown === false) {
    return (
      <ErrorState
        error={error ?? new Error("Subscription state is not available")}
        title="Subscription unavailable"
        message="BrightPath could not verify this tenant's plan and feature entitlements."
        retry={() => void refetch()}
      />
    );
  }

  const getStatusBadge = (status: string) => {
    const badges = {
      trial: <Badge sx={{ bgcolor: 'primary.main' }}>Trial</Badge>,
      active: <Badge sx={{ bgcolor: 'success.main' }}>Active</Badge>,
      grace: <Badge sx={{ bgcolor: 'warning.main' }}>Grace Period</Badge>,
      lapsed: <Badge variant="destructive">Lapsed</Badge>,
      cancelled: <Badge variant="outline">Cancelled</Badge>,
    };
    return badges[status as keyof typeof badges] || <Badge>{status}</Badge>;
  };

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, py: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Subscription &amp; Billing</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          Manage your subscription plan and view usage
        </Box>
      </div>

      {subscription?.status === "trial" && subscription.trial_ends_at && (
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertTitle>Trial Period</AlertTitle>
          <AlertDescription>
            Your trial ends on {format(new Date(subscription.trial_ends_at), "PPP")}.
            Upgrade now to continue using all features.
          </AlertDescription>
        </Alert>
      )}

      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 3 }}>
        {/* Current Plan */}
        <Card>
          <CardHeader>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <CardTitle>Current Plan</CardTitle>
              {subscription && getStatusBadge(subscription.status)}
            </Box>
            <CardDescription>
              Your subscription details and status
            </CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {subscription ? (
              <>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                      <Box component="span" sx={{ fontSize: '0.875rem' }}>Current Period</Box>
                    </Box>
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {subscription.current_period_start ? format(new Date(subscription.current_period_start), "PP") : "—"} -
                    {subscription.current_period_end ? format(new Date(subscription.current_period_end), "PP") : "—"}
                  </Box>
                </Box>

                {subscription.cancel_at_period_end && subscription.current_period_end && (
                  <Alert variant="destructive">
                    <ErrorIcon sx={{ height: 16, width: 16 }} />
                    <AlertTitle>Cancellation Scheduled</AlertTitle>
                    <AlertDescription>
                      Your subscription will end on {format(new Date(subscription.current_period_end), "PPP")}
                    </AlertDescription>
                  </Alert>
                )}

                <Box sx={{ display: 'flex', gap: 1, pt: 2, borderTop: 1, borderColor: 'divider' }}>
                  <Button sx={{ flex: 1 }} onClick={goToBilling}>
                    <TrendingUpIcon sx={{ height: 16, width: 16, mr: 1 }} />
                    Upgrade Plan
                  </Button>
                  <Button variant="outline" onClick={goToBilling}>
                    <CreditCardIcon sx={{ height: 16, width: 16, mr: 1 }} />
                    Billing
                  </Button>
                </Box>
              </>
            ) : (
              <Box sx={{ textAlign: 'center', py: 4 }}>
                <InventoryIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, color: 'text.secondary' }} />
                <Box component="h3" sx={{ fontWeight: 600, mb: 1 }}>No Active Subscription</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2 }}>
                  Choose a plan to get started
                </Box>
                <Button onClick={goToPlans}>
                  <TrendingUpIcon sx={{ height: 16, width: 16, mr: 1 }} />
                  View Plans
                </Button>
              </Box>
            )}
          </CardContent>
        </Card>

        {/* Features & Entitlements */}
        <Card>
          <CardHeader>
            <CardTitle>Plan Features</CardTitle>
            <CardDescription>
              Features included in your current plan
            </CardDescription>
          </CardHeader>
          <CardContent>
            {entitlements.length > 0 ? (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {entitlements.map((entitlement) => (
                  <Box key={entitlement.feature_key} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box component="span" sx={{ fontSize: '0.875rem' }}>{entitlement.feature_key.replace(/_/g, " ")}</Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      {entitlement.limit_value ? (
                        <Badge variant="outline">{entitlement.limit_value}</Badge>
                      ) : (
                        <Badge variant="secondary">Unlimited</Badge>
                      )}
                    </Box>
                  </Box>
                ))}
              </Box>
            ) : (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', textAlign: 'center', py: 4 }}>
                No features available. Subscribe to a plan to access features.
              </Box>
            )}
          </CardContent>
        </Card>
      </Box>

      {/* Usage Overview */}
      <Card>
        <CardHeader>
          <CardTitle>Usage Overview</CardTitle>
          <CardDescription>
            Track your current usage against plan limits
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <span>Messages Sent</span>
                <Box component="span" sx={{ color: 'text.secondary' }}>
                  {messagesSent.toLocaleString()} / {messagesLimit != null ? messagesLimit.toLocaleString() : "Unlimited"}
                </Box>
              </Box>
              <Progress value={pctOf(messagesSent, messagesLimit)} />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <span>Storage Used</span>
                <Box component="span" sx={{ color: 'text.secondary' }}>
                  {storageGb.toFixed(1)} GB / {storageLimit != null ? `${storageLimit} GB` : "Unlimited"}
                </Box>
              </Box>
              <Progress value={pctOf(storageGb, storageLimit)} />
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              Usage resets monthly on your billing date
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
