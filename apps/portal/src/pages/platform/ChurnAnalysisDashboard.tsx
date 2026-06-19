/**
 * Churn Analysis Dashboard
 * Platform Admin - Track trial conversions, cancellations, and reasons
 */

import { useMemo } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import PersonOffIcon from "@mui/icons-material/PersonOff";
import StarIcon from "@mui/icons-material/Star";
import { useChurnAnalytics } from "@/hooks/useSubscriptionAnalytics";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, BarChart, Bar } from "recharts";
import { format, subMonths } from "date-fns";

import Box from "@mui/material/Box";

export default function ChurnAnalysisDashboard() {
  // Use existing hook instead of inline queries
  const { subscriptions, tenants, isLoading, error } = useChurnAnalytics();

  // Compute churn metrics from the hook data
  const churnData = useMemo(() => {
    const totalTenants = tenants?.length || 0;
    const activeTenants = tenants?.filter(t => t.status === "active").length || 0;
    const suspendedTenants = tenants?.filter(t => t.status === "suspended").length || 0;

    const activeSubscriptions = subscriptions?.filter(s => s.status === "active").length || 0;
    const cancelledSubscriptions = subscriptions?.filter(s => s.status === "cancelled").length || 0;
    const trialSubscriptions = subscriptions?.filter(s => s.status === "trial").length || 0;

      // Calculate churn rate (cancelled / total active at start of period)
      const churnRate = totalTenants > 0 ? ((cancelledSubscriptions / totalTenants) * 100).toFixed(1) : "0";

      // Trial conversion rate
      const trialConversionRate = trialSubscriptions > 0
        ? (((activeSubscriptions) / (activeSubscriptions + trialSubscriptions)) * 100).toFixed(1)
        : "0";

      // Monthly trend — REAL, derived by bucketing the fetched plan instances by
      // start_date (signups / conversions) and end_date (churn). No simulation.
      const monthBuckets = Array.from({ length: 6 }, (_, i) => {
        const date = subMonths(new Date(), 5 - i);
        return { date, month: format(date, "MMM"), newSignups: 0, conversions: 0, churned: 0 };
      });
      const bucketFor = (iso?: string) => {
        if (!iso) return undefined;
        const k = format(new Date(iso), "MMM yyyy");
        return monthBuckets.find((b) => format(b.date, "MMM yyyy") === k);
      };
      for (const s of subscriptions ?? []) {
        const startBucket = bucketFor(s.start_date);
        if (startBucket) {
          startBucket.newSignups += 1;
          if (s.status === "active") startBucket.conversions += 1;
        }
        if (s.status === "cancelled" || s.status === "expired") {
          const endBucket = bucketFor(s.end_date);
          if (endBucket) endBucket.churned += 1;
        }
      }
      const monthlyTrend = monthBuckets.map(({ month, newSignups, conversions, churned }) => ({
        month, newSignups, conversions, churned,
      }));

      // Funnel data — derived from real counts (no fabricated 0.9 multiplier).
      const funnelData = [
        { stage: "Signups", value: totalTenants },
        { stage: "Trials", value: trialSubscriptions + activeSubscriptions },
        { stage: "Conversions", value: activeSubscriptions },
        { stage: "Active", value: activeSubscriptions },
      ];

      return {
        totalTenants,
        activeTenants,
        suspendedTenants,
        activeSubscriptions,
        cancelledSubscriptions,
        trialSubscriptions,
        churnRate,
        trialConversionRate,
        monthlyTrend,
        funnelData,
      };
  }, [subscriptions, tenants]);


  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress size={32} />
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
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Churn Analysis</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Track conversions, cancellations, and retention metrics
          </Box>
        </div>

        {/* Key Metrics */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Churn Rate</CardTitle>
              <TrendingDownIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{churnData?.churnRate}%</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Monthly churn</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Conversion Rate</CardTitle>
              <TrendingUpIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{churnData?.trialConversionRate}%</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Trial to paid</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
              <StarIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{churnData?.activeTenants}</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Active tenants</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Churned</CardTitle>
              <PersonOffIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{churnData?.cancelledSubscriptions}</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Cancelled</Box>
            </CardContent>
          </Card>
        </Box>

        {/* Charts */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 3 }}>
          {/* Monthly Trend */}
          <Card>
            <CardHeader>
              <CardTitle>Monthly Trend</CardTitle>
              <CardDescription>Signups, conversions, and churn over time</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ height: '300px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={churnData?.monthlyTrend}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="newSignups" stroke="#6366f1" name="Signups" />
                    <Line type="monotone" dataKey="conversions" stroke="#22c55e" name="Conversions" />
                    <Line type="monotone" dataKey="churned" stroke="#ef4444" name="Churned" />
                  </LineChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>

          {/* Churn Reasons — no capture mechanism exists yet, so we show an
              honest "no data" state instead of fabricated percentages. */}
          <Card>
            <CardHeader>
              <CardTitle>Churn Reasons</CardTitle>
              <CardDescription>Why customers leave</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ height: '300px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'text.secondary', gap: 1 }}>
                <PersonOffIcon sx={{ height: 40, width: 40, opacity: 0.3 }} />
                <Box component="p">No churn-reason data collected yet</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', textAlign: 'center', maxWidth: 280 }}>
                  Cancellation reasons will appear here once they are captured at cancellation time.
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Box>

        {/* Conversion Funnel */}
        <Card>
          <CardHeader>
            <CardTitle>Conversion Funnel</CardTitle>
            <CardDescription>Customer journey from signup to active</CardDescription>
          </CardHeader>
          <CardContent>
            <Box sx={{ height: '200px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={churnData?.funnelData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis type="category" dataKey="stage" width={100} />
                  <Tooltip />
                  <Bar dataKey="value" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </CardContent>
        </Card>

      </Box>
    </DashboardLayout>
  );
}
