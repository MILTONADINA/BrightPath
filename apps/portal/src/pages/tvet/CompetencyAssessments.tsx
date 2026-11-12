/**
 * Competency Assessments
 * Record and manage student competency assessments. Feature 62 FR-007: the
 * certification decision is bound to the selected regulator authority version
 * and programme rule; no regulator is pre-selected, no composition is assumed
 * and the page shows AUTHORITY_REQUIRED until an exact authority rule governs.
 * FR-006: missing evidence is shown as missing, never as a pass/fail label.
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { useAuth } from "@/contexts/AuthContext";
import { usePrograms } from "@/hooks/useAcademicData";
import {
  CertificationAuthorityPanel, CertificationText, EvidenceText, useCertificationBinding,
  type CertificationSelection,
} from "./competency-certification-panel";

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

  const organizationId = useAuth().getCurrentOrganizationId();
  const { data: programs } = usePrograms();
  // No programme or regulator is pre-selected (FR-007).
  const [selection, setSelection] = useState<CertificationSelection>({ programmeId: null, regulator: null });
  const binding = useCertificationBinding(organizationId, selection);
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
      <Box sx={{ gridTemplateColumns: { md: '1fr 2fr' }, display: 'grid', gap: 2 }}>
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
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Certification authority</CardTitle>
          </CardHeader>
          <CardContent>
            <CertificationAuthorityPanel
              organizationId={organizationId}
              programmes={programs?.map((p) => ({ id: p.id, name: p.name })) ?? []}
              selection={selection}
              onSelectionChange={setSelection}
              binding={binding}
            />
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
                  <TableHead>Certification</TableHead>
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
                      <EvidenceText value={assessment.theory_result} />
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <EvidenceText value={assessment.practical_result} />
                    </TableCell>
                    <TableCell>
                      <CertificationText binding={binding} />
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
