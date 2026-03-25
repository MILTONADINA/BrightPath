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
import Box from "@mui/material/Box";

interface Enrollment { id: string; student_id: string; status?: string; enrollment_date?: string; class_sections?: { name: string; programs?: { name: string } }; academic_years?: { name: string }; students?: { admission_number?: string; profiles?: { full_name: string } } }

export default function EnrollmentsDashboard() {
  const { t } = useTranslation('pages');
  const { profile, error: authError } = useAuth();
  const { data: enrollments, isLoading, error: enrollmentsError } = useStudentEnrollments(profile?.id || "");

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
  const typedEnrollments = (enrollments || []) as Enrollment[];
  const active = typedEnrollments.filter(e => e.status === "active");
  const completed = typedEnrollments.filter(e => e.status === "completed");
  const withdrawn = typedEnrollments.filter(e => e.status === "withdrawn");

  const statusColors: Record<string, string> = { active: "bg-green-100 text-green-800", pending: "bg-yellow-100 text-yellow-800", completed: "bg-blue-100 text-blue-800", withdrawn: "bg-red-100 text-red-800", transferred: "bg-purple-100 text-purple-800" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Enrollments Dashboard" description="View and manage student enrollments" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Enrollments</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedEnrollments.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <PersonAddIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{active.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Completed</CardTitle>
            <TransferWithinAStationIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{completed.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Withdrawn</CardTitle>
            <PersonRemoveIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{withdrawn.length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Enrollments</CardTitle><CardDescription>{typedEnrollments.length} enrollments</CardDescription></CardHeader>
        <CardContent>
          {typedEnrollments.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Student</TableHead><TableHead>Class</TableHead><TableHead>Year</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedEnrollments.slice(0, 20).map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>{e.enrollment_date ? format(new Date(e.enrollment_date), "MMM d, yyyy") : "-"}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{e.students?.profiles?.full_name || e.students?.admission_number || e.student_id}</TableCell>
                    <TableCell>{e.class_sections?.name || "-"}</TableCell>
                    <TableCell>{e.academic_years?.name || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors[e.status || ""] || ""}>{e.status || "active"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><SchoolIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No enrollments</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
