/**
 * Staff Assignments
 * View and manage staff teaching assignments
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import AssignmentIcon from "@mui/icons-material/Assignment";
import PersonIcon from "@mui/icons-material/Person";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import ClassIcon from "@mui/icons-material/Class";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useStaffAssignments } from "@/hooks/queries/useStaff";
import { useTranslation } from "react-i18next";

interface Assignment { id: string; subject_name: string; class_name: string; academic_year?: string; periods_per_week?: number; room?: string; }

export default function StaffAssignmentsPage() {
  const { t } = useTranslation('pages');
  const [staffId, setStaffId] = useState("");

  const { data: assignments, isLoading, error: assignmentsError } = useStaffAssignments(staffId);

  const typedAssignments = (assignments || []) as unknown as Assignment[];
  const totalPeriods = typedAssignments.reduce((sum, a) => sum + (a.periods_per_week || 0), 0);
  const uniqueClasses = new Set(typedAssignments.map(a => a.class_name)).size;

  return (
    <div className="space-y-6">
      <PageHeader title="Staff Assignments" description="View teaching assignments" />

      <div className="space-y-2 max-w-md">
        <Label>Staff ID</Label>
        <Input value={staffId} onChange={(e) => setStaffId(e.target.value)} placeholder="Enter staff ID to view assignments..." />
      </div>

      {staffId && isLoading && (
        <div className="flex items-center justify-center min-h-[200px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>
      )}

      {staffId && !isLoading && (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Subjects</CardTitle>
                <MenuBookIcon className="h-4 w-4 text-blue-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold">{typedAssignments.length}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Classes</CardTitle>
                <ClassIcon className="h-4 w-4 text-green-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-green-600">{uniqueClasses}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Periods/Week</CardTitle>
                <AssignmentIcon className="h-4 w-4 text-purple-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-purple-600">{totalPeriods}</div></CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle>Assignments</CardTitle><CardDescription>{typedAssignments.length} assignments</CardDescription></CardHeader>
            <CardContent>
              {typedAssignments.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Subject</TableHead><TableHead>Class</TableHead><TableHead>Year</TableHead><TableHead className="text-center">Periods/Week</TableHead><TableHead>Room</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedAssignments.map((assignment) => (
                      <TableRow key={assignment.id}>
                        <TableCell className="font-medium">{assignment.subject_name}</TableCell>
                        <TableCell><Badge variant="outline">{assignment.class_name}</Badge></TableCell>
                        <TableCell>{assignment.academic_year || "-"}</TableCell>
                        <TableCell className="text-center">{assignment.periods_per_week || "-"}</TableCell>
                        <TableCell>{assignment.room || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><AssignmentIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No assignments found</p></div>)}
            </CardContent>
          </Card>
        </>
      )}

      {!staffId && (
        <Card>
          <CardContent className="py-12 text-center">
            <PersonIcon className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-30" />
            <h3 className="text-lg font-semibold mb-2">Enter Staff ID</h3>
            <p className="text-muted-foreground">Enter a staff ID above to view their assignments.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
