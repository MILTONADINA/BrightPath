/**
 * J067/J068 (feature 52 FR-023): build a report from the server's closed list
 * of fields, save it, run it. The server offers and re-checks every field.
 */
import { useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  FormControlLabel,
  FormGroup,
  List,
  ListItem,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/shared/PageHeader';
import { useAuth } from '@/contexts/AuthContext';
import {
  fetchReportFields,
  fetchSavedReports,
  saveReport,
  type NewReport,
  type SavedReport,
} from '@/lib/api/custom-reports';
import { ReportResults } from './ReportResults';

const DATASET_LABEL: Record<string, string> = {
  transcript_requests: 'Transcript requests',
  departments: 'Departments',
};
const STATUSES = ['pending', 'processing', 'ready', 'delivered', 'rejected'];

function Builder({ school }: { school: string }) {
  const client = useQueryClient();
  const [name, setName] = useState('');
  const [dataset, setDataset] = useState('');
  const [chosen, setChosen] = useState<string[]>([]);
  const [status, setStatus] = useState('');
  const [cursors, setCursors] = useState<string[]>([]);
  const [open, setOpen] = useState<SavedReport>();
  const cursor = cursors[cursors.length - 1];
  // One intent for one content, through step-up, a lost answer and an undone edit.
  const intents = useRef(new Map<string, string>());
  const fields = useQuery({
    queryKey: ['custom-report-fields', school],
    queryFn: fetchReportFields,
    retry: false,
  });
  const saved = useQuery({
    queryKey: ['custom-reports', school, cursor],
    queryFn: () => fetchSavedReports(cursor),
    retry: false,
  });
  const save = useMutation({
    mutationFn: (report: NewReport) => {
      const content = JSON.stringify(report);
      const intent = intents.current.get(content) ?? crypto.randomUUID();
      intents.current.set(content, intent);
      return saveReport(intent, report);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['custom-reports', school] }),
  });
  if (fields.isError || saved.isError)
    return (
      <Alert
        severity="error"
        action={
          <Button
            onClick={() => {
              void fields.refetch();
              void saved.refetch();
            }}
          >
            Try again
          </Button>
        }
      >
        Could not load. Try again.
      </Alert>
    );
  if (!fields.data || !saved.data) return <CircularProgress aria-label="Loading reports" />;
  const datasets = [...new Set(fields.data.map((f) => f.dataset))];
  const choices = fields.data.filter((f) => f.dataset === dataset);
  const next = saved.data.next_cursor;
  const submit = () =>
    save.mutate({
      name: name.trim(),
      dataset,
      // Catalogue order, so the same ticks are the same content.
      fields: choices.filter((f) => chosen.includes(f.key)).map((f) => f.key),
      ...(status && dataset === 'transcript_requests' ? { status_filter: status } : {}),
    });
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <TextField label="Report name" value={name} onChange={(e) => setName(e.target.value)} />
      <TextField
        select
        label="Records"
        value={dataset}
        onChange={(e) => {
          setDataset(e.target.value);
          setChosen([]);
        }}
      >
        {datasets.map((id) => (
          <MenuItem key={id} value={id}>
            {DATASET_LABEL[id] ?? id}
          </MenuItem>
        ))}
      </TextField>
      <FormGroup>
        {choices.map((f) => (
          <FormControlLabel
            key={f.key}
            label={f.label}
            control={
              <Checkbox
                checked={chosen.includes(f.key)}
                onChange={(_, on) =>
                  setChosen(on ? [...chosen, f.key] : chosen.filter((k) => k !== f.key))
                }
              />
            }
          />
        ))}
      </FormGroup>
      {dataset === 'transcript_requests' && (
        <TextField select label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <MenuItem value="">Any</MenuItem>
          {STATUSES.map((s) => (
            <MenuItem key={s} value={s}>
              {s}
            </MenuItem>
          ))}
        </TextField>
      )}
      {save.isError && <Alert severity="error">The report was not saved.</Alert>}
      {save.isSuccess && <Alert severity="success">The report was saved.</Alert>}
      <Button
        variant="contained"
        disabled={!name.trim() || !chosen.length || save.isPending}
        onClick={submit}
      >
        Save report
      </Button>
      <Typography variant="h6">My saved reports</Typography>
      {saved.data.items.length === 0 && <Typography>You have no saved reports.</Typography>}
      <List>
        {saved.data.items.map((report) => (
          <ListItem
            key={report.id}
            secondaryAction={
              <Button aria-label={`Run ${report.name}`} onClick={() => setOpen(report)}>
                Run
              </Button>
            }
          >
            {report.name}
          </ListItem>
        ))}
      </List>
      <Button disabled={cursors.length === 0} onClick={() => setCursors(cursors.slice(0, -1))}>
        Previous reports
      </Button>
      <Button disabled={!next} onClick={() => next && setCursors([...cursors, next])}>
        More reports
      </Button>
      {open && <ReportResults key={open.id} report={open} />}
    </Box>
  );
}

export default function SchoolCustomReports() {
  const { profile } = useAuth();
  const school = profile?.organization_id ?? 'none';
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Custom Reports" description="Reports from the records you may read." />
      {/* Keyed by school, so no list of another school is shown. */}
      <Builder key={school} school={school} />
    </Box>
  );
}
