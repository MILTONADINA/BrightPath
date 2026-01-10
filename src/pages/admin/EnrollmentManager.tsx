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
    <div className="space-y-6">
      <PageHeader title="Enrollment Manager" description="View and manage class enrollments" />

      <div className="space-y-2 max-w-md">
        <Label>Class ID</Label>
        <Input value={classId} onChange={(e) => setClassId(e.target.value)} placeholder="Enter class ID to view enrollments..." />
      </div>

      {classId && isLoading && (
        <div className="flex items-center justify-center min-h-[200px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>
      )}

      {classId && !isLoading && (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Students</CardTitle>
                <PeopleIcon className="h-4 w-4 text-blue-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold">{typedStats.totalStudents || typedEnrollments.length}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Active</CardTitle>
                <CheckCircleIcon className="h-4 w-4 text-green-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-green-600">{typedStats.activeEnrollments || typedEnrollments.filter(e => e.status === "active").length}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Withdrawn</CardTitle>
                <TransferWithinAStationIcon className="h-4 w-4 text-red-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-red-600">{typedStats.withdrawnEnrollments || typedEnrollments.filter(e => e.status === "withdrawn").length}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Attendance</CardTitle>
                <SchoolIcon className="h-4 w-4 text-purple-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-purple-600">{typedStats.averageAttendance?.toFixed(0) || 0}%</div></CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle>Enrollments</CardTitle><CardDescription>{typedEnrollments.length} students</CardDescription></CardHeader>
            <CardContent>
              {typedEnrollments.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>Admission #</TableHead><TableHead>Class</TableHead><TableHead>Enrolled</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedEnrollments.map((enroll) => (
                      <TableRow key={enroll.id}>
                        <TableCell className="font-medium">{enroll.students?.profiles?.full_name || "-"}</TableCell>
                        <TableCell>{enroll.students?.admission_number || "-"}</TableCell>
                        <TableCell>{enroll.class_sections?.name || "-"}</TableCell>
                        <TableCell>{enroll.enrolled_at ? format(new Date(enroll.enrolled_at), "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell className="text-center"><Badge className={statusColors[enroll.status] || ""}>{enroll.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><PeopleIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No enrollments</p></div>)}
            </CardContent>
          </Card>
        </>
      )}

      {!classId && (
        <Card>
          <CardContent className="py-12 text-center">
            <SchoolIcon className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-30" />
            <h3 className="text-lg font-semibold mb-2">Enter Class ID</h3>
            <p className="text-muted-foreground">Enter a class ID above to view enrollments.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
