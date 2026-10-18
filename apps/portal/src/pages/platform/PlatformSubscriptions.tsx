import { useNavigate, useSearchParams } from "react-router-dom";
import BarChartIcon from "@mui/icons-material/BarChart";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import SettingsIcon from "@mui/icons-material/Settings";
import WarningIcon from "@mui/icons-material/Warning";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Box from "@mui/material/Box";
import { useQuery } from "@tanstack/react-query";
import { fetchPlatformSubscriptionSummary } from "@/lib/api/platform";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";

const TIER_LABELS: Record<string, string> = {
  enterprise: "Enterprise",
  professional: "Professional",
  basic: "Basic",
  trial: "Trial",
};

const PlatformSubscriptions = () => {
  const navigate = useNavigate();
  const canManageEntitlements = useAuth().hasRole("platform_admin");
  // These two cards used to state their figures as literals typed into the
  // JSX — 12 / 45 / 128 subscriptions and 28 renewals — while the component
  // issued no query at all. Every deployment showed the same numbers under
  // "Active subscriptions by tier" and "Upcoming renewals".
  const { data: summary, isLoading: summaryLoading, error: summaryError, refetch: refetchSummary } = useQuery({
    queryKey: ["platform-subscription-summary"],
    queryFn: fetchPlatformSubscriptionSummary,
    staleTime: 5 * 60 * 1000,
  });
  // R6-28: the platform dashboard's "View All Payment Issues" drill-down lands
  // here with ?filter=issues. Honour that contextual link by surfacing a
  // billing-issues banner that routes to the revenue dashboard, where the real
  // overdue / outstanding tenant figures live — instead of silently dropping
  // the operator on the unfiltered plan-mix view.
  const [searchParams] = useSearchParams();
  const showIssues = searchParams.get("filter") === "issues";

  // INV-TRUTH-001: a summary outage is not an empty plan mix or zero renewals.
  if (summaryError) return <ErrorState error={summaryError} retry={() => { void refetchSummary(); /* TanStack refetch/invalidate resolves instead of rejecting by default */ }} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Subscriptions &amp; Entitlements</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          Platform view of tenant plans and billing status
        </Box>
      </div>

      {showIssues && (
        <Alert variant="destructive" data-testid="billing-issues-alert">
          <WarningIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
            <Box component="span">
              Showing billing issues. Review tenants with overdue or outstanding subscription payments.
            </Box>
            <Button
              variant="outline"
              size="sm"
              sx={{ flexShrink: 0 }}
              onClick={() => { void navigate("/platform-admin/revenue"); /* navigate result is handled by the router */ }}
            >
              View overdue tenants
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CreditCardIcon sx={{ height: 20, width: 20 }} />
              Plan Mix
            </CardTitle>
            <CardDescription>Active subscriptions by tier</CardDescription>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {summaryLoading ? (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Loading…</Box>
              ) : !summary || summary.planMix.length === 0 ? (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }} data-testid="plan-mix-empty">
                  No subscription data
                </Box>
              ) : (
                summary.planMix.map((row) => (
                  <Box key={row.tier} sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                    <span>{TIER_LABELS[row.tier] ?? row.tier}</span>
                    <Box component="span" sx={{ fontWeight: 600 }}>{row.count}</Box>
                  </Box>
                ))
              )}
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <BarChartIcon sx={{ height: 20, width: 20 }} />
              Renewal Pipeline
            </CardTitle>
            <CardDescription>Upcoming renewals</CardDescription>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }} data-testid="renewals-this-month">
              {summaryLoading ? "…" : (summary?.renewalsThisMonth ?? 0)}
            </Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Renewals this month</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <SettingsIcon sx={{ height: 20, width: 20 }} />
              Entitlements
            </CardTitle>
            <CardDescription>Feature toggles</CardDescription>
          </CardHeader>
          <CardContent>
            {canManageEntitlements ? (
              <Button
                variant="outline"
                sx={{ width: '100%' }}
                onClick={() => { void navigate("/platform/plans"); /* navigate result is handled by the router */ }}
              >
                Manage Features
              </Button>
            ) : (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Read-only subscription access
              </Box>
            )}
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
};

export default PlatformSubscriptions;
