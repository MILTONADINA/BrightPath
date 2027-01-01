import { useState } from 'react';
import { Alert, Stack, Tab, Tabs, Typography } from '@mui/material';
import { useActingSchool } from '@/pages/academic/enrolment/useActingSchool';
import { AssessorQualificationTab } from './AssessorQualificationTab';
import { InvalidationTab } from './InvalidationTab';
import { RuleTab } from './RuleTab';

const TABS = [
  { label: 'Assessor qualifications', Panel: AssessorQualificationTab },
  { label: 'Competency rules', Panel: RuleTab },
  { label: 'Outcome invalidations', Panel: InvalidationTab },
];

export default function TvetGovernedPage() {
  const { organizationId, personId, ownGrants } = useActingSchool();
  const [tab, setTab] = useState(0);
  const { Panel } = TABS[tab];
  return (
    <Stack spacing={2}>
      <Typography variant="h4" component="h1">
        Competency approvals
      </Typography>
      {!organizationId ? (
        <Alert severity="info">
          {ownGrants.isLoading ? 'Loading school…' : 'Choose an acting school first.'}
        </Alert>
      ) : (
        <>
          <Tabs
            aria-label="Competency approvals"
            value={tab}
            variant="scrollable"
            onChange={(_, value: number) => setTab(value)}
          >
            {TABS.map(({ label }) => (
              <Tab key={label} label={label} />
            ))}
          </Tabs>
          <Panel schoolId={organizationId} personId={personId} />
        </>
      )}
    </Stack>
  );
}
