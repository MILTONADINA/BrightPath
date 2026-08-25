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
import { useOnboardingFunnelData, useEngagementMetrics } from "@/hooks/useOnboardingAnalytics";

import Box from "@mui/material/Box";

export default function OnboardingAnalyticsDashboard() {

  const { data: funnel, isLoading: funnelLoading, error: funnelError, refetch: refetchFunnel } = useOnboardingFunnelData();
  const { data: engagement, isLoading: engLoading, error: engagementError, refetch: refetchEngagement } = useEngagementMetrics(30);

  const isLoading = funnelLoading || engLoading;

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }

  const error = funnelError || engagementError;
  // INV-TRUTH-001: failed funnel or engagement reads must not render invented zero activity.
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
        retry={() => { void Promise.all([refetchFunnel(), refetchEngagement()]); }}
      />
    );
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Onboarding Analytics" description="View onboarding funnel and engagement" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Started</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{funnel?.total_started || 0}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Completion Rate</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{(funnel?.overall_completion_rate || 0).toFixed(1)}%</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg Time</CardTitle>
            <AccessTimeIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{funnel?.avg_completion_time ? Math.round(funnel.avg_completion_time / 60) : 0} min</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Tracked Events</CardTitle>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{((engagement?.logins ?? 0) + (engagement?.assignmentSubmissions ?? 0)).toLocaleString()}</Box></CardContent>
        </Card>
      </Box>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader><CardTitle>Login Events</CardTitle><CardDescription>Authenticated sign-ins</CardDescription></CardHeader>
          <CardContent><Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'blue.600' }}>{(engagement?.logins ?? 0).toLocaleString()}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Submissions</CardTitle><CardDescription>Assignment submissions</CardDescription></CardHeader>
          <CardContent><Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'purple.600' }}>{(engagement?.assignmentSubmissions ?? 0).toLocaleString()}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Window</CardTitle><CardDescription>Backend reporting period</CardDescription></CardHeader>
          <CardContent><Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'green.600' }}>{engagement?.period ?? 'Unavailable'}</Box></CardContent>
        </Card>
      </Box>

      {funnel?.step_completion && funnel.step_completion.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Onboarding Funnel</CardTitle><CardDescription>Step completion rates</CardDescription></CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {funnel.step_completion.map((step) => (
              <Box key={step.step_name} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Box component="span" sx={{ fontWeight: 500 }}>{step.step_name}</Box>
                  <span>{step.conversion_rate.toFixed(1)}%</span>
                </Box>
                <Progress value={step.conversion_rate} sx={{ height: 8 }} />
              </Box>
            ))}
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
