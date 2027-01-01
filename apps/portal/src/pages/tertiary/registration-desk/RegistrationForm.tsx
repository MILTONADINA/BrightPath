/**
 * Pick learner, year and courses, check eligibility, register. One intent id
 * belongs to one content at one school: a second factor step, a lost answer or
 * an undone edit sends the very same request again.
 */
import { useState, type MutableRefObject } from 'react';
import {
  Alert,
  Button,
  Card,
  CardContent,
  FormControlLabel,
  Stack,
  Switch,
  Typography,
} from '@mui/material';
import { newAcademicIntentId } from '@/lib/api/academic-versions';
import { ChoiceList } from './ChoiceList';
import { explain, FAILING, isDefiniteRefusal } from './explain';
import {
  evaluateRegistration,
  submitRegistration,
  type Choice,
  type Evaluation,
  type Proposal,
  type Saved,
  type Submission,
} from './registrationDeskApi';

export type Intents = MutableRefObject<Map<string, Submission>>;

interface Props {
  schoolId: string;
  principal: string;
  intents: Intents;
}

export function RegistrationForm({ schoolId, principal, intents }: Props) {
  const [learner, setLearner] = useState<Choice>();
  const [year, setYear] = useState<Choice>();
  const [courses, setCourses] = useState<Choice[]>([]);
  const [allOrNone, setAllOrNone] = useState(true);
  const [checked, setChecked] = useState<{ of: string; result: Evaluation }>();
  const [saved, setSaved] = useState<{ of: string; result: Saved }>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const proposal: Proposal | undefined =
    learner && year && courses.length > 0
      ? {
          student_id: learner.id,
          academic_year_id: year.id,
          semester: courses[0].semester ?? 1,
          offering_ids: courses.map((c) => c.id).sort(),
        }
      : undefined;
  const content = proposal ? JSON.stringify([principal, schoolId, proposal, allOrNone]) : '';
  const pending = intents.current.get(content);
  const result = checked?.of === content ? checked.result : undefined;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      if (isDefiniteRefusal(e)) intents.current.delete(content);
      setError(explain(e));
    } finally {
      setBusy(false);
    }
  }
  const check = () =>
    run(async () => {
      if (!proposal) return;
      setChecked(undefined);
      setChecked({ of: content, result: await evaluateRegistration(proposal) });
    });
  const register = () =>
    run(async () => {
      if (!proposal) return;
      let request = intents.current.get(content);
      if (!request) {
        if (!result) return;
        request = {
          ...proposal,
          intent_id: newAcademicIntentId(),
          base_version: result.membership_version,
          all_or_none: allOrNone,
          validated_versions: result.validated_versions,
        };
        intents.current.set(content, request);
      }
      setSaved({ of: content, result: await submitRegistration(request) });
    });
  const toggle = (course: Choice) =>
    setCourses((now) =>
      now.some((c) => c.id === course.id) ? now.filter((c) => c.id !== course.id) : [...now, course]
    );
  const name = (id: string) => courses.find((c) => c.id === id)?.label ?? 'A chosen course';
  const list = { principal, schoolId };

  return (
    <Stack spacing={2}>
      <ChoiceList
        {...list}
        title="Learners"
        kind="learners"
        selected={learner ? [learner.id] : []}
        onPick={setLearner}
      />
      <ChoiceList
        {...list}
        title="Academic years"
        kind="academic-years"
        selected={year ? [year.id] : []}
        onPick={(next) => {
          setYear(next);
          setCourses([]);
        }}
      />
      {year && (
        <ChoiceList
          {...list}
          key={year.id}
          title="Courses"
          kind="offerings"
          academicYearId={year.id}
          multiple
          selected={courses.map((c) => c.id)}
          disabledChoice={(c) =>
            courses.length > 0 &&
            c.semester !== courses[0].semester &&
            !courses.some((chosen) => chosen.id === c.id)
          }
          onPick={toggle}
        />
      )}
      <FormControlLabel
        control={<Switch checked={allOrNone} onChange={(e) => setAllOrNone(e.target.checked)} />}
        label="Register all chosen courses or none"
      />
      {error && <Alert severity="error">{error}</Alert>}
      {result && !result.eligible && (
        <Alert severity="warning">
          {result.offerings
            .filter((o) => o.failing.length > 0)
            .map((o) => (
              <Typography key={o.offering_id}>
                {name(o.offering_id)}: {o.failing.map((f) => FAILING[f] ?? f).join('; ')}
              </Typography>
            ))}
        </Alert>
      )}
      {result?.eligible && <Alert severity="info">Eligible. Nothing is saved yet.</Alert>}
      <Stack direction="row" spacing={1}>
        <Button variant="outlined" disabled={busy || !proposal} onClick={() => void check()}>
          Check eligibility
        </Button>
        <Button
          variant="contained"
          disabled={busy || !(pending || result?.eligible)}
          onClick={() => void register()}
        >
          Register
        </Button>
      </Stack>
      {saved?.of === content && (
        <Card variant="outlined" role="status">
          <CardContent>
            <Typography variant="h6" component="h2">
              {saved.result.complete ? 'Registration saved' : 'Registration saved in part'}
            </Typography>
            {saved.result.course_outcomes.map((o) => (
              <Typography key={o.offering_id}>
                {name(o.offering_id)}: {o.outcome === 'committed' ? 'Registered' : 'Not registered'}
              </Typography>
            ))}
            <Typography variant="caption">Reference {saved.result.aggregate_id}</Typography>
          </CardContent>
        </Card>
      )}
    </Stack>
  );
}
