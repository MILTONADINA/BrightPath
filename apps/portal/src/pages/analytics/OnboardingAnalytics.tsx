/**
 * Onboarding Analytics
 * Track user onboarding funnel and engagement metrics
 */

import CircularProgress from "@mui/material/CircularProgress";

import PersonAddIcon from "@mui/icons-material/PersonAdd";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import TimelineIcon from "@mui/icons-material/Timeline";
import GroupsIcon from "@mui/icons-material/Groups";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useOnboardingFunnelData,
  useActiveUserMetrics,
  useEngagementMetrics,
} from "@/hooks/useOnboardingAnalytics";
import { ErrorState } from "@/components/shared/ErrorState";

import Box from "@mui/material/Box";

export default function OnboardingAnalytics() {

  const { data: funnelData, isLoading: funnelLoading, error: funnelError, refetch: refetchFunnel } = useOnboardingFunnelData();
  const { dau, wau, mau } = useActiveUserMetrics();
  const { data: engagementData, isLoading: engagementLoading, error: engagementError, refetch: refetchEngagement } = useEngagementMetrics(30);

  if (funnelLoading || engagementLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
    );
  }

  const readError = funnelError || engagementError;
  if (readError) {
    // INV-TRUTH-001: failed aggregates must not populate the stat cards with 0.
    return <ErrorState error={readError} title="Failed to load onboarding analytics" retry={() => { void refetchFunnel(); void refetchEngagement(); }} />;
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Onboarding Analytics"
        description="Track user onboarding progress and engagement metrics"
      />

      {/* Active User Metrics */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Started Onboarding</CardTitle>
            <PersonAddIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{funnelData?.total_started || 0}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Total users started</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Completion Rate</CardTitle>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {funnelData?.overall_completion_rate?.toFixed(1) || 0}%
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Overall success rate</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg. Completion Time</CardTitle>
            <TimelineIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {funnelData?.avg_completion_time
                ? `${Math.round(funnelData.avg_completion_time / 60)}m`
                : "-"}
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Average duration</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Users</CardTitle>
            <GroupsIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{mau.toLocaleString()}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Monthly active users</Box>
          </CardContent>
        </Card>
      </Box>

      {/* DAU/WAU/MAU Cards */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>DAU (Daily Active)</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{dau.toLocaleString()}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>WAU (Weekly Active)</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{wau.toLocaleString()}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>MAU (Monthly Active)</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{mau.toLocaleString()}</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Onboarding Funnel */}
      <Card>
        <CardHeader>
          <CardTitle>Onboarding Funnel</CardTitle>
          <CardDescription>Step-by-step completion breakdown</CardDescription>
        </CardHeader>
        <CardContent>
          {funnelData?.step_completion && funnelData.step_completion.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Step</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Completed</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Abandoned</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Conversion</TableHead>
                  <TableHead sx={{ width: '200px' }}>Progress</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {funnelData.step_completion.map((step) => (
                  <TableRow key={step.step_name}>
                    <TableCell sx={{ fontWeight: 500 }}>
                      <Box component="span" sx={{ color: 'text.secondary', mr: 1 }}>
                        {step.step_order}.
                      </Box>
                      {step.step_name}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center', color: 'success.main' }}>
                      {step.completed}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center', color: 'error.main' }}>
                      {step.abandoned}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      {step.conversion_rate.toFixed(1)}%
                    </TableCell>
                    <TableCell>
                      <Progress value={step.conversion_rate} sx={{ height: 8 }} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <PersonAddIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
              <p>No onboarding data available</p>
              <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>
                Funnel data will appear as users complete onboarding
              </Box>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Engagement Trend */}
      {engagementData && engagementData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Recent Engagement</CardTitle>
            <CardDescription>Last 10 days of user activity</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Active Users</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Engaged Users</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Events</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {engagementData.slice(-10).map((day) => (
                  <TableRow key={day.date}>
                    <TableCell>{day.date}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{day.active_users}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{day.engaged_users}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{day.total_events}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
