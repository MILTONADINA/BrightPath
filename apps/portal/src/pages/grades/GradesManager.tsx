/**
 * Grades Manager (/grades/manager)
 * View assessments and run the feature-01 publication lifecycle for one
 * assessment: publish an approved version to authorized staff, correct or
 * withdraw a published grade, inspect history and (only when the school's
 * signed policy has an appeal stage) file and decide appeals (FR-009..FR-012).
 * Feature 90 (registrar / academic office): configure the grading scale
 * version, the GPA rule version and GPA projections.
 */
import { useState } from "react";
import { useGuardedLeave } from '@/hooks/useUnsavedInputGuard';
import Button from "@mui/material/Button";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Divider from "@mui/material/Divider";
import TextField from "@mui/material/TextField";
import TablePagination from "@mui/material/TablePagination";
import { GradingScaleEditor } from "./scale/GradingScaleEditor";
import { GpaRuleEditor } from "./gpa/GpaRuleEditor";
import { GpaProjectionViewer } from "./gpa/GpaProjectionViewer";

import GradeIcon from "@mui/icons-material/Grade";
import { ErrorState } from "@/components/shared/ErrorState";
import AssignmentIcon from "@mui/icons-material/Assignment";
import PublishIcon from "@mui/icons-material/Publish";
import DraftsIcon from "@mui/icons-material/Drafts";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useGrades } from "@/hooks/useGrades";
import type { Assessment } from "@/lib/api/grades";
import {
  CURRENT_APPEAL_STAGE_SIGNAL,
  AwaitingPublicationPanel,
  GradeLifecycleWorkspace,
  isAppealStageEnabled,
} from "@/components/grades/lifecycle-publication";
import GradesTable from "@/components/assessments/GradesTable";
import { SubmittedGradesPanel } from "@/components/grades/lifecycle-review/SubmittedGradesPanel";
import { useIsOperationAdmitted } from "@/components/navigation/capability-projection/useCapabilityProjection";

import Box from "@mui/material/Box";

type ManagerTab = "assessments" | "submitted" | "awaiting" | "published" | "scale" | "gpa";

export default function GradesManager() {
  const [chosenTab, setTab] = useState<ManagerTab>("assessments");
  const leave = useGuardedLeave();
  // FR-019: the grade list is offered on the admitted operation, never a role
  // label. A projection that stops admitting it takes the list away again.
  const listAdmitted = useIsOperationAdmitted("BP-GRADE-PUBLISH-001");
  // FR-021: the approver's section.
  const reviewAdmitted = useIsOperationAdmitted("BP-GRADE-APPROVE-001");
  const publisherTab = chosenTab === "awaiting" || chosenTab === "published";
  const offered = (!publisherTab || listAdmitted) && (chosenTab !== "submitted" || reviewAdmitted);
  const tab = offered ? chosenTab : "assessments";
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Grades Manager" description="View and manage student grades" />
      <Tabs value={tab} onChange={(_, value: ManagerTab) => { void leave(async () => setTab(value)); }} aria-label="Grades manager sections">
        <Tab value="assessments" label="Assessments" id="grades-tab-assessments" aria-controls="grades-panel-assessments" />
        {reviewAdmitted && <Tab value="submitted" label="Submitted grades" id="grades-tab-submitted" aria-controls="grades-panel-submitted" />}
        {listAdmitted && <Tab value="awaiting" label="Awaiting publication" id="grades-tab-awaiting" aria-controls="grades-panel-awaiting" />}
        {listAdmitted && <Tab value="published" label="Published grades" id="grades-tab-published" aria-controls="grades-panel-published" />}
        <Tab value="scale" label="Grading scale" id="grades-tab-scale" aria-controls="grades-panel-scale" />
        <Tab value="gpa" label="GPA rule and projections" id="grades-tab-gpa" aria-controls="grades-panel-gpa" />
      </Tabs>
      <Box role="tabpanel" id={`grades-panel-${tab}`} aria-labelledby={`grades-tab-${tab}`}>
        {tab === "assessments" && <AssessmentsOverview />}
        {tab === "submitted" && <SubmittedGradesPanel />}
        {tab === "awaiting" && <AwaitingPublicationPanel />}
        {tab === "published" && <GradesTable searchQuery="" />}
        {tab === "scale" && <GradingScaleEditor />}
        {tab === "gpa" && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <GpaRuleEditor />
            <Divider />
            <GpaProjectionViewer />
          </Box>
        )}
      </Box>
    </Box>
  );
}

