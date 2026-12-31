/**
 * US-32.4: only an authorized human records a source-linked decision
 * (features/feature-32-recruitment.md). The reviewer reads the permitted
 * packet, then records one outcome in a Dialog with criterion-linked reasons
 * and a conflict declaration. The decision is bound to the packet's
 * application version, criteria revision and evidence digest, so stale
 * evidence is refused by the backend. Recording a decision issues no offer,
 * converts nothing and sends no notification. Appeals append, never replace.
 */
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { getReviewerPacket, recordDecision, type DecisionResult } from '@/lib/api/recruitment';
import { AppealsList } from './components/AppealsList';
import { ApplicationPicker } from './components/ApplicationPicker';
import { DecisionDialog, type DecisionDraft } from './components/DecisionDialog';
import { DecisionList } from './components/DecisionList';
import { RecruitmentErrorAlert, RecruitmentPageHeader, RecruitmentStatusGate } from './components/RecruitmentStatus';
import { PacketBody } from './components/ReviewerPacketView';
import { useRequisitionById } from './components/recruitment-queries';
import { useRecruitmentAction } from './components/useRecruitmentIntent';

export default function ApplicantDecision() {
  const queryClient = useQueryClient();
  const [requisitionId, setRequisitionId] = useState<string | null>(null);
  const [applicationId, setApplicationId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [decision, setDecision] = useState<DecisionResult | null>(null);
  const [appealsFor, setAppealsFor] = useState<string | null>(null);
  const { requisition } = useRequisitionById(requisitionId);
  const action = useRecruitmentAction(() => queryClient.invalidateQueries({ queryKey: ['recruitment'] }));

  const packet = useQuery({
    queryKey: ['recruitment', 'packet', applicationId],
    queryFn: () => getReviewerPacket(applicationId as string),
    enabled: applicationId !== null,
  });
  const current = packet.data;
  const canDecide = Boolean(current && current.criteria_revision !== null && current.status !== 'withdrawn');

  const submit = async (draft: DecisionDraft) => {
    if (!current || current.criteria_revision === null || !applicationId) return;
    const criteriaRevision = current.criteria_revision;
    const result = await action.run(
      `decision:${applicationId}:${current.version}:${current.evidence_digest}`,
      (intent) => recordDecision(applicationId, {
        application_version: current.version,
        criteria_revision: criteriaRevision,
        evidence_digest: current.evidence_digest,
        outcome: draft.outcome,
        reasons: draft.reasons,
      }, intent),
    );
    if (result) {
      setDecision(result);
      setAppealsFor(result.id);
      setDialogOpen(false);
    }
  };

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <RecruitmentPageHeader
        title="Decisions"
        description="A person records the decision. Completeness and other facts never decide, rank or recommend."
      />
      <ApplicationPicker
        requisitionId={requisitionId}
        applicationId={applicationId}
        onChange={(next) => {
          setRequisitionId(next.requisitionId);
          setApplicationId(next.applicationId);
          setDecision(null);
          setAppealsFor(null);
        }}
      />
      {action.error !== null && <RecruitmentErrorAlert error={action.error} />}

      {applicationId && (
        <Paper sx={{ p: 2 }} aria-label="Reviewer packet">
          <Typography component="h2" variant="h6" sx={{ mb: 1 }}>Permitted evidence</Typography>
          <RecruitmentStatusGate loading={packet.isLoading} error={packet.error} onRetry={() => { void packet.refetch(); }}>
            {current && <PacketBody packet={current} />}
          </RecruitmentStatusGate>
          {current?.status === 'withdrawn' && (
            <Alert severity="info" sx={{ mt: 1 }}>The applicant withdrew. No decision can be recorded.</Alert>
          )}
          <Button
            variant="contained"
            sx={{ mt: 2 }}
            onClick={() => setDialogOpen(true)}
            disabled={!canDecide || decision !== null || action.busy !== null}
          >
            Record decision
          </Button>
        </Paper>
      )}

      {decision && (
        <Alert severity="success" role="status">
          Decision recorded ({decision.outcome}) against criteria revision {decision.criteria_revision}.
          No offer, notification or account was created.
        </Alert>
      )}

      {applicationId && <DecisionList applicationId={applicationId} onSelect={setAppealsFor} />}
      {appealsFor && <AppealsList decisionId={appealsFor} />}

      <DecisionDialog
        key={`${applicationId ?? 'none'}:${current?.version ?? 0}`}
        open={dialogOpen}
        criteria={requisition?.essential_criteria ?? []}
        busy={action.busy !== null}
        onClose={() => setDialogOpen(false)}
        onSubmit={(draft) => { void submit(draft); }}
      />
    </Box>
  );
}
