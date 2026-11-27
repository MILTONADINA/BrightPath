/**
 * FR-023 / FR-028 / US-90.12: a learner's standing as reasoned decisions only. The
 * latest decision comes from GET /grades/students/:id/standing (minimum projection);
 * decisions and appeals recorded in this session show their full reason, evidence,
 * notice and appeal state from the immutable rows the backend returned.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import type { StandingAppealRecord, StandingDecision } from '@/lib/api/academic-decisions';
import { useStudentStanding } from '@/hooks/useAcademicDecisions';
import { DecisionEmpty, DecisionErrorNotice, DecisionSkeleton } from './decision-states';
import { RecordDecisionDialog } from './RecordDecisionDialog';
import { StandingDecisionCard } from './StandingDecisionCard';
import { formatDateTime, standingCodeLabel } from './standing-labels';

export function StandingPanel({ studentId, online }: { studentId: string; online: boolean }) {
  const standing = useStudentStanding(studentId);
  const [recordOpen, setRecordOpen] = useState(false);
  const [decisions, setDecisions] = useState<StandingDecision[]>([]);
  const [appeals, setAppeals] = useState<StandingAppealRecord[]>([]);

  const forStudent = decisions.filter((d) => d.student_id === studentId);
  const latest = standing.data ?? null;
  const latestInSession = latest ? forStudent.some((d) => d.id === latest.decision_id) : false;

  const addDecision = (row: StandingDecision) =>
    setDecisions((prev) => [row, ...prev.filter((d) => d.id !== row.id)]);
  const addAppeal = (row: StandingAppealRecord) =>
    setAppeals((prev) => [row, ...prev.filter((a) => a.id !== row.id)]);

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Typography component="h2" variant="h6">Standing decisions</Typography>
        <Button variant="contained" disabled={!online} onClick={() => setRecordOpen(true)}>
          Record standing decision
        </Button>
      </Box>

      {standing.isLoading && <DecisionSkeleton label="Loading standing decision" />}

      {standing.error && (
        <DecisionErrorNotice error={standing.error}
          onRetry={() => void standing.refetch()} onReload={() => void standing.refetch()} />
      )}

      {!standing.isLoading && !standing.error && !latest && forStudent.length === 0 && (
        <DecisionEmpty title="No standing decision"
          body="No standing decision has been recorded for this learner. Standing is never inferred from a GPA." />
      )}

      {latest && !latestInSession && (
        <Card variant="outlined" data-testid="standing-latest-projection">
          <CardContent sx={{ display: 'grid', gap: 1 }}>
            <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>
              Latest decision: {standingCodeLabel(latest.academic_standing)}
            </Typography>
            <Typography variant="body2">Effective {formatDateTime(latest.effective_at)}</Typography>
            <Typography variant="body2" color="text.secondary">Decision reference {latest.decision_id}</Typography>
            <Alert severity="info">
              The reason, evidence, notice and appeal record for this decision are held in the
              decision record. This view receives only the minimum standing reference.
            </Alert>
          </CardContent>
        </Card>
      )}

      {forStudent.map((decision) => (
        <StandingDecisionCard key={decision.id} decision={decision} appeals={appeals}
          online={online} onAppealRecorded={addAppeal} />
      ))}

      <RecordDecisionDialog open={recordOpen} studentId={studentId} online={online}
        onClose={() => setRecordOpen(false)} onRecorded={addDecision} />
    </Box>
  );
}
