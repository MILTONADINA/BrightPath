/**
 * Competency Assessments
 * Record and manage student competency assessments
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useCompetencyAssessments,
  useCompetencyUnits,
  useCreateCompetencyAssessment,
} from "@/hooks/useTvet";
import type { CompetencyAssessment } from "@/hooks/useTvet/types";
import { formatDbDate } from "@/lib/db-calendar-date";
import { CompetencyAssessmentDialog } from "./CompetencyAssessmentDialog";

import Box from "@mui/material/Box";

/**
 * GET /tvet/assessments returns each row with the RAW competency_units relation,
 * whose columns are `unit_title`/`unit_code` (schema) — not the normalized
 * title/code the CompetencyUnit type declares. Read the raw column with a
 * fallback so the table cell and the search filter resolve instead of "Unknown".
 */
const unitTitle = (a: CompetencyAssessment): string =>
  (a.competency_units as { unit_title?: string; title?: string } | undefined)?.unit_title ??
  a.competency_units?.title ??
  "";

export default function CompetencyAssessments() {
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    student_id: "",
    enrollment_id: "",
    competency_unit_id: "",
    theory_result: "",
    practical_result: "",
    remarks: "",
  });

  const { data: assessments, isLoading, error } = useCompetencyAssessments();
  const { data: units, error: unitsError } = useCompetencyUnits();
  const createMutation = useCreateCompetencyAssessment();

  const filteredAssessments = assessments?.filter(
    (assessment) =>
      assessment.students?.first_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      assessment.students?.last_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      unitTitle(assessment).toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCreate = () => {
    // enrollment_id is a required FK on CreateCompetencyAssessmentDto.
    if (!formData.student_id || !formData.enrollment_id || !formData.competency_unit_id) {
      return;
    }

    // Map to the CreateCompetencyAssessmentDto column names: the form's
    // competency_unit_id -> unit_id and remarks -> feedback. enrollment_id is
    // sent through; competency_unit_id/remarks are dropped (not DTO fields,
    // would 400 under forbidNonWhitelisted).
    createMutation.mutate({
      student_id: formData.student_id,
      enrollment_id: formData.enrollment_id,
      unit_id: formData.competency_unit_id,
      theory_result: (formData.theory_result || undefined) as CompetencyAssessment["theory_result"] | undefined,
      practical_result: (formData.practical_result || undefined) as CompetencyAssessment["practical_result"] | undefined,
      feedback: formData.remarks || undefined,
    });

    setIsCreateDialogOpen(false);
    resetForm();
  };

  const resetForm = () => {
    setFormData({
      student_id: "",
      enrollment_id: "",
      competency_unit_id: "",
      theory_result: "",
      practical_result: "",
      remarks: "",
    });
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
    );
  }


  // Error state
  if (error || unitsError) {
    return (
      <ErrorState
        error={error || unitsError}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Competency Assessments"
        description="Record and track student competency assessments"
      />

      {/* Actions Bar */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <Box sx={{ position: 'relative', flex: 1, maxWidth: '24rem' }}>
          <SearchIcon sx={{ position: 'absolute', top: '50%', transform: 'translateY(-50%)', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
          <Input
            placeholder="Search by student or unit..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            sx={{ pl: 4.5 }}
          />
        </Box>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Record Assessment
        </Button>
      </Box>

      {/* Summary Cards */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Assessments</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{assessments?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'success.main' }}>Competent</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {assessments?.filter((a) => a.overall_result === "competent").length || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'warning.main' }}>Not Yet Competent</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>
              {assessments?.filter((a) => a.overall_result === "not_yet_competent").length || 0}
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Assessments Table */}
      <Card>
        <CardHeader>
          <CardTitle>Assessment Records</CardTitle>
        </CardHeader>
        <CardContent>
          {filteredAssessments && filteredAssessments.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Competency Unit</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Theory</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Practical</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Overall</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAssessments.map((assessment) => (
                  <TableRow key={assessment.id}>
                    <TableCell sx={{ fontWeight: 500 }}>
                      {assessment.students?.first_name} {assessment.students?.last_name}
                    </TableCell>
                    <TableCell>{unitTitle(assessment) || "Unknown"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      {assessment.theory_result === "competent" ? (
                        <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main', mx: 'auto' }} />
                      ) : (
                        <CancelIcon sx={{ height: 20, width: 20, color: 'warning.main', mx: 'auto' }} />
                      )}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      {assessment.practical_result === "competent" ? (
                        <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main', mx: 'auto' }} />
                      ) : (
                        <CancelIcon sx={{ height: 20, width: 20, color: 'warning.main', mx: 'auto' }} />
                      )}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Badge
                        variant={
                          assessment.overall_result === "competent" ? "default" : "secondary"
                        }
                      >
                        {assessment.overall_result === "competent" ? "C" : "NYC"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {assessment.assessment_date
                        ? formatDbDate(assessment.assessment_date, "MMM d, yyyy")
                        : "N/A"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <EmptyState
              icon={SearchIcon}
              title="No assessments recorded yet"
              description="Record your first competency assessment to get started."
              actionLabel="Record Assessment"
              onAction={() => setIsCreateDialogOpen(true)}
            />
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <CompetencyAssessmentDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        formData={formData}
        onFormDataChange={setFormData}
        units={units}
        onSubmit={handleCreate}
        isPending={createMutation.isPending}
      />
    </Box>
  );
}
