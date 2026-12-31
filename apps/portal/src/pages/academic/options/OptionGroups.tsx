import { useState } from 'react';
import {
  Button,
  Checkbox,
  FormControlLabel,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { OptionPicker, Description, Rules, type Action, type Item, type Pair } from './OptionPicker';

function RuleEditor({
  label,
  subjects,
  others,
  pairs,
  set,
}: {
  label: string;
  subjects: string[];
  others: string[];
  pairs: Pair[];
  set: (value: Pair[]) => void;
}) {
  const [subject, first] = useState('');
  const [other, second] = useState('');
  return (
    <Stack spacing={1}>
      <Typography>{label}</Typography>
      <TextField
        select
        label={`${label} subject`}
        value={subject}
        onChange={(e) => first(e.target.value)}
      >
        {subjects.map((code) => (
          <MenuItem key={code} value={code}>
            {code}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        select
        label={`${label} other subject`}
        value={other}
        onChange={(e) => second(e.target.value)}
      >
        {others.map((code) => (
          <MenuItem key={code} value={code}>
            {code}
          </MenuItem>
        ))}
      </TextField>
      <Button
        disabled={
          !subjects.includes(subject) ||
          !others.includes(other) ||
          subject === other ||
          pairs.some((r) => r.subject === subject && r.other === other)
        }
        onClick={() => set([...pairs, { subject, other }])}
      >
        Add {label}
      </Button>
      {pairs.map((r) => (
        <Button key={`${r.subject}:${r.other}`} onClick={() => set(pairs.filter((p) => p !== r))}>
          Remove {r.subject} {label} {r.other}
        </Button>
      ))}
    </Stack>
  );
}
function Publish({ row, act }: { row: Item; act: Action }) {
  const [reason, set] = useState('');
  return (
    <Stack spacing={1}>
      <Typography><Description row={row} /></Typography>
      <Rules row={row} />
      <TextField label="Review reason" value={reason} onChange={(e) => set(e.target.value)} />
      <Button disabled={!reason.trim()} onClick={() => act('publish', { id: row.id, reason })}>
        Publish {row.name}
      </Button>
    </Stack>
  );
}
export function OptionGroups({ school, act }: { school: string; act: Action }) {
  const [year, chooseYear] = useState<Item>();
  const [cohort, chooseCohort] = useState<Item>();
  const [kind, setKind] = useState('grades');
  const [name, setName] = useState('');
  const [min, minimum] = useState('');
  const [max, maximum] = useState('');
  const [subjects, set] = useState<string[]>([]);
  const [pool, include] = useState<string[]>([]);
  const [exclusions, exclude] = useState<Pair[]>([]);
  const [prerequisites, requirePairs] = useState<Pair[]>([]);
  return (
    <Stack spacing={2}>
      <OptionPicker
        kind="drafts"
        label="Review drafts"
        school={school}
        render={(row) => <Publish row={row} act={act} />}
      />
      <Typography variant="h6" component="h2">
        Draft a new version
      </Typography>
      <TextField label="Group name" value={name} onChange={(e) => setName(e.target.value)} />
      <OptionPicker
        kind="years"
        label="Academic year"
        school={school}
        render={(row) => (
          <Button aria-pressed={year?.id === row.id} onClick={() => chooseYear(row)}>
            {row.name}
          </Button>
        )}
      />
      <TextField
        select
        label="Applies to"
        value={kind}
        onChange={(e) => {
          setKind(e.target.value);
          chooseCohort(undefined);
        }}
      >
        <MenuItem value="grades">Grade</MenuItem>
        <MenuItem value="programs">Programme</MenuItem>
      </TextField>
      <OptionPicker
        key={kind}
        kind={kind}
        label={kind === 'grades' ? 'Grade' : 'Programme'}
        school={school}
        render={(row) => (
          <Button aria-pressed={cohort?.id === row.id} onClick={() => chooseCohort(row)}>
            {row.name}
          </Button>
        )}
      />
      <Typography>
        {year?.name} · {cohort?.name}
      </Typography>
      <OptionPicker
        school={school}
        kind="subjects"
        label="Published subjects"
        render={({ id, name, is_core }) => (
          <>
            <FormControlLabel
              label={`${name} (${id})`}
              control={
                <Checkbox
                  disabled={is_core}
                  checked={subjects.includes(id)}
                  onChange={(_, on) => set(on ? [...subjects, id] : subjects.filter((c) => c !== id))}
                />
              }
            />
            <Button onClick={() => include([...new Set([...pool, id])])}>
              Use {name} as a prerequisite
            </Button>
          </>
        )}
      />
      <Typography>Selected: {subjects.join(', ')}</Typography>
      <TextField type="number" label="Minimum" value={min} onChange={(e) => minimum(e.target.value)} />
      <TextField type="number" label="Maximum" value={max} onChange={(e) => maximum(e.target.value)} />
      {!!subjects.length && (
        <>
          <RuleEditor
            label="excludes"
            subjects={subjects}
            others={subjects}
            pairs={exclusions}
            set={exclude}
          />
          <RuleEditor
            label="requires"
            subjects={subjects}
            others={[...new Set([...pool, ...subjects])]}
            pairs={prerequisites}
            set={requirePairs}
          />
        </>
      )}
      <Button
        variant="contained"
        disabled={!year || !cohort || !name.trim() || !min || !max || !subjects.length}
        onClick={() =>
          act('draft', {
            id: crypto.randomUUID(),
            yearId: year?.id,
            [kind === 'grades' ? 'gradeId' : 'programId']: cohort?.id,
            name,
            minimum: Number(min),
            maximum: Number(max),
            subjects,
            exclusions,
            prerequisites,
          })
        }
      >
        Save draft
      </Button>
    </Stack>
  );
}
