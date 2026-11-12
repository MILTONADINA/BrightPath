/**
 * Registrar recognition section (feature 90 Screen Requirements item 4; FR-021, FR-025,
 * US-90.11, US-90.13; BR-08). Lists award projections and the recognition fields a
 * transcript may carry. Nothing is published unless a versioned award rule and approved
 * award decision, learner consent and the issuer disclosure policy all permit it; every
 * other case shows as withheld with its reason. Staff-only and online-only.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Divider from '@mui/material/Divider';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { LearnerLookup } from '@/pages/tertiary/standing/LearnerLookup';
import { DecisionEmpty, OnlineOnlyNotice } from '@/pages/tertiary/standing/decision-states';
import { AwardProjectionsList } from './AwardProjectionsList';
import { RecognitionFieldsCheck } from './RecognitionFieldsCheck';

export function RecognitionPanel() {
  const online = useOnlineStatus();
  const [studentId, setStudentId] = useState<string | null>(null);

  return (
    <Card>
      <CardHeader
        title="Recognition"
        subheader="Awards are published only under a versioned award rule, an approved award decision, learner consent and the issuer's disclosure policy. A GPA never publishes anything."
      />
      <CardContent sx={{ display: 'grid', gap: 3 }}>
        <OnlineOnlyNotice online={online} />
        <Box sx={{ display: 'grid', gap: 2 }}>
          <LearnerLookup onSelect={setStudentId} />
          {studentId ? (
            <AwardProjectionsList key={studentId} studentId={studentId} online={online} />
          ) : (
            <DecisionEmpty title="Choose a learner" body="Enter a learner to list their award projections." />
          )}
        </Box>
        <Divider />
        <RecognitionFieldsCheck online={online} />
      </CardContent>
    </Card>
  );
}
