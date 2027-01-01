/**
 * Feature 94: evaluate a published transition for one picked school and read the
 * recorded evaluations. A verdict is specification only and enables nothing.
 */
import { useCallback, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { PagedTable } from './PagedTable';
import { SchoolPicker } from './SchoolPicker';
import {
  evaluateSubject,
  failureText,
  fetchEvaluations,
  fetchSubjects,
} from './operator-duties-api';
import { useKeysetList } from './useKeysetList';

/** Keyed by school, so one school's rows never show under another. */
function SchoolEvaluations({ school }: { school: string }) {
  const subjects = useKeysetList(fetchSubjects);
  const fetch = useCallback((cursor: string | null) => fetchEvaluations(school, cursor), [school]);
  const list = useKeysetList(fetch);
  const [subject, setSubject] = useState('');
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const evaluate = async () => {
    setSending(true);
    setFailure(null);
    try {
      await evaluateSubject(school, subject);
      await list.reload();
    } catch (error) {
      setFailure(failureText(error));
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {(failure || subjects.failure) && (
        <Alert severity="error">{failure ?? subjects.failure}</Alert>
      )}
      <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
        <TextField
          select
          size="small"
          label="Published transition"
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          sx={{ minWidth: 280 }}
        >
          {subjects.rows.map((row) => (
            <MenuItem key={row.transition_id} value={row.transition_id}>
              {row.transition_id}
            </MenuItem>
          ))}
        </TextField>
        {subjects.hasMore && <Button onClick={() => void subjects.more()}>More transitions</Button>}
        <Button variant="contained" disabled={!subject || sending} onClick={() => void evaluate()}>
          Evaluate
        </Button>
      </Box>
      <PagedTable
        label="Recorded evaluations"
        headings={['Declaration', 'Verdict', 'Reachability', 'Recorded']}
        rows={list.rows.map((r) => ({
          id: r.id,
          cells: [
            r.declaration_id,
            r.verdict,
            r.reachability_reason,
            new Date(r.created_at).toLocaleString(),
          ],
        }))}
        list={list}
        empty="No evaluation is recorded for this school."
      />
    </>
  );
}

export default function WorkflowEvaluation() {
  const [school, setSchool] = useState('');
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="h5" component="h1">
        Workflow evaluation
      </Typography>
      <Typography variant="body2" color="text.secondary">
        An evaluation is a specification verdict. It enables nothing in any release.
      </Typography>
      <SchoolPicker value={school} onPick={setSchool} />
      {school && <SchoolEvaluations key={school} school={school} />}
    </Box>
  );
}
