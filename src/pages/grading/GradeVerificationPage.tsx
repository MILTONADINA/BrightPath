/**
 * Grade Verification Page
 * Manage grade verification workflow for HODs and exam officers
 */

import VerifiedIcon from "@mui/icons-material/Verified";
import { ErrorState } from "@/components/shared/ErrorState";
import PendingIcon from "@mui/icons-material/Pending";
import PublishIcon from "@mui/icons-material/Publish";
import CancelIcon from "@mui/icons-material/Cancel";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useVerifyAsHOD, useVerifyAsExamOfficer, useReleaseGrades } from "@/hooks/useGradeVerification";
import { useAssessments } from "@/hooks/queries/useGrades";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface Assessment { id: string; name?: string; status?: string; class_id?: string; submitted_at?: string }

export default function GradeVerificationPage() {
  const { t } = useTranslation('pages');
  const { data: assessments, isLoading, error: assessmentsError } = useAssessments();
  const verifyHOD = useVerifyAsHOD();
  const verifyExam = useVerifyAsExamOfficer();
  const releaseGrades = useReleaseGrades();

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
  const typedAssessments = (assessments || []) as Assessment[];
  const submitted = typedAssessments.filter(a => a.status === "submitted");
  const verified = typedAssessments.filter(a => a.status === "verified");
  const released = typedAssessments.filter(a => a.status === "released");

  const statusColors: Record<string, string> = { draft: "bg-gray-100 text-gray-800", submitted: "bg-yellow-100 text-yellow-800", verified: "bg-blue-100 text-blue-800", released: "bg-green-100 text-green-800" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Grade Verification" description="Verify and release grades" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total</CardTitle>
            <VerifiedIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedAssessments.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending</CardTitle>
            <PendingIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{submitted.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Verified</CardTitle>
            <VerifiedIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{verified.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Released</CardTitle>
            <PublishIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{released.length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Assessments</CardTitle><CardDescription>Pending verification</CardDescription></CardHeader>
        <CardContent>
          {typedAssessments.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Assessment</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead><TableHead sx={{ textAlign: 'center' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedAssessments.filter(a => a.status !== "draft").slice(0, 15).map((a) => (
                  <TableRow key={a.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{a.name || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors[a.status || ""] || ""}>{a.status || "-"}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center', display: 'flex', gap: 0.5, justifyContent: 'center' }}>
                      {a.status === "submitted" && (
                        <Button size="sm" variant="outline" onClick={() => verifyHOD.mutate(a.id)}>
                          <VerifiedIcon sx={{ height: 16, width: 16, mr: 0.5 }} /> HOD
                        </Button>
                      )}
                      {a.status === "verified" && (
                        <>
                          <Button size="sm" variant="outline" onClick={() => verifyExam.mutate(a.id)}>
                            <VerifiedIcon sx={{ height: 16, width: 16, mr: 0.5 }} /> Exam
                          </Button>
                          <Button size="sm" variant="default" onClick={() => releaseGrades.mutate(a.id)}>
                            <PublishIcon sx={{ height: 16, width: 16, mr: 0.5 }} /> Release
                          </Button>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><VerifiedIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No assessments</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
