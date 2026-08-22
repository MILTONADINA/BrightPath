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

import Box from "@mui/material/Box";
import { formatDbDate } from "@/lib/db-calendar-date";

// Flat HodAssignmentView shape returned by GET /staff/hod-assignments.
interface HODAssignment { id: string; department_name?: string; staff_name?: string; start_date?: string; is_active?: boolean }

export default function HODAssignmentsPage() {
  const { data: assignments, isLoading, error, } = useHODAssignments();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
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
  const departments = [...new Set(typedAssignments.map(a => a.department_name).filter(Boolean))];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="HOD Assignments" description="Current head of department assignments" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Assignments</CardTitle>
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
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedAssignments.filter(a => a.is_active).length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Assignments</CardTitle><CardDescription>{typedAssignments.length} records</CardDescription></CardHeader>
        <CardContent>
          {typedAssignments.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Start Date</TableHead><TableHead>Department</TableHead><TableHead>HOD</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedAssignments.slice(0, 20).map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>{a.start_date ? formatDbDate(a.start_date, "MMM d, yyyy") : "-"}</TableCell>
                    <TableCell><Badge sx={{ bgcolor: 'primary.light', color: 'primary.main' }}>{a.department_name || "-"}</Badge></TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{a.staff_name || "-"}</TableCell>
                    <TableCell><Badge sx={{ bgcolor: a.is_active ? 'success.light' : 'action.hover', color: a.is_active ? 'success.main' : 'text.secondary' }}>{a.is_active ? "Active" : "Ended"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><HistoryIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No HOD assignments</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
