import { useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Alert, Box, Button, Checkbox, FormControlLabel, Stack, Typography } from '@mui/material';
import { submitOption } from './submit-option';
import { OptionPicker, Description, Rules, type Action, type Item } from './OptionPicker';
import { subjectLabel } from './subject-label';
import { OptionGroups } from './OptionGroups';

/** The server's own words where it answered with a refusal body. */
function refusalText(error: unknown): string {
  const answered = (error as { response?: { data?: { error?: { message?: unknown } } } } | null)
    ?.response?.data?.error?.message;
  if (typeof answered === 'string' && answered) return answered;
  return error instanceof Error ? error.message : 'Could not verify the result. Reload before retrying.';
}

function Selections({
  school,
  student,
  own,
  act,
}: {
  school: string;
  student: string;
  own: boolean;
  act: Action;
}) {
  const [group, pick] = useState<Item>();
  const [subjects, set] = useState<string[]>([]);
  return (
    <Stack spacing={2}>
      <OptionPicker
        school={school}
        student={student}
        own={own}
        kind="selections"
        label="Recorded choices"
        render={(row) => (
          <>
            <Typography>
              {row.name} · v{row.version}: {row.subjects?.map(code => subjectLabel(row, code)).join(', ')} ·{' '}
              {row.confirmed ? 'Confirmed' : 'Waiting for confirmation'}
            </Typography>
            {!own && (
              <>
                {!row.confirmed && (
                  <Button onClick={() => act('confirm', { id: row.id })}>Confirm {row.name}</Button>
                )}
                <Button onClick={() => act('withdraw', { id: row.id })}>Withdraw {row.name}</Button>
              </>
            )}
          </>
        )}
      />
      <OptionPicker
        school={school}
        own={own}
        kind="groups"
        label="Available groups"
        render={(row) => (
          <Button
            aria-pressed={row.id === group?.id}
            onClick={() => {
              pick(row);
              set([]);
            }}
          >
            <Description row={row} />
          </Button>
        )}
      />
      {group && (
        <>
          <Typography><Description row={group} /></Typography>
          <Rules row={group} />
          {group.subjects?.map((code) => (
            <FormControlLabel
              key={code}
              label={subjectLabel(group, code)}
              control={
                <Checkbox
                  checked={subjects.includes(code)}
                  onChange={(_, on) =>
                    set(on ? [...subjects, code] : subjects.filter((c) => c !== code))
                  }
                />
              }
            />
          ))}
          <Button
            variant="contained"
            onClick={() =>
              act(own ? 'propose' : 'select', {
                studentId: student,
                groupId: group.id,
                subjects,
              })
            }
          >
            {own ? 'Submit for confirmation' : 'Confirm selection'}
          </Button>
        </>
      )}
    </Stack>
  );
}
function Workspace({ school, own, groups }: { school: string; own: boolean; groups: boolean }) {
  const [learner, choose] = useState<Item>();
  const [busy, wait] = useState(false);
  const sending = useRef(false);
  const [error, fail] = useState('');
  const [revision, refresh] = useState(0);
  const submit = async (path: string, body: Record<string, unknown>) => {
    if (sending.current) return;
    sending.current = true;
    wait(true);
    fail('');
    try {
      await submitOption(path, { ...body, organizationId: school });
      refresh((n) => n + 1);
    } catch (e) {
      const message = refusalText(e);
      fail(
        message.includes('INVITE_AND_NAME_APPROVER')
          ? 'Invite and name a subject catalogue approver before publishing.'
          : message
      );
    } finally {
      sending.current = false;
      wait(false);
    }
  };
  const act: Action = (path, body) => { void submit(path, body); };
  return (
    <Box component="fieldset" disabled={busy} sx={{ border: 0, p: 0 }}>
      {error ? (
        <Alert severity="error">{error}</Alert>
      ) : busy ? (
        <Alert severity="info">Saving…</Alert>
      ) : (
        revision > 0 && <Alert severity="success">Saved.</Alert>
      )}
      {groups ? (
        <OptionGroups key={revision} school={school} act={act} />
      ) : (
        <>
          <OptionPicker
            kind="students"
            label="Choose a learner"
            school={school}
            own={own}
            render={(row) => (
              <Button aria-pressed={learner?.id === row.id} onClick={() => choose(row)}>
                {row.name}
              </Button>
            )}
          />
          {learner && (
            <>
              <Typography>{learner.name}</Typography>
              <Selections
                key={`${learner.id}:${revision}`}
                school={school}
                student={learner.id}
                own={own}
                act={act}
              />
            </>
          )}
        </>
      )}
    </Box>
  );
}
export default function SubjectOptions() {
  const { pathname } = useLocation();
  const groups = pathname === '/academic/options';
  const own = pathname === '/student/subject-options';
  const [school, pick] = useState<Item>();
  return (
    <Stack spacing={2} sx={{ maxWidth: 680, mx: 'auto', p: 2 }}>
      <Typography component="h1" variant="h4">
        {groups ? 'Subject option groups' : own ? 'My subject choices' : 'Learner subject choices'}
      </Typography>
      <OptionPicker
        key={pathname}
        own={own}
        kind="schools"
        label="Choose a school"
        render={(row) => (
          <Button aria-pressed={school?.id === row.id} onClick={() => pick(row)}>
            {row.name}
          </Button>
        )}
      />
      {school && (
        <>
          <Typography>{school.name}</Typography>
          <Workspace key={pathname + school.id} school={school.id} groups={groups} own={own} />
        </>
      )}
    </Stack>
  );
}
