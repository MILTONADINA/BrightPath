/**
 * Feature 94: the committed transition records of one picked school. Control-plane
 * facts only: no actor and no reason.
 */
import { useCallback, useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { PagedTable } from './PagedTable';
import { SchoolPicker } from './SchoolPicker';
import { fetchRecords } from './operator-duties-api';
import { useKeysetList } from './useKeysetList';

function SchoolRecords({ school }: { school: string }) {
  const fetch = useCallback((cursor: string | null) => fetchRecords(school, cursor), [school]);
  const list = useKeysetList(fetch);
  return (
    <PagedTable
      label="Transition records"
      headings={['Transition', 'Aggregate', 'Version', 'Intent', 'Committed']}
      rows={list.rows.map((r) => ({
        id: r.id,
        cells: [
          r.transition_id,
          r.aggregate_type,
          r.result_version,
          r.intent_id,
          new Date(r.created_at).toLocaleString(),
        ],
      }))}
      list={list}
      empty="No transition is recorded for this school."
    />
  );
}

export default function WorkflowRecords() {
  const [school, setSchool] = useState('');
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="h5" component="h1">
        Workflow records
      </Typography>
      <SchoolPicker value={school} onPick={setSchool} />
      {school && <SchoolRecords key={school} school={school} />}
    </Box>
  );
}
