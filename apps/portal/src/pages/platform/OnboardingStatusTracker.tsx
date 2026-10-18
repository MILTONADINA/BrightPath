/**
 * Onboarding Status Tracker
 * Platform Admin - Track tenant onboarding progress
 */

import CircularProgress from "@mui/material/CircularProgress";
import { ErrorState } from "@/components/shared/ErrorState";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PendingIcon from "@mui/icons-material/Pending";
import ErrorIcon from "@mui/icons-material/Error";
import EmailIcon from "@mui/icons-material/Email";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import Tooltip from "@mui/material/Tooltip";
import { DashboardLayout } from "@/components/DashboardLayout";
import { formatDistanceToNow } from "date-fns";
import { useTenantOnboardingStatus } from "@/hooks/useOrganization";

import Box from "@mui/material/Box";

export default function OnboardingStatusTracker() {
  // INV-TRUTH-003 / INV-CONTRACT-004: the legacy platform client read an
  // always-empty stub with an invented array shape. Consume the real cursor
  // page and only read fields the organization endpoint actually emits.
  const { data: onboardingPage, isLoading, error } = useTenantOnboardingStatus();
  const rows = onboardingPage?.items ?? [];

  // INV-TRUTH-004: category counts cover only this capped page, so their
  // labels explicitly say "shown"; only the endpoint's total is tenant-wide.
  const completeCount = rows.filter(t => t.status === "complete").length;
  const inProgressCount = rows.filter(t => t.status === "in_progress").length;
  const stalledCount = rows.filter(t => t.status === "stalled").length;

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
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Onboarding Status</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Track tenant setup progress and identify those needing help
          </Box>
        </div>

        {/* Stats */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Tenants</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{onboardingPage?.total ?? 0}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Complete shown</CardTitle>
              <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{completeCount}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>In progress shown</CardTitle>
              <PendingIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{inProgressCount}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Stalled shown</CardTitle>
              <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{stalledCount}</Box>
            </CardContent>
          </Card>
        </Box>

        {/* Onboarding Table */}
        <Card>
          <CardHeader>
            <CardTitle>Tenant Onboarding</CardTitle>
            <CardDescription>Showing {rows.length} of {onboardingPage?.total ?? 0} newest tenants</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tenant</TableHead>
                  <TableHead>Progress</TableHead>
                  <TableHead>Steps Completed</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Signed Up</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((tenant) => (
                  <TableRow key={tenant.tenant_id}>
                    <TableCell sx={{ fontWeight: 500 }}>{tenant.tenant_name}</TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, width: '128px' }}>
                        <Progress value={tenant.completion_percent} sx={{ height: 8 }} />
                        <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{tenant.completion_percent}%</Box>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {tenant.completed_steps.length} / {tenant.total_steps}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          tenant.status === "complete" ? "default" :
                          tenant.status === "in_progress" ? "secondary" : "destructive"
                        }
                      >
                        {tenant.status.replace("_", " ")}
                      </Badge>
                    </TableCell>
                    <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {formatDistanceToNow(new Date(tenant.created_at), { addSuffix: true })}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      {tenant.status !== "complete" && (
                        <Tooltip title="Onboarding reminders are coming soon">
                          <Box component="span" sx={{ display: 'inline-block' }}>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled
                              aria-label={`Send onboarding reminder to ${tenant.tenant_name} (coming soon)`}
                            >
                              <EmailIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                              Remind
                            </Button>
                          </Box>
                        </Tooltip>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </Box>
    </DashboardLayout>
  );
}
