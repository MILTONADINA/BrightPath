/**
 * Competency Summary
 * Feature 91 (FR-011, US-91.6): the learner/instructor competency Progress
 * view for the selected learner and programme (exact denominator, rule
 * versions, a separate count per state and the stated formula), followed by
 * the programme's unit catalogue. Learner and programme may be passed as
 * ?studentId=&programId=.
 */

import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import Alert from "@mui/material/Alert";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { useAuth } from "@/contexts/AuthContext";
import { UUID_RE } from "./competency-attempts/competency-contract";
import { CompetencyProgressView } from "./competency-progress/CompetencyProgressView";

import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import AssessmentIcon from "@mui/icons-material/Assessment";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PendingIcon from "@mui/icons-material/Pending";
import ScheduleIcon from "@mui/icons-material/Schedule";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useCompetencyUnits } from "@/hooks/queries/useTertiaryTVET";

import Box from "@mui/material/Box";

// Matches the real GET /tvet/competency-units row (competency_units table).
// The catalogue endpoint carries no assessment/completion state, so this page
// reports only what it genuinely returns: the units and their attributes.
interface CompetencyUnit { id: string; unit_code: string; unit_title: string; level: number; is_core: boolean; total_hours: number; }

export default function CompetencySummaryPage() {

  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const [params] = useSearchParams();
  const [studentInput, setStudentInput] = useState(params.get("studentId") ?? "");
  const [programId, setProgramId] = useState(params.get("programId") ?? "");
  const studentId = UUID_RE.test(studentInput.trim()) ? studentInput.trim() : "";
  const progressProgramId = UUID_RE.test(programId.trim()) ? programId.trim() : "";

  const { data: competencies, isLoading, error, refetch } = useCompetencyUnits(programId);

  const typedCompetencies = (competencies || []) as unknown as CompetencyUnit[];
  const coreUnits = typedCompetencies.filter(c => c.is_core);
  const electiveUnits = typedCompetencies.filter(c => !c.is_core);
  const totalHours = typedCompetencies.reduce((sum, c) => sum + (c.total_hours || 0), 0);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Competency Summary" description="Learner competency progress and the programme's units" />

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ maxWidth: '56rem' }}>
        <TextField
          label="Learner ID"
          value={studentInput}
          onChange={(e) => setStudentInput(e.target.value)}
          error={studentInput !== '' && !studentId}
          helperText={studentInput !== '' && !studentId ? 'Enter the learner identifier shown on the record.' : ' '}
          sx={{ flex: 1 }}
        />
        <TextField
          label="Programme ID"
          value={programId}
          onChange={(e) => setProgramId(e.target.value)}
          helperText=" "
          sx={{ flex: 1 }}
        />
      </Stack>

      {!organizationId ? (
        <Alert severity="warning">No school is selected for this account.</Alert>
      ) : studentId && progressProgramId ? (
        <CompetencyProgressView scope={{ organizationId, studentId, programId: progressProgramId }} />
      ) : (
        <Alert severity="info">Enter a learner and a programme to see competency progress.</Alert>
      )}

      {programId && isLoading && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '200px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>
      )}

      {/* INV-TRUTH-001: a failed catalogue read is not a zero-unit, zero-hour
          catalogue or a genuine "No competencies" result. It does not hide the
          learner's progress, which is a separate read. */}
      {programId && !isLoading && error && (
        <ErrorState error={error} title="Failed to load competencies" retry={() => void refetch()} />
      )}

      {programId && !isLoading && !error && (
        <>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Units</CardTitle>
                <AssessmentIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedCompetencies.length}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Core Units</CardTitle>
                <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{coreUnits.length}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Electives</CardTitle>
                <PendingIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{electiveUnits.length}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Hours</CardTitle>
                <ScheduleIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{totalHours}</Box></CardContent>
            </Card>
          </Box>

          <Card>
            <CardHeader><CardTitle>Competency Units</CardTitle><CardDescription>{typedCompetencies.length} units</CardDescription></CardHeader>
            <CardContent>
              {typedCompetencies.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {typedCompetencies.map((unit) => (
                    <Box key={unit.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, bgcolor: 'action.hover', borderRadius: '8px' }}>
                      <div>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Badge variant="outline">{unit.unit_code}</Badge>
                          <Box component="span" sx={{ fontWeight: 500 }}>{unit.unit_title}</Box>
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>Level {unit.level} · {unit.total_hours} hrs</Box>
                      </div>
                      <Badge variant={unit.is_core ? "success" : "outline"}>{unit.is_core ? "Core" : "Elective"}</Badge>
                    </Box>
                  ))}
                </Box>
              ) : (
                <EmptyState
                  icon={AssessmentIcon}
                  title="No competencies found"
                  description="No competency units found for this program."
                />
              )}
            </CardContent>
          </Card>
        </>
      )}

      {!programId && (
        <Box sx={{ py: 6 }}>
          <EmptyState
            icon={AssessmentIcon}
            title="Enter Programme ID"
            description="Enter a programme ID above to view its competency units."
          />
        </Box>
      )}
    </Box>
  );
}
