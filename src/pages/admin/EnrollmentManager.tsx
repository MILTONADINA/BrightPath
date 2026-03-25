/**
 * Enrollment Manager
 * View and manage class enrollments
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import SchoolIcon from "@mui/icons-material/School";
import PeopleIcon from "@mui/icons-material/People";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import TransferWithinAStationIcon from "@mui/icons-material/TransferWithinAStation";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useClassEnrollments, useClassEnrollmentStats } from "@/hooks/useEnrollments";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface Enrollment { id: string; status: string; enrolled_at?: string; class_sections?: { name: string } | null; students?: { admission_number: string; profiles?: { full_name: string } | null } | null; academic_years?: { name: string; is_current: boolean } | null; }
interface Stats { totalStudents: number; activeEnrollments: number; withdrawnEnrollments: number; averageAttendance: number; }

export default function EnrollmentManager() {
  const { t } = useTranslation('pages');
  const [classId, setClassId] = useState("");

  const { data: enrollments, isLoading, error: enrollmentsError } = useClassEnrollments(classId);
  const { data: stats, error: statsError } = useClassEnrollmentStats(classId);

  const typedEnrollments = (enrollments || []) as Enrollment[];
  const typedStats = (stats || { totalStudents: 0, activeEnrollments: 0, withdrawnEnrollments: 0, averageAttendance: 0 }) as Stats;

  const statusColors: Record<string, string> = { active: "bg-green-100 text-green-800", withdrawn: "bg-red-100 text-red-800", pending: "bg-yellow-100 text-yellow-800", completed: "bg-blue-100 text-blue-800" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Enrollment Manager" description="View and manage class enrollments" />

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, maxWidth: '28rem' }}>
        <Label>Class ID</Label>
        <Input value={classId} onChange={(e) => setClassId(e.target.value)} placeholder="Enter class ID to view enrollments..." />
      </Box>

      {classId && isLoading && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '200px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>
      )}

      {classId && !isLoading && (
        <>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Students</CardTitle>
                <PeopleIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedStats.totalStudents || typedEnrollments.length}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
                <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedStats.activeEnrollments || typedEnrollments.filter(e => e.status === "active").length}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Withdrawn</CardTitle>
                <TransferWithinAStationIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{typedStats.withdrawnEnrollments || typedEnrollments.filter(e => e.status === "withdrawn").length}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Attendance</CardTitle>
                <SchoolIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedStats.averageAttendance?.toFixed(0) || 0}%</Box></CardContent>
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
                        <TableCell>{enroll.enrolled_at ? format(new Date(enroll.enrolled_at), "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors[enroll.status] || ""}>{enroll.status}</Badge></TableCell>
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
