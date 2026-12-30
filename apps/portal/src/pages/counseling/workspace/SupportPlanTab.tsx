/**
 * Support plan tab (US-10.3). Saves plan versions (PUT against the version
 * this screen last saved), shares one recipient-specific action with a class
 * teacher, withdraws that share, and records a safety action. The backend has
 * no plan read route, so the editor starts empty and tracks the version it
 * saved; a stale base answers 409 and nothing is written.
 */
import { useRef, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import { classifyCounselingError, newIntentId, counselingSaveText } from '@/lib/api/counseling-cases';
import { useSaveSupportPlan } from '@/hooks/useCounselingCases';
import { CounselingDenied, OfflineBanner } from '../CounselingStates';
import { TOUCH_TARGET, useOnlineStatus } from '../counseling-states.shared';
import SupportShareSection from './SupportShareSection';
import SafetyActionForm from './SafetyActionForm';

const GOALS_MAX = 10;
const GOAL_TEXT_MAX = 280;

export default function SupportPlanTab({ caseId }: { caseId: string }) {
  const online = useOnlineStatus();
  const save = useSaveSupportPlan(caseId);
  const intentRef = useRef<string | null>(null);
  const [goals, setGoals] = useState<string[]>(['']);
  const [savedVersion, setSavedVersion] = useState<number | undefined>(undefined);

  if (!online) return <OfflineBanner />;
  const failure = save.error ? classifyCounselingError(save.error) : null;
  if (failure?.kind === 'denied') return <CounselingDenied area="The support plan" />;

  const filled = goals.map((g) => g.trim()).filter(Boolean);
  const editGoals = (next: string[]) => {
    intentRef.current = null;
    setGoals(next);
  };

  const onSave = (event: FormEvent) => {
    event.preventDefault();
    if (filled.length === 0) return;
    intentRef.current = intentRef.current ?? newIntentId();
    save.mutate(
      {
        input: { goals: filled, ...(savedVersion !== undefined ? { base_version: savedVersion } : {}) },
        intentId: intentRef.current,
      },
      {
        onSuccess: (plan) => {
          intentRef.current = null;
          setSavedVersion(plan.version);
          setGoals(plan.goals.length ? plan.goals : ['']);
        },
      }
    );
  };

  return (
    <Stack spacing={3}>
      <Stack component="form" spacing={1.5} onSubmit={onSave} aria-label="Support plan goals">
        <Typography variant="h6" component="h2">
          Plan goals
        </Typography>
        {savedVersion !== undefined ? (
          <Typography variant="body2" sx={{ color: 'text.secondary' }} role="status">
            Saved as version {savedVersion}.
          </Typography>
        ) : null}
        {goals.map((goal, index) => (
          <Stack key={index} direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
            <TextField
              fullWidth
              label={`Goal ${index + 1}`}
              value={goal}
              onChange={(e) =>
                editGoals(goals.map((g, i) => (i === index ? e.target.value.slice(0, GOAL_TEXT_MAX) : g)))
              }
              slotProps={{ htmlInput: { maxLength: GOAL_TEXT_MAX } }}
            />
            <IconButton
              aria-label={`Remove goal ${index + 1}`}
              onClick={() => editGoals(goals.length > 1 ? goals.filter((_, i) => i !== index) : [''])}
              sx={TOUCH_TARGET}
            >
              <DeleteOutline />
            </IconButton>
          </Stack>
        ))}
        {failure ? (
          <Alert severity="error" role="alert">
            {failure.kind === 'conflict'
              ? 'The plan changed since this version. Nothing was saved.'
              : counselingSaveText(save.error, 'The plan could not be saved. Nothing was changed; please try again.')}
          </Alert>
        ) : null}
        <Stack direction="row" spacing={1}>
          <Button
            onClick={() => editGoals([...goals, ''])}
            disabled={goals.length >= GOALS_MAX}
            sx={TOUCH_TARGET}
          >
            Add goal
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={filled.length === 0 || save.isPending}
            sx={TOUCH_TARGET}
          >
            Save plan version
          </Button>
        </Stack>
      </Stack>
      <Divider />
      <SupportShareSection caseId={caseId} />
      <Divider />
      <SafetyActionForm caseId={caseId} />
    </Stack>
  );
}
