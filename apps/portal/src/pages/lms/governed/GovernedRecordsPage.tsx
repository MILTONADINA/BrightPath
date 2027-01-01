/**
 * Features 67 FR-013 and 69 FR-002.a: discussion holds, retention plans and
 * offline quiz proof receipts. A holder drafts and a different named person
 * publishes; the server decides who may do each step.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { useOnline } from '@/pages/academic/versions/academic-version-helpers';
import { DraftForm } from './DraftForm';
import { RecordsTable } from './RecordsTable';
import type { GovernedRow } from './governedApi';
import { COPY, FAMILIES, type Family } from './governedCopy';

export default function GovernedRecordsPage() {
  const online = useOnline();
  const schoolId = useAuth().getCurrentOrganizationId();
  const [family, setFamily] = useState<Family>('discussion-holds');
  const [target, setTarget] = useState<{ row: GovernedRow; ending: boolean } | null>(null);
  return (
    <Box component="main" aria-labelledby="lms-governed-title" sx={{ p: { xs: 2, md: 3 } }}>
      <Typography id="lms-governed-title" variant="h4" component="h1" gutterBottom>
        {COPY.title}
      </Typography>
      {!online && <Alert severity="warning">{COPY.offline}</Alert>}
      <Tabs
        value={family}
        variant="scrollable"
        sx={{ mb: 2 }}
        onChange={(_event, next: Family) => {
          setTarget(null);
          setFamily(next);
        }}
      >
        {Object.entries(FAMILIES).map(([key, spec]) => (
          <Tab key={key} value={key} label={spec.tab} />
        ))}
      </Tabs>
      {schoolId ? (
        // A new school or family starts a new screen: no list or intent is carried over.
        <Box key={`${family}:${schoolId}`}>
          <Typography variant="body2" sx={{ mb: 2 }}>
            {COPY.named(FAMILIES[family].publisher)}
          </Typography>
          <RecordsTable
            family={family}
            schoolId={schoolId}
            online={online}
            onEnd={(row) => setTarget({ row, ending: true })}
            onChange={(row) => setTarget({ row, ending: false })}
          />
          <DraftForm
            key={target ? `${target.row.id}:${target.ending}` : 'new'}
            family={family}
            schoolId={schoolId}
            target={target?.row ?? null}
            ending={target?.ending ?? false}
            online={online}
            onDone={() => setTarget(null)}
          />
        </Box>
      ) : (
        <Alert severity="info">{COPY.noSchool}</Alert>
      )}
    </Box>
  );
}
