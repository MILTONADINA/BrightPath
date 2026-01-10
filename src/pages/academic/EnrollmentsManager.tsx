/**
 * Enrollments Manager
 * Manage student enrollments in classes
 */

import SchoolIcon from "@mui/icons-material/School";
import { ErrorState } from "@/components/shared/ErrorState";
import PersonIcon from "@mui/icons-material/Person";
import ClassIcon from "@mui/icons-material/Class";
import DeleteIcon from "@mui/icons-material/Delete";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { IconButton } from "@mui/material";
import { useClassEnrollments, useDeleteEnrollment } from "@/hooks/useEnrollments";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";

interface Enrollment { id: string; status?: string; enrolled_at?: string; students?: { admission_number?: string; profiles?: { full_name?: string } }; class_sections?: { name?: string } }

export default function EnrollmentsManager() {
  const { t } = useTranslation('pages');
  const { classId, error } = useParams<{ classId: string }>();
  const { data: enrollments, isLoading, error: enrollmentsError } = useClassEnrollments(classId || "");
  const deleteEnrollment = useDeleteEnrollment();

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
  const active = typedEnrollments.filter(e => e.status === "active" || !e.status);
  const withdrawn = typedEnrollments.filter(e => e.status === "withdrawn");

  const statusColors: Record<string, string> = { active: "bg-green-100 text-green-800", inactive: "bg-gray-100 text-gray-800", withdrawn: "bg-red-100 text-red-800", pending: "bg-yellow-100 text-yellow-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Enrollments" description="Manage class enrollments" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total</CardTitle>
            <SchoolIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedEnrollments.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <PersonIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{active.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Withdrawn</CardTitle>
            <ClassIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{withdrawn.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Capacity</CardTitle>
            <ClassIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{Math.round((active.length / 30) * 100)}%</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Students</CardTitle><CardDescription>{typedEnrollments.length} enrollments</CardDescription></CardHeader>
        <CardContent>
          {typedEnrollments.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>Admission #</TableHead><TableHead>Class</TableHead><TableHead className="text-center">Status</TableHead><TableHead className="text-center">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedEnrollments.slice(0, 20).map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="font-medium">{e.students?.profiles?.full_name || "-"}</TableCell>
                    <TableCell>{e.students?.admission_number || "-"}</TableCell>
                    <TableCell>{e.class_sections?.name || "-"}</TableCell>
                    <TableCell className="text-center"><Badge className={statusColors[e.status || "active"] || ""}>{e.status || "active"}</Badge></TableCell>
                    <TableCell className="text-center">
                      <IconButton
                        size="small"
                        onClick={() => deleteEnrollment.mutate(e.id)}
                        className="text-red-600"
                        aria-label="Delete enrollment"
                      >
                        <DeleteIcon className="h-4 w-4" />
                      </IconButton>
                    </TableCell>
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
