/**
 * Enrollments Dashboard
 * View and manage student enrollments
 */

import SchoolIcon from "@mui/icons-material/School";
import { ErrorState } from "@/components/shared/ErrorState";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import TransferWithinAStationIcon from "@mui/icons-material/TransferWithinAStation";
import PersonRemoveIcon from "@mui/icons-material/PersonRemove";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useStudentEnrollments } from "@/hooks/useEnrollments";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface Enrollment { id: string; student_id: string; status?: string; enrollment_date?: string; class_sections?: { name: string; programs?: { name: string } }; academic_years?: { name: string }; students?: { admission_number?: string; profiles?: { full_name: string } } }

export default function EnrollmentsDashboard() {
  const { t } = useTranslation('pages');
  const { profile, error: authError } = useAuth();
  const { data: enrollments, isLoading, error: enrollmentsError } = useStudentEnrollments(profile?.id || "");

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
  const typedEnrollments = (enrollments || []) as Enrollment[];
  const active = typedEnrollments.filter(e => e.status === "active");
  const completed = typedEnrollments.filter(e => e.status === "completed");
  const withdrawn = typedEnrollments.filter(e => e.status === "withdrawn");

  const statusColors: Record<string, string> = { active: "bg-green-100 text-green-800", pending: "bg-yellow-100 text-yellow-800", completed: "bg-blue-100 text-blue-800", withdrawn: "bg-red-100 text-red-800", transferred: "bg-purple-100 text-purple-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Enrollments Dashboard" description="View and manage student enrollments" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Enrollments</CardTitle>
            <SchoolIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedEnrollments.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <PersonAddIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{active.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
            <TransferWithinAStationIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-blue-600">{completed.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Withdrawn</CardTitle>
            <PersonRemoveIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{withdrawn.length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Enrollments</CardTitle><CardDescription>{typedEnrollments.length} enrollments</CardDescription></CardHeader>
        <CardContent>
          {typedEnrollments.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Student</TableHead><TableHead>Class</TableHead><TableHead>Year</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedEnrollments.slice(0, 20).map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>{e.enrollment_date ? format(new Date(e.enrollment_date), "MMM d, yyyy") : "-"}</TableCell>
                    <TableCell className="font-medium">{e.students?.profiles?.full_name || e.students?.admission_number || e.student_id}</TableCell>
                    <TableCell>{e.class_sections?.name || "-"}</TableCell>
                    <TableCell>{e.academic_years?.name || "-"}</TableCell>
                    <TableCell className="text-center"><Badge className={statusColors[e.status || ""] || ""}>{e.status || "active"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><SchoolIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No enrollments</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
