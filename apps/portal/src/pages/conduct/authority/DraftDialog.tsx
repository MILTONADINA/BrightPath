/** One draft for a second person. The intent id stays while the content does. */
import { useRef, useState } from 'react';
import { useInfiniteQuery, useMutation } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { createDraft, fetchSafetyMeasures, type DraftKind } from '@/lib/api/disciplinary/conduct-authority';
import type { ConductPartition } from '@/lib/api/disciplinary/conduct';
import { PARTITION_PURPOSE } from '../conduct-copy';
import { CandidateField } from './CandidateField';
import { RecordField } from './RecordField';
import { AuthorityReadError } from './AuthorityFrame';
import { ceremonyErrorText, COPY, formatDay } from './authority-copy';

function MeasureField({ schoolId, value, onChange }: { schoolId: string; value: string; onChange: (id: string) => void }) {
  const query = useInfiniteQuery({
    queryKey: ['conduct-safety-measures', schoolId],
    queryFn: ({ pageParam }) => fetchSafetyMeasures(schoolId, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  if (query.isError && !query.data) {
    return <AuthorityReadError error={query.error} onRetry={() => void query.refetch()} />;
  }
  const rows = query.data?.pages.flatMap((page) => page.data) ?? [];
  return (
    <>
      <TextField select required label="Safety measure" value={value} onChange={(e) => onChange(e.target.value)}>
        {rows.map((row) => (
          <MenuItem key={row.id} value={row.id}>
            {row.learner_name ?? 'Name not recorded'}, review by {formatDay(row.review_by, 'an unrecorded date')}
          </MenuItem>
        ))}
      </TextField>
      {query.hasNextPage && (
        <Button onClick={() => void query.fetchNextPage()} sx={{ minBlockSize: 48 }}>
          {COPY.more}
        </Button>
      )}
    </>
  );
}

export function DraftDialog({
  schoolId,
  kind,
  onClose,
  onDone,
}: {
  schoolId: string;
  kind: DraftKind;
  onClose: () => void;
  onDone: () => void;
}) {
  const [person, setPerson] = useState('');
  const [measure, setMeasure] = useState('');
  const [record, setRecord] = useState('');
  const [partition, setPartition] = useState<ConductPartition>('allegation');
  const [ends, setEnds] = useState('');
  const intent = useRef<Map<string, string>>(new Map());
  const ready = person !== '' && (kind === 'PURPOSE' ? ends !== '' : measure !== '');
  const save = useMutation({
    mutationFn: async () => {
      const content = {
        kind,
        principal_id: person,
        reason_code: 'school_policy',
        ...(kind === 'PURPOSE'
          ? { partition, expires_at: new Date(ends).toISOString(), ...(record ? { incident_id: record } : {}) }
          : { measure_id: measure }),
      };
      // One content, one intent: an undone edit gets its first id back.
      const key = JSON.stringify(content);
      const id = intent.current.get(key) ?? crypto.randomUUID();
      intent.current.set(key, id);
      await createDraft(schoolId, { ...content, intent_id: id });
    },
    onSuccess: onDone,
  });
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="draft-title">
      <DialogTitle id="draft-title">Draft for a second person</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <CandidateField schoolId={schoolId} value={person} onChange={setPerson} />
          {kind === 'MEASURE' ? (
            <MeasureField schoolId={schoolId} value={measure} onChange={setMeasure} />
          ) : (
            <>
              <TextField select label="Purpose" value={partition} onChange={(e) => setPartition(e.target.value as ConductPartition)}>
                {Object.entries(PARTITION_PURPOSE).map(([value, label]) => (
                  <MenuItem key={value} value={value}>
                    {label}
                  </MenuItem>
                ))}
              </TextField>
              <RecordField schoolId={schoolId} value={record} onChange={setRecord} />
              <TextField required type="datetime-local" label="Ends" value={ends} onChange={(e) => setEnds(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
            </>
          )}
          {save.isError && (
            <Alert severity="error" role="alert">
              {ceremonyErrorText(save.error)}
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} sx={{ minBlockSize: 48 }}>
          Cancel
        </Button>
        <Button variant="contained" disabled={!ready || save.isPending} onClick={() => save.mutate()} sx={{ minBlockSize: 48 }}>
          Save draft
        </Button>
      </DialogActions>
    </Dialog>
  );
}
