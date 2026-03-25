/**
 * HOD Assignments Page
 * View and manage head of department assignments
 */

import PersonIcon from "@mui/icons-material/Person";
import { ErrorState } from "@/components/shared/ErrorState";
import BusinessIcon from "@mui/icons-material/Business";
import HistoryIcon from "@mui/icons-material/History";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useHODAssignments } from "@/hooks/useHODAssignment";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface HODAssignment { id: string; department?: { name?: string; code?: string }; old_hod?: { full_name?: string }; new_hod?: { full_name?: string }; assigner?: { full_name?: string }; reason?: string; created_at?: string }

export default function HODAssignmentsPage() {
  const { t } = useTranslation('pages');
  const { profile, error: authError } = useAuth();
  const { data: assignments, isLoading, error: assignmentsError } = useHODAssignments(profile?.school_id || undefined);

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
  const typedAssignments = (assignments || []) as HODAssignment[];
  const departments = [...new Set(typedAssignments.map(a => a.department?.name).filter(Boolean))];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="HOD Assignments" description="Head of department change history" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Changes</CardTitle>
            <HistoryIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedAssignments.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Departments</CardTitle>
            <BusinessIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{departments.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>This Month</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedAssignments.filter(a => a.created_at && new Date(a.created_at).getMonth() === new Date().getMonth()).length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Assignment History</CardTitle><CardDescription>{typedAssignments.length} records</CardDescription></CardHeader>
        <CardContent>
          {typedAssignments.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Department</TableHead><TableHead>Previous HOD</TableHead><TableHead>New HOD</TableHead><TableHead>Assigned By</TableHead><TableHead>Reason</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedAssignments.slice(0, 20).map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>{a.created_at ? format(new Date(a.created_at), "MMM d, yyyy") : "-"}</TableCell>
                    <TableCell><Badge sx={{ bgcolor: 'primary.light', color: 'primary.main' }}>{a.department?.name || "-"}</Badge></TableCell>
                    <TableCell sx={{ color: 'text.secondary' }}>{a.old_hod?.full_name || "-"}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{a.new_hod?.full_name || "-"}</TableCell>
                    <TableCell>{a.assigner?.full_name || "-"}</TableCell>
                    <TableCell sx={{ maxWidth: '150px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.reason || "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><HistoryIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No assignment history</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
