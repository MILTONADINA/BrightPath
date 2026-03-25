/**
 * Security Events Dashboard
 * View and manage security audit events
 */

import SecurityIcon from "@mui/icons-material/Security";
import { ErrorState } from "@/components/shared/ErrorState";
import WarningIcon from "@mui/icons-material/Warning";
import ErrorIcon from "@mui/icons-material/Error";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useSecurityEvents } from "@/hooks/useSecurityEvents";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface SecurityEvent { id: string; event_type: string; severity?: string; description: string; ip_address?: string; resolved?: boolean; created_at: string }

export default function SecurityEventsDashboard() {
  const { t } = useTranslation('pages');
  const { events, isLoading, resolveEvent, error } = useSecurityEvents();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
  const typedEvents = (events || []) as SecurityEvent[];
  const unresolvedEvents = typedEvents.filter(e => !e.resolved);
  const criticalEvents = typedEvents.filter(e => e.severity === "critical");
  const warningEvents = typedEvents.filter(e => e.severity === "warning");

  const severityColors: Record<string, string> = { critical: "bg-red-100 text-red-800", warning: "bg-orange-100 text-orange-800", info: "bg-blue-100 text-blue-800" };
  const severityIcons: Record<string, React.ReactNode> = { critical: <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main' }} />, warning: <WarningIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />, info: <SecurityIcon sx={{ height: 16, width: 16, color: 'primary.main' }} /> };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Security Events" description="View security audit events" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Events</CardTitle>
            <SecurityIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedEvents.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Unresolved</CardTitle>
            <WarningIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{unresolvedEvents.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Critical</CardTitle>
            <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{criticalEvents.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Warnings</CardTitle>
            <WarningIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{warningEvents.length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Security Events</CardTitle><CardDescription>{typedEvents.length} events</CardDescription></CardHeader>
        <CardContent>
          {typedEvents.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Type</TableHead><TableHead>Description</TableHead><TableHead sx={{ textAlign: 'center' }}>Severity</TableHead><TableHead sx={{ textAlign: 'center' }}>IP</TableHead><TableHead sx={{ textAlign: 'center' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedEvents.slice(0, 20).map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>{format(new Date(e.created_at), "MMM d, h:mm a")}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{e.event_type}</TableCell>
                    <TableCell sx={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.description}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5 }}>
                        {severityIcons[e.severity || "info"]}
                        <Badge className={severityColors[e.severity || "info"] || ""}>{e.severity || "info"}</Badge>
                      </Box>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center', fontSize: '0.75rem' }}>{e.ip_address || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      {!e.resolved && <Button size="sm" variant="outline" onClick={() => resolveEvent(e.id)}><CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} /> Resolve</Button>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><CheckCircleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No security events</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
