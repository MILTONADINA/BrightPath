import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Card,
  CardContent,
  CircularProgress,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { FieldsDialog } from '@/components/governed/FieldsDialog';
import {
  evidenceChoices,
  currentPolicy,
  facts,
  send,
  subjects,
  waiverRules,
  type Fact,
  type FamilyId,
} from './api';
import {
  factBody,
  factFields,
  withdrawable,
  withdrawalBody,
  withdrawalFields,
} from './fact-fields';
import { LoadProblem } from './LoadProblem';

interface Props {
  family: FamilyId;
  personLabel: string;
  programmeId: string;
}

/** One person's records under one programme, and the next decision on them. */
export function RecordsSection({ family, personLabel, programmeId }: Props) {
  const [subjectId, setSubjectId] = useState('');
  const [open, setOpen] = useState(false);
  const [ending, setEnding] = useState<Fact | null>(null);
  const people = useQuery({
    queryKey: ['qualification-subjects', family],
    retry: false,
    queryFn: () => subjects(family),
  });
  const queryKey = ['qualification-facts', family, programmeId, subjectId];
  const records = useQuery({
    queryKey,
    enabled: !!subjectId,
    retry: false,
    queryFn: async () => ({
      policy: await currentPolicy(family, programmeId),
      history: (await facts(family, programmeId, subjectId)).data,
      achievements:
        family === 'prerequisite_waiver' || family === 'achievement'
          ? (await evidenceChoices(family, programmeId, subjectId)).data
          : [],
      rules: family === 'prerequisite_waiver' ? (await waiverRules(programmeId)).data : [],
    }),
  });
  const record = (body: Record<string, unknown>, intentId: string) =>
    send(family, 'facts', {
      ...body,
      intent_id: intentId,
      programme_id: programmeId,
      subject_id: subjectId,
    });
  if (people.isPending) return <CircularProgress aria-label="Loading" />;
  if (people.isError)
    return <LoadProblem error={people.error} retry={() => void people.refetch()} />;
  return (
    <Stack spacing={2}>
      <Typography variant="subtitle1" component="h2">
        Records
      </Typography>
      <TextField
        select
        fullWidth
        label={personLabel}
        value={subjectId}
        onChange={(e) => setSubjectId(e.target.value)}
        helperText={!people.data.data.length ? 'No eligible people.' : undefined}
      >
        {people.data.data.map((p) => (
          <MenuItem key={p.id} value={p.id}>
            {p.label}
          </MenuItem>
        ))}
      </TextField>
      {subjectId && records.isLoading && <CircularProgress aria-label="Loading" />}
      {records.isError && (
        <LoadProblem error={records.error} retry={() => void records.refetch()} />
      )}
      {records.isSuccess && (
        <>
          {records.data.policy &&
          (family === 'achievement' || family === 'prerequisite_waiver') &&
          !records.data.achievements.length ? (
            <Alert severity="info">No current published evidence is available.</Alert>
          ) : records.data.policy ? (
            <Button variant="contained" sx={{ minHeight: 48 }} onClick={() => setOpen(true)}>
              Record a decision
            </Button>
          ) : (
            <Alert severity="info">Publish codes before recording a decision.</Alert>
          )}
          {records.data.history.length === 0 && (
            <Typography color="text.secondary">No records yet.</Typography>
          )}
          {records.data.history.map((fact) => (
            <Card key={fact.id} variant="outlined">
              <CardContent>
                <Typography variant="subtitle2">
                  {fact.criterion}
                  {fact.rule_course_key && ` for ${fact.rule_course_key}`}: {fact.state} (version{' '}
                  {fact.version})
                </Typography>
                <Typography variant="body2">
                  Valid until {fact.effective_to.slice(0, 10)}
                </Typography>
                <Typography variant="body2">{fact.reason}</Typography>
                {withdrawable(fact, records.data.history) && (
                  <Button sx={{ minHeight: 48 }} onClick={() => setEnding(fact)}>
                    Withdraw
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
          {open && records.data.policy && (
            <FieldsDialog
              title="Record a decision"
              submitLabel="Record"
              fields={factFields(
                family,
                records.data.policy.codes,
                records.data.achievements,
                records.data.rules
              )}
              onClose={() => setOpen(false)}
              onSubmit={(values, intentId) =>
                record(factBody(family, values, records.data.history, records.data.rules), intentId)
              }
              invalidate={queryKey}
            />
          )}
          {ending && (
            <FieldsDialog
              title={`Withdraw ${ending.criterion}`}
              submitLabel="Withdraw"
              fields={withdrawalFields()}
              onClose={() => setEnding(null)}
              onSubmit={(values, intentId) => record(withdrawalBody(ending, values), intentId)}
              invalidate={queryKey}
            />
          )}
        </>
      )}
    </Stack>
  );
}
