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

interface Assessment { id: string; name?: string; status?: string; class_id?: string; submitted_at?: string }

export default function GradeVerificationPage() {
  const { t } = useTranslation('pages');
  const { data: assessments, isLoading, error: assessmentsError } = useAssessments();
  const verifyHOD = useVerifyAsHOD();
  const verifyExam = useVerifyAsExamOfficer();
  const releaseGrades = useReleaseGrades();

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
  const typedAssessments = (assessments || []) as Assessment[];
  const submitted = typedAssessments.filter(a => a.status === "submitted");
  const verified = typedAssessments.filter(a => a.status === "verified");
  const released = typedAssessments.filter(a => a.status === "released");

  const statusColors: Record<string, string> = { draft: "bg-gray-100 text-gray-800", submitted: "bg-yellow-100 text-yellow-800", verified: "bg-blue-100 text-blue-800", released: "bg-green-100 text-green-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Grade Verification" description="Verify and release grades" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total</CardTitle>
            <VerifiedIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedAssessments.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending</CardTitle>
            <PendingIcon className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-yellow-600">{submitted.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Verified</CardTitle>
            <VerifiedIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-blue-600">{verified.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Released</CardTitle>
            <PublishIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{released.length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Assessments</CardTitle><CardDescription>Pending verification</CardDescription></CardHeader>
        <CardContent>
          {typedAssessments.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Assessment</TableHead><TableHead className="text-center">Status</TableHead><TableHead className="text-center">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedAssessments.filter(a => a.status !== "draft").slice(0, 15).map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium">{a.name || "-"}</TableCell>
                    <TableCell className="text-center"><Badge className={statusColors[a.status || ""] || ""}>{a.status || "-"}</Badge></TableCell>
                    <TableCell className="text-center flex gap-1 justify-center">
                      {a.status === "submitted" && (
                        <Button size="sm" variant="outline" onClick={() => verifyHOD.mutate(a.id)}>
                          <VerifiedIcon className="h-4 w-4 mr-1" /> HOD
                        </Button>
                      )}
                      {a.status === "verified" && (
                        <>
                          <Button size="sm" variant="outline" onClick={() => verifyExam.mutate(a.id)}>
                            <VerifiedIcon className="h-4 w-4 mr-1" /> Exam
                          </Button>
                          <Button size="sm" variant="default" onClick={() => releaseGrades.mutate(a.id)}>
                            <PublishIcon className="h-4 w-4 mr-1" /> Release
                          </Button>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><VerifiedIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No assessments</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
