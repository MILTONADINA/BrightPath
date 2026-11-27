/**
 * Referral form (US-10.1, teacher). Minimum data only: a learner from the
 * teacher's own learners, a category code and an optional short reason. The
 * response is the status projection (id, status, time); nothing else returns.
 */
import { useRef, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { fetchTeacherStudents } from '@/lib/api/teacher/assignments-and-students';
import {
  REFERRAL_REASON_MAX,
  classifyCounselingError,
  newIntentId,
  type ReferralStatus,
} from '@/lib/api/counseling-cases';
import { useCreateReferral } from '@/hooks/useCounselingCases';
import {
  CounselingDenied,
  CounselingEmpty,
  CounselingErrorMessage,
  CounselingLoading,
  CounselingStatusChip,
  OfflineBanner,
  TOUCH_TARGET,
  useOnlineStatus,
} from './CounselingStates';

/**
 * Provisional category codes. The spec requires a closed list approved with
 * the policy version; none is approved yet (open question), so only the code
 * the backend DTO documents is offered.
 */
export const REFERRAL_CATEGORIES = [{ code: 'wellbeing', label: 'Wellbeing' }] as const;

/** In-feature link only; no navigation menu entry exists (FR-009). */
export const MY_REFERRALS_PATH = '/portal/counseling/referrals/mine';

export const REASON_HELP =
  'Optional. Say briefly why you are referring. Do not enter clinical detail, diagnoses, health, grades or family information.';

export default function ReferralForm() {
  const online = useOnlineStatus();
  const learners = useQuery({
    queryKey: ['counseling', 'referral', 'learners'],
    queryFn: fetchTeacherStudents,
    gcTime: 0,
    retry: false,
  });
  const create = useCreateReferral();
  const intentRef = useRef<string | null>(null);
  const [learnerId, setLearnerId] = useState('');
  const [category, setCategory] = useState('');
  const [reason, setReason] = useState('');
  const [result, setResult] = useState<ReferralStatus | null>(null);
  // Changed content is a new logical referral, so it gets a new intent.
  const edit = (apply: () => void) => {
    intentRef.current = null;
    apply();
  };

  if (!online) return <OfflineBanner />;
  if (learners.isLoading) return <CounselingLoading label="Loading your learners" />;
  if (learners.error) {
    return classifyCounselingError(learners.error).kind === 'denied' ? (
      <CounselingDenied area="Referrals" />
    ) : (
      <CounselingErrorMessage onRetry={() => { void learners.refetch(); }} />
    );
  }
  const options = learners.data ?? [];
  if (options.length === 0) {
    return <CounselingEmpty message="You have no learners assigned to you, so there is no one to refer." />;
  }

  const failure = create.error ? classifyCounselingError(create.error) : null;
  if (failure?.kind === 'denied') return <CounselingDenied area="Referrals" />;

  const canSubmit = Boolean(learnerId && category) && !create.isPending;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    // One intent per logical referral: a retry after a failure reuses it.
    intentRef.current = intentRef.current ?? newIntentId();
    create.mutate(
      {
        input: {
          learner_id: learnerId,
          category_code: category,
          ...(reason.trim() ? { reason_short: reason.trim() } : {}),
        },
        intentId: intentRef.current,
      },
      {
        onSuccess: (status) => {
          setResult(status);
          intentRef.current = null;
          setLearnerId('');
          setCategory('');
          setReason('');
        },
      }
    );
  };

  return (
    <Paper component="form" onSubmit={onSubmit} sx={{ p: 3, maxWidth: 640 }} aria-labelledby="referral-title">
      <Stack spacing={2}>
        <Typography id="referral-title" variant="h5" component="h1">
          Refer a learner
        </Typography>
        {result ? (
          <Alert severity="success" role="status">
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <span>Referral sent. Status:</span>
              <CounselingStatusChip status={result.status} />
            </Stack>
          </Alert>
        ) : null}
        {failure ? (
          <Alert severity="error" role="alert">
            {failure.kind === 'offline'
              ? 'You are offline. Nothing was sent; try again when you are online.'
              : failure.kind === 'invalid'
                ? 'Some details were not accepted. Check the learner and category and try again.'
                : 'The referral could not be sent. Nothing was saved; please try again.'}
          </Alert>
        ) : null}
        <FormControl fullWidth required>
          <InputLabel id="referral-learner-label">Learner</InputLabel>
          <Select
            labelId="referral-learner-label"
            label="Learner"
            value={learnerId}
            onChange={(e) => edit(() => setLearnerId(String(e.target.value)))}
            sx={TOUCH_TARGET}
          >
            {options.map((learner) => (
              <MenuItem key={learner.id} value={learner.id} sx={TOUCH_TARGET}>
                {`${learner.first_name} ${learner.last_name}`}
                {learner.class_name ? ` (${learner.class_name})` : ''}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <FormControl fullWidth required>
          <InputLabel id="referral-category-label">Category</InputLabel>
          <Select
            labelId="referral-category-label"
            label="Category"
            value={category}
            onChange={(e) => edit(() => setCategory(String(e.target.value)))}
            sx={TOUCH_TARGET}
          >
            {REFERRAL_CATEGORIES.map((item) => (
              <MenuItem key={item.code} value={item.code} sx={TOUCH_TARGET}>
                {item.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <TextField
          label="Short reason"
          value={reason}
          onChange={(e) => edit(() => setReason(e.target.value.slice(0, REFERRAL_REASON_MAX)))}
          multiline
          minRows={2}
          slotProps={{ htmlInput: { maxLength: REFERRAL_REASON_MAX } }}
          helperText={`${REASON_HELP} ${reason.length}/${REFERRAL_REASON_MAX}`}
        />
        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
          <Button type="submit" variant="contained" disabled={!canSubmit} sx={TOUCH_TARGET}>
            {create.isPending ? 'Sending…' : 'Send referral'}
          </Button>
          <Button component={RouterLink} to={MY_REFERRALS_PATH} sx={TOUCH_TARGET}>
            My referrals
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}
