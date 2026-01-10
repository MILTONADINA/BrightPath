/**
 * Onboarding Analytics Dashboard
 * View onboarding funnel and engagement metrics
 */

import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { ErrorState } from "@/components/shared/ErrorState";
import PeopleIcon from "@mui/icons-material/People";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useOnboardingFunnelData, useActiveUserMetrics, useEngagementMetrics } from "@/hooks/useOnboardingAnalytics";
import { useTranslation } from "react-i18next";

export default function OnboardingAnalyticsDashboard() {
  const { t } = useTranslation('pages');
  const { data: funnel, isLoading: funnelLoading, error: funnelError } = useOnboardingFunnelData();
  const { dau, wau, mau, error } = useActiveUserMetrics();
  const { data: engagement, isLoading: engagementLoading, error: engagementError } = useEngagementMetrics(30);

  const isLoading = funnelLoading || engLoading;

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
    <div className="space-y-6">
      <PageHeader title="Onboarding Analytics" description="View onboarding funnel and engagement" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Started</CardTitle>
            <PeopleIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{funnel?.total_started || 0}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completion Rate</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{((funnel?.overall_completion_rate || 0) * 100).toFixed(1)}%</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Time</CardTitle>
            <AccessTimeIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{funnel?.avg_completion_time || 0} min</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">DAU/MAU</CardTitle>
            <TrendingUpIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-blue-600">{mau > 0 ? ((dau / mau) * 100).toFixed(1) : 0}%</div></CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>DAU</CardTitle><CardDescription>Daily Active Users</CardDescription></CardHeader>
          <CardContent><div className="text-3xl font-bold text-blue-600">{dau.toLocaleString()}</div></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>WAU</CardTitle><CardDescription>Weekly Active Users</CardDescription></CardHeader>
          <CardContent><div className="text-3xl font-bold text-purple-600">{wau.toLocaleString()}</div></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>MAU</CardTitle><CardDescription>Monthly Active Users</CardDescription></CardHeader>
          <CardContent><div className="text-3xl font-bold text-green-600">{mau.toLocaleString()}</div></CardContent>
        </Card>
      </div>

      {funnel?.step_completion && funnel.step_completion.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Onboarding Funnel</CardTitle><CardDescription>Step completion rates</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            {funnel.step_completion.map((step) => (
              <div key={step.step_name} className="space-y-2">
                <div className="flex justify-between">
                  <span className="font-medium">{step.step_name}</span>
                  <span>{(step.conversion_rate * 100).toFixed(1)}%</span>
                </div>
                <Progress value={step.conversion_rate * 100} className="h-2" />
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
