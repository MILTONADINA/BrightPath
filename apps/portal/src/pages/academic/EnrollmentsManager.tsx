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
import Button from "@mui/material/Button";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

import { IconButton } from "@mui/material";
import { useClassEnrollmentPage, useClassEnrollmentStats, useDeleteEnrollment } from "@/hooks/useEnrollments";
import { Link as RouterLink, useParams } from "react-router-dom";
import { useCapabilityProjection } from "@/components/navigation/capability-projection/useCapabilityProjection";
import { projectionAdmits } from "@/pages/admin/role-grants/grant-access";
import { WITHDRAW_OPERATION } from "./enrolment/enrolment-acts.strings";
import { useEffect, useState } from "react";

import Box from "@mui/material/Box";

export default function EnrollmentsManager() {
  const { classId } = useParams<{ classId: string }>();
  const [page, setPage] = useState(1);
  const pageSize = 25;
  const {
    data: enrollmentPage,
    isLoading,
    error,
  } = useClassEnrollmentPage(classId || "", page, pageSize);
  const { data: stats, isLoading: statsLoading, error: statsError } = useClassEnrollmentStats(classId || "");
  const deleteEnrollment = useDeleteEnrollment();
  const canWithdraw = projectionAdmits(useCapabilityProjection(), WITHDRAW_OPERATION);

  useEffect(() => setPage(1), [classId]);

  if (isLoading || statsLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }


  // Error state
  if (error || statsError) {
    return (
      <ErrorState
        error={error || statsError}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const enrollments = enrollmentPage?.data ?? [];
  const meta = enrollmentPage?.meta ?? { total: 0, page, limit: pageSize, hasMore: false };
  const fullStats = stats && "active" in stats ? stats : undefined;
  const active = fullStats?.active ?? enrollments.filter(e => e.status === "active" || e.status === "enrolled").length;
  const withdrawn = fullStats?.withdrawn ?? enrollments.filter(e => e.status === "withdrawn").length;
  const total = fullStats?.total ?? meta.total;

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { active: "success", enrolled: "success", completed: "secondary", transferred: "outline", inactive: "outline", withdrawn: "destructive", pending: "warning" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Enrollments" description="Manage class enrollments" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{total}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{active}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Withdrawn</CardTitle>
            <ClassIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{withdrawn}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Enrolled</CardTitle>
            <ClassIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{active}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Students</CardTitle><CardDescription>{total} enrollments</CardDescription></CardHeader>
        <CardContent>
          {enrollments.length > 0 ? (
            <>
              <Table>
                <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>Admission #</TableHead><TableHead>Class</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead><TableHead sx={{ textAlign: 'center' }}>Actions</TableHead></TableRow></TableHeader>
                <TableBody>
                  {enrollments.map((enrollment) => {
                    const studentName = [enrollment.students?.first_name, enrollment.students?.last_name].filter(Boolean).join(" ") || "-";
                    return (
                      <TableRow key={enrollment.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{studentName}</TableCell>
                        <TableCell>{enrollment.students?.admission_number || "-"}</TableCell>
                        <TableCell>{enrollment.class_sections?.name || "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[enrollment.status] ?? "default"}>{enrollment.status}</Badge></TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>
                          {enrollment.record_kind === "membership" ? (
                            // A membership is ended by the withdrawal path, never by a delete.
                            canWithdraw && (
                              <Button component={RouterLink} to={`/academic/enrollments/${enrollment.id}/withdraw`} size="small" aria-label={`Withdraw ${studentName}`} sx={{ minBlockSize: 48 }}>
                                Withdraw
                              </Button>
                            )
                          ) : (
                            <IconButton
                              size="small"
                              onClick={() => deleteEnrollment.mutate(enrollment.id)}
                              sx={{ color: 'error.main' }}
                              aria-label="Delete enrollment"
                            >
                              <DeleteIcon sx={{ height: 16, width: 16 }} />
                            </IconButton>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, pt: 2 }}>
                <Box sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>
                  Showing {(page - 1) * pageSize + 1}-{Math.min(page * pageSize, meta.total)} of {meta.total}
                </Box>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Button variant="outlined" size="small" disabled={page === 1} onClick={() => setPage(current => Math.max(1, current - 1))}>Previous</Button>
                  <Button variant="outlined" size="small" disabled={!meta.hasMore} onClick={() => setPage(current => current + 1)}>Next</Button>
                </Box>
              </Box>
            </>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><SchoolIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No enrollments</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
