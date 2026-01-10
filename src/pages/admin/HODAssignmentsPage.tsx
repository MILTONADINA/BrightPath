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

interface HODAssignment { id: string; department?: { name?: string; code?: string }; old_hod?: { full_name?: string }; new_hod?: { full_name?: string }; assigner?: { full_name?: string }; reason?: string; created_at?: string }

export default function HODAssignmentsPage() {
  const { t } = useTranslation('pages');
  const { profile, error: authError } = useAuth();
  const { data: assignments, isLoading, error: assignmentsError } = useHODAssignments(profile?.school_id || undefined);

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
  const typedAssignments = (assignments || []) as HODAssignment[];
  const departments = [...new Set(typedAssignments.map(a => a.department?.name).filter(Boolean))];

  return (
    <div className="space-y-6">
      <PageHeader title="HOD Assignments" description="Head of department change history" />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Changes</CardTitle>
            <HistoryIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedAssignments.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Departments</CardTitle>
            <BusinessIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{departments.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">This Month</CardTitle>
            <PersonIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{typedAssignments.filter(a => a.created_at && new Date(a.created_at).getMonth() === new Date().getMonth()).length}</div></CardContent>
        </Card>
      </div>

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
                    <TableCell><Badge className="bg-blue-100 text-blue-800">{a.department?.name || "-"}</Badge></TableCell>
                    <TableCell className="text-muted-foreground">{a.old_hod?.full_name || "-"}</TableCell>
                    <TableCell className="font-medium">{a.new_hod?.full_name || "-"}</TableCell>
                    <TableCell>{a.assigner?.full_name || "-"}</TableCell>
                    <TableCell className="max-w-[150px] truncate">{a.reason || "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><HistoryIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No assignment history</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
