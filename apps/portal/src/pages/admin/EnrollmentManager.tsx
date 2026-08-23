/**
 * Enrollment Manager
 * View and manage class enrollments
 */

import { useState } from "react";

import SchoolIcon from "@mui/icons-material/School";
import PeopleIcon from "@mui/icons-material/People";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import TransferWithinAStationIcon from "@mui/icons-material/TransferWithinAStation";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useClassEnrollments, useClassEnrollmentStats } from "@/hooks/useEnrollments";
import { formatCalendarDate } from "@/lib/format-calendar-date";

import Box from "@mui/material/Box";

interface Enrollment { id: string; status: string; enrollment_date?: string; class_sections?: { name: string } | null; students?: { admission_number: string; profiles?: { full_name: string } | null } | null; academic_years?: { name: string; is_current: boolean } | null; }
interface Stats { total: number; active: number; pending: number; withdrawn: number; capacity?: number; }

export default function EnrollmentManager() {

  const [classId, setClassId] = useState("");

  const { data: enrollments, isLoading, error, refetch } = useClassEnrollments(classId);
  const { data: stats, isLoading: statsLoading, error: statsError, refetch: refetchStats } = useClassEnrollmentStats(classId);

  const typedEnrollments = (enrollments || []) as Enrollment[];
  const typedStats = (stats || { total: 0, active: 0, pending: 0, withdrawn: 0 }) as Stats;

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { active: "success", withdrawn: "destructive", pending: "warning", completed: "secondary" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Enrollment Manager" description="View and manage class enrollments" />

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, maxWidth: '28rem' }}>
        <Label htmlFor="class-id">Class ID</Label>
        <Input id="class-id" value={classId} onChange={(e) => setClassId(e.target.value)} placeholder="Enter class ID to view enrollments..." />
      </Box>

      {classId && (isLoading || statsLoading) && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '200px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>
      )}

      {/* INV-TRUTH-001: class enrollments/stats failures must precede every zero KPI and empty roster. */}
      {classId && !isLoading && !statsLoading && (error || statsError) && (
        <ErrorState error={error ?? statsError} title="Enrollment data unavailable" retry={() => void Promise.all([refetch(), refetchStats()])} />
      )}

      {classId && !isLoading && !statsLoading && !error && !statsError && (
        <>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Students</CardTitle>
                <PeopleIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedStats.total || typedEnrollments.length}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
                <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedStats.active || typedEnrollments.filter(e => e.status === "active").length}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Withdrawn</CardTitle>
                <TransferWithinAStationIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{typedStats.withdrawn || typedEnrollments.filter(e => e.status === "withdrawn").length}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Capacity</CardTitle>
                <SchoolIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedStats.capacity ?? "-"}</Box></CardContent>
            </Card>
          </Box>

          <Card>
            <CardHeader><CardTitle>Enrollments</CardTitle><CardDescription>{typedEnrollments.length} students</CardDescription></CardHeader>
            <CardContent>
              {typedEnrollments.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>Admission #</TableHead><TableHead>Class</TableHead><TableHead>Enrolled</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedEnrollments.map((enroll) => (
                      <TableRow key={enroll.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{enroll.students?.profiles?.full_name || "-"}</TableCell>
                        <TableCell>{enroll.students?.admission_number || "-"}</TableCell>
                        <TableCell>{enroll.class_sections?.name || "-"}</TableCell>
                        {/* student_enrollments.enrollment_date is @db.Date — render the calendar date, never the local-time projection of its UTC midnight. */}
                        <TableCell>{enroll.enrollment_date ? formatCalendarDate(enroll.enrollment_date, "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[enroll.status] || "outline"}>{enroll.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><PeopleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No enrollments</p></Box>)}
            </CardContent>
          </Card>
        </>
      )}

      {!classId && (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <SchoolIcon sx={{ height: 64, width: 64, mx: 'auto', mb: 2, color: 'text.secondary', opacity: 0.3 }} />
            <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>Enter Class ID</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>Enter a class ID above to view enrollments.</Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
