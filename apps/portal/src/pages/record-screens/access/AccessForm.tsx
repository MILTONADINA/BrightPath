import { useState, type FormEvent } from 'react';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { ChoiceField, Failure } from '../RecordStates';
import { useAccessPage, type Scope, type Picker, type Row, type Target } from './access-page';
import { copy } from './strings';

function Reference({
  scope,
  view,
  selected,
  choose,
  studentId,
}: {
  scope: Scope;
  view: Picker;
  selected?: Row;
  choose: (item?: Row) => void;
  studentId?: string;
}) {
  const query = useAccessPage(scope, view, studentId);
  const rows = query.data?.pages.flatMap((page) => page.data) ?? [];
  if (query.isError) return <Failure error={query.error} />;
  if (query.isLoading) return <Typography role="status">{copy.loading}</Typography>;
  if (!rows.length) return <Typography>{copy.noChoices[view]}</Typography>;
  return (
    <>
      <ChoiceField
        label={copy[view]}
        value={selected?.id ?? ''}
        onChange={(id) => choose(rows.find((row) => row.id === id))}
        choices={rows.map((row) => ({ value: row.id, label: row.label }))}
      />
      {query.hasNextPage && (
        <Button disabled={query.isFetching} onClick={() => void query.fetchNextPage()}>
          {copy.more}
        </Button>
      )}
    </>
  );
}

interface Props {
  scope: Scope;
  withdrawal?: Row;
  busy: boolean;
  cancel: () => void;
  send: (body: object) => void;
}
export function AccessForm({ scope, withdrawal, busy, cancel, send }: Props) {
  const subject = scope.family === 'guardian_access' ? 'guardian' : 'accommodation';
  const [kind, setKind] = useState<Target>('policy');
  const target = withdrawal?.target ?? kind;
  const [student, setStudent] = useState<Row>();
  const [policy, setPolicy] = useState<Row>();
  const [guardian, setGuardian] = useState<Row>();
  const [material, setMaterial] = useState<Row>();
  const [level, setLevel] = useState('');
  const [invalid, setInvalid] = useState(false);
  const ready =
    withdrawal ||
    target === 'policy' ||
    (student && policy && (target !== 'guardian' || (guardian && material && level)));
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !ready) return;
    const fields = new FormData(event.currentTarget);
    const text = (key: string) => String(fields.get(key) ?? '').trim();
    const from = new Date(text('from'));
    const until = new Date(text('until'));
    if (!(from < until)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    send({
      target,
      state: withdrawal ? 'revoked' : 'approved',
      ...(target !== 'policy' && {
        studentId: withdrawal?.studentId ?? student?.id,
        policyId: withdrawal?.policyId ?? policy?.id,
      }),
      ...(target === 'guardian' && {
        guardianUserId: withdrawal?.guardianUserId ?? guardian?.id,
        materialId: withdrawal?.materialId ?? material?.id,
        publicationVersion: withdrawal?.publicationVersion ?? material?.version,
        releaseProfileVersion: withdrawal?.releaseProfileVersion ?? material?.profile,
        projection: withdrawal?.projection ?? level,
      }),
      content: withdrawal?.content ?? text('terms'),
      reason: text('reason'),
      evidence: text('evidence'),
      provenance: text('provenance'),
      from: from.toISOString(),
      until: until.toISOString(),
    });
  }
  return (
    <Stack component="form" spacing={2} onSubmit={submit}>
      {withdrawal ? (
        <>
          <Typography>
            {copy.withdraw}: {withdrawal.label}
          </Typography>
          <Button disabled={busy} onClick={cancel}>
            {copy.cancel}
          </Button>
        </>
      ) : (
        <>
          <ChoiceField
            label={copy.target}
            value={kind}
            onChange={(value) => setKind(value === 'policy' ? 'policy' : subject)}
            choices={[
              { value: 'policy', label: copy.policy },
              { value: subject, label: copy[subject] },
            ]}
          />
          {kind !== 'policy' && (
            <>
              <Reference scope={scope} view="policies" selected={policy} choose={setPolicy} />
              <Reference
                scope={scope}
                view="students"
                selected={student}
                choose={(row) => {
                  setStudent(row);
                  setGuardian(undefined);
                }}
              />
            </>
          )}
          {kind === 'guardian' && (
            <>
              <Reference
                scope={scope}
                view="guardians"
                studentId={student?.id}
                selected={guardian}
                choose={setGuardian}
              />
              <Reference scope={scope} view="materials" selected={material} choose={setMaterial} />
              <ChoiceField
                label={copy.projection}
                value={level}
                onChange={setLevel}
                choices={['summary', 'content'].map((value) => ({
                  value,
                  label: value === 'summary' ? copy.summary : copy.content,
                }))}
              />
            </>
          )}
          <TextField required multiline name="terms" label={copy.terms} />
        </>
      )}
      {(['reason', 'evidence', 'provenance'] as const).map((name) => (
        <TextField required key={name} name={name} label={copy[name]} />
      ))}
      {(['from', 'until'] as const).map((name) => (
        <TextField
          required
          key={name}
          name={name}
          label={copy[name]}
          type="datetime-local"
          slotProps={{ inputLabel: { shrink: true } }}
        />
      ))}
      {invalid && <Typography role="alert">{copy.invalid}</Typography>}
      <Button type="submit" disabled={!ready || busy} variant="contained">
        {copy.save}
      </Button>
    </Stack>
  );
}
