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
import Box from "@mui/material/Box";

interface Assignment { id: string; subject_name: string; class_name: string; academic_year?: string; periods_per_week?: number; room?: string; }

export default function StaffAssignmentsPage() {
  const { t } = useTranslation('pages');
  const [staffId, setStaffId] = useState("");

  const { data: assignments, isLoading, error: assignmentsError } = useStaffAssignments(staffId);

  const typedAssignments = (assignments || []) as unknown as Assignment[];
  const totalPeriods = typedAssignments.reduce((sum, a) => sum + (a.periods_per_week || 0), 0);
  const uniqueClasses = new Set(typedAssignments.map(a => a.class_name)).size;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Staff Assignments" description="View teaching assignments" />

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, maxWidth: '28rem' }}>
        <Label>Staff ID</Label>
        <Input value={staffId} onChange={(e) => setStaffId(e.target.value)} placeholder="Enter staff ID to view assignments..." />
      </Box>

      {staffId && isLoading && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '200px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>
      )}

      {staffId && !isLoading && (
        <>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Subjects</CardTitle>
                <MenuBookIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedAssignments.length}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Classes</CardTitle>
                <ClassIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{uniqueClasses}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Periods/Week</CardTitle>
                <AssignmentIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{totalPeriods}</Box></CardContent>
            </Card>
          </Box>

          <Card>
            <CardHeader><CardTitle>Assignments</CardTitle><CardDescription>{typedAssignments.length} assignments</CardDescription></CardHeader>
            <CardContent>
              {typedAssignments.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Subject</TableHead><TableHead>Class</TableHead><TableHead>Year</TableHead><TableHead sx={{ textAlign: 'center' }}>Periods/Week</TableHead><TableHead>Room</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedAssignments.map((assignment) => (
                      <TableRow key={assignment.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{assignment.subject_name}</TableCell>
                        <TableCell><Badge variant="outline">{assignment.class_name}</Badge></TableCell>
                        <TableCell>{assignment.academic_year || "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{assignment.periods_per_week || "-"}</TableCell>
                        <TableCell>{assignment.room || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><AssignmentIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No assignments found</p></Box>)}
            </CardContent>
          </Card>
        </>
      )}

      {!staffId && (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <PersonIcon sx={{ height: 64, width: 64, mx: 'auto', mb: 2, color: 'text.secondary', opacity: 0.3 }} />
            <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>Enter Staff ID</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>Enter a staff ID above to view their assignments.</Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
