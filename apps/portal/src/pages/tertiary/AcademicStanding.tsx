/**
 * Academic Standing decisions (routed /tertiary/gpa).
 *
 * FR-023 / FR-028 / US-90.12 (BP-BLUEPRINT-0590-001), BR-07 / BR-08: standing is shown
 * only as reasoned, appealable decisions recorded by a current authorized actor, with
 * reason, evidence, notice and appeal state. This page no longer reads a GPA record and
 * renders no GPA-derived standing or honour label ("Dean's List", "President's List",
 * probation from a GPA) — those were retired with `standingFromGpa`.
 *
 * Staff-only: learner/guardian appeal filing stays out of this surface (LB-08, P3).
 * Online-only: no decision is queued offline.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import { PageHeader } from '@/components/shared/PageHeader';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { LearnerLookup } from './standing/LearnerLookup';
import { OnlineOnlyNotice, DecisionEmpty } from './standing/decision-states';
import { StandingPanel } from './standing/StandingPanel';

export default function AcademicStanding() {
  const online = useOnlineStatus();
  const [studentId, setStudentId] = useState<string | null>(null);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Academic Standing"
        description="Reasoned standing decisions with evidence, notice and appeal. Standing is never set from a GPA."
      />
      <OnlineOnlyNotice online={online} />
      <Card>
        <CardContent>
          <LearnerLookup onSelect={setStudentId} />
        </CardContent>
      </Card>
      {studentId ? (
        <StandingPanel key={studentId} studentId={studentId} online={online} />
      ) : (
        <DecisionEmpty
          title="Choose a learner"
          body="Enter a learner to view or record their standing decisions."
        />
      )}
    </Box>
  );
}
