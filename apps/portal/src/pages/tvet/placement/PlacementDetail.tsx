/**
 * TVET placement detail (feature 92 portal halves of US-92.1, US-92.2,
 * US-92.3, US-92.5 and US-92.6). Online-only portal view over the NestJS API
 * (no Supabase calls). One screen per placement: lifecycle stepper, evidence
 * checklist, approve/start decisions, assessment, outcome and results.
 *
 * States: loading skeleton; not found / denied / disabled; error with retry;
 * conflict (stale version: reload); under review (revoked authority).
 */
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { PageHeader } from '@/components/shared/PageHeader';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { tenantToday } from '@/lib/date/tenant-day';
import type {
  AssessmentComponentOutcome,
  PlacementEvidenceGap,
  PlacementOutcomeRecord,
} from '@/lib/api/tvet/placement-detail';
import { usePlacementRecord, usePlacementResultProjection } from '@/hooks/useTvet/placementDetail';
import { classifyPlacementError } from './placementErrors';
import { STATUS_LABEL } from './placementCopy';
import { PlacementStepper } from './PlacementStepper';
import { EvidenceChecklist } from './EvidenceChecklist';
import { PlacementTransitions } from './PlacementTransitions';
import { AssessmentPanel } from './AssessmentPanel';
import { OutcomePanel } from './OutcomePanel';
import { ResultsPanel } from './ResultsPanel';
import { LoadErrorView, PlacementDetailSkeleton } from './PlacementStateViews';

export interface PlacementDetailProps {
  /** Overrides the route param (used by tests and embedding). */
  placementId?: string;
}

export default function PlacementDetail({ placementId }: PlacementDetailProps) {
  const params = useParams<{ attachmentId: string }>();
  const id = placementId ?? params.attachmentId ?? '';
  const { locale } = useTenantConfig();
  const today = tenantToday(locale?.timezone);
  const placement = usePlacementRecord(id);
  const projection = usePlacementResultProjection(id);
  const [gaps, setGaps] = useState<PlacementEvidenceGap[] | null>(null);
  const [assessmentOutcomes, setAssessmentOutcomes] = useState<AssessmentComponentOutcome[]>([]);
  const [sessionOutcome, setSessionOutcome] = useState<PlacementOutcomeRecord | null>(null);

  const header = (
    <PageHeader
      title="Placement detail"
      breadcrumbs={[{ label: 'Industry attachments', href: '/tvet/attachments' }, { label: 'Placement' }]}
    />
  );

  if (!id) {
    return (
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        {header}
        <Typography sx={{ mt: 2 }}>No placement selected.</Typography>
      </Box>
    );
  }
  if (placement.isLoading) return <PlacementDetailSkeleton />;
  if (placement.error || !placement.data) {
    return (
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        {header}
        <Box sx={{ mt: 2 }}>
          <LoadErrorView
            error={classifyPlacementError(placement.error ?? { response: { status: 404 } })}
            onRetry={() => void placement.refetch()}
          />
        </Box>
      </Box>
    );
  }

  const p = placement.data;
  const reload = () => { setGaps(null); void placement.refetch(); void projection.refetch(); };
  const learner = p.students ? `${p.students.first_name} ${p.students.last_name}` : 'Learner';
  const hasOutcome = !!projection.data && projection.data.state !== 'none';
  const passedAtApproval = !!p.status && p.status !== 'pending';

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1200, mx: 'auto' }}>
      {header}
      <Typography variant="h5" component="p" sx={{ mt: 2 }}>
        {learner} at {p.company_name}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {STATUS_LABEL[p.status ?? ''] ?? p.status ?? 'Unknown status'} · Planned {p.start_date.slice(0, 10)} to{' '}
        {p.end_date.slice(0, 10)} · Version {p.placement_version ?? 'unknown'}
      </Typography>

      {p.under_review && (
        <Alert severity="warning" role="status" sx={{ mt: 2 }}>
          <AlertTitle>Under review</AlertTitle>
          The site or plan authority for this placement is no longer current, so it has not started. It stays under
          review until current authority is revalidated at start.
        </Alert>
      )}

      <PlacementStepper
        status={p.status}
        underReview={!!p.under_review}
        hasOutcome={hasOutcome}
        evidenceBlocked={!!gaps && gaps.length > 0}
      />

      <EvidenceChecklist placementId={p.id} gaps={gaps} passedAtApproval={passedAtApproval} onCheckAgain={() => setGaps(null)} />

      <PlacementTransitions placement={p} gaps={gaps} onGaps={setGaps} onReload={reload} />

      <AssessmentPanel placement={p} onRecorded={(o) => setAssessmentOutcomes((prev) => [...prev, ...o])} />

      <OutcomePanel
        placement={p}
        today={today}
        assessmentOutcomes={assessmentOutcomes}
        onRecorded={setSessionOutcome}
        onReload={reload}
      />

      <ResultsPanel placementId={p.id} sessionOutcome={sessionOutcome} />
    </Box>
  );
}
