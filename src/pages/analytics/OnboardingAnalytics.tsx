/**
 * Onboarding Analytics
 * Track user onboarding funnel and engagement metrics
 */

import CircularProgress from "@mui/material/CircularProgress";
import { ErrorState } from "@/components/shared/ErrorState";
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
import { useTranslation } from "react-i18next";

export default function OnboardingAnalytics() {
  const { t } = useTranslation('pages');
  const { data: funnelData, isLoading: funnelDataLoading, error: funnelDataError } = useOnboardingFunnelData();
  const { dau, wau, mau, error } = useActiveUserMetrics();
  const { data: engagementData, isLoading: engagementDataLoading, error: engagementDataError } = useEngagementMetrics(30);

  if (funnelLoading || engagementLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Onboarding Analytics"
        description="Track user onboarding progress and engagement metrics"
      />

      {/* Active User Metrics */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Started Onboarding</CardTitle>
            <PersonAddIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{funnelData?.total_started || 0}</div>
            <p className="text-xs text-muted-foreground">Total users started</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completion Rate</CardTitle>
            <TrendingUpIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {funnelData?.overall_completion_rate?.toFixed(1) || 0}%
            </div>
            <p className="text-xs text-muted-foreground">Overall success rate</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg. Completion Time</CardTitle>
            <TimelineIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {funnelData?.avg_completion_time
                ? `${Math.round(funnelData.avg_completion_time / 60)}m`
                : "-"}
            </div>
            <p className="text-xs text-muted-foreground">Average duration</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Users</CardTitle>
            <GroupsIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{mau.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">Monthly active users</p>
          </CardContent>
        </Card>
      </div>

      {/* DAU/WAU/MAU Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">DAU (Daily Active)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{dau.toLocaleString()}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">WAU (Weekly Active)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{wau.toLocaleString()}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">MAU (Monthly Active)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{mau.toLocaleString()}</div>
          </CardContent>
        </Card>
      </div>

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
                  <TableHead className="text-center">Completed</TableHead>
                  <TableHead className="text-center">Abandoned</TableHead>
                  <TableHead className="text-center">Conversion</TableHead>
                  <TableHead className="w-[200px]">Progress</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {funnelData.step_completion.map((step) => (
                  <TableRow key={step.step_name}>
                    <TableCell className="font-medium">
                      <span className="text-muted-foreground mr-2">
                        {step.step_order}.
                      </span>
                      {step.step_name}
                    </TableCell>
                    <TableCell className="text-center text-green-600">
                      {step.completed}
                    </TableCell>
                    <TableCell className="text-center text-red-600">
                      {step.abandoned}
                    </TableCell>
                    <TableCell className="text-center">
                      {step.conversion_rate.toFixed(1)}%
                    </TableCell>
                    <TableCell>
                      <Progress value={step.conversion_rate} className="h-2" />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <PersonAddIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No onboarding data available</p>
              <p className="text-sm mt-2">
                Funnel data will appear as users complete onboarding
              </p>
            </div>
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
                  <TableHead className="text-center">Active Users</TableHead>
                  <TableHead className="text-center">Engaged Users</TableHead>
                  <TableHead className="text-center">Events</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {engagementData.slice(-10).map((day) => (
                  <TableRow key={day.date}>
                    <TableCell>{day.date}</TableCell>
                    <TableCell className="text-center">{day.active_users}</TableCell>
                    <TableCell className="text-center">{day.engaged_users}</TableCell>
                    <TableCell className="text-center">{day.total_events}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