const PAGE_SIZE = 30;

function AssessmentsOverview() {
  const { data: grades, isLoading, error: gradesError } = useGrades();
  const [lifecycleAssessmentId, setLifecycleAssessmentId] = useState<string | null>(null);
  const [find, setFind] = useState('');
  const [page, setPage] = useState(0);
  const leave = useGuardedLeave();
  // Deny by default: the Appeals tab exists only on an explicit server signal.
  const appealStageEnabled = isAppealStageEnabled(CURRENT_APPEAL_STAGE_SIGNAL);

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }


  // Error state
  if (gradesError) {
    return (
      <ErrorState
        error={gradesError}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  // GET /assessments returns assessment rows (name/type/max_marks/weight/status);
  // per-student scores live in the `grades` table, not on an assessment row.
  const typedGrades = (grades || []) as Assessment[];
  const published = typedGrades.filter(g => g.status === "published");
  const drafts = typedGrades.filter(g => g.status === "draft");
  const released = typedGrades.filter(g => g.status === "released");
  // Every assessment is reachable (J053, J054): the hook holds all of them.
  const wanted = find.trim().toLocaleLowerCase();
  const matching = typedGrades.filter(a => a.name.toLocaleLowerCase().includes(wanted));
  const shownPage = Math.min(page, Math.max(0, Math.ceil(matching.length / PAGE_SIZE) - 1));
  const lifecycleAssessment = typedGrades.find(g => g.id === lifecycleAssessmentId) ?? null;

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { draft: "warning", published: "success", submitted: "secondary", verified: "secondary", released: "success" };
  const typeColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { cat: "secondary", exam: "destructive", quiz: "secondary", assignment: "success", project: "warning", practical: "secondary" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Assessments</CardTitle>
            <GradeIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedGrades.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Published</CardTitle>
            <PublishIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{published.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Drafts</CardTitle>
            <DraftsIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{drafts.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Released</CardTitle>
            <AssignmentIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{released.length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Grades</CardTitle><CardDescription>{typedGrades.length} records</CardDescription></CardHeader>
        <CardContent>
          {typedGrades.length > 0 ? (
            <>
            <TextField size="small" label="Find an assessment by name" value={find} onChange={(e) => { setFind(e.target.value); setPage(0); }} sx={{ mb: 2 }} />
            <Table>
              <TableHeader><TableRow><TableHead>Assessment</TableHead><TableHead>Type</TableHead><TableHead sx={{ textAlign: 'center' }}>Max Marks</TableHead><TableHead sx={{ textAlign: 'center' }}>Weight</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead><TableHead sx={{ textAlign: 'center' }}>Publication</TableHead></TableRow></TableHeader>
              <TableBody>
                {matching.slice(shownPage * PAGE_SIZE, (shownPage + 1) * PAGE_SIZE).map((a) => (
                  <TableRow key={a.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{a.name}</TableCell>
                    <TableCell><Badge variant={typeColors[a.type] || "outline"}>{a.type}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{a.max_marks}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{a.weight}%</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[a.status] || "outline"}>{a.status}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Button size="small" variant={lifecycleAssessmentId === a.id ? "contained" : "outlined"} onClick={() => { void leave(async () => setLifecycleAssessmentId(a.id)); }} aria-label={`Manage publication for ${a.name}`}>
                        Manage
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <TablePagination component="div" count={matching.length} page={shownPage} rowsPerPage={PAGE_SIZE} rowsPerPageOptions={[PAGE_SIZE]} onPageChange={(_, next) => setPage(next)} />
            </>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><GradeIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No grades</p></Box>)}
        </CardContent>
      </Card>

      {lifecycleAssessment && (
        <Card data-testid="lifecycle-card">
          <CardHeader>
            <CardTitle>Publication, corrections and history: {lifecycleAssessment.name}</CardTitle>
            <CardDescription>Published grades are visible to this school&apos;s authorized staff only.</CardDescription>
          </CardHeader>
          <CardContent>
            <GradeLifecycleWorkspace key={lifecycleAssessment.id} assessmentId={lifecycleAssessment.id} appealStageEnabled={appealStageEnabled} />
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
