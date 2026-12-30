/**
 * Panel review form (FR-005 / US-77.3, with FR-004 version binding). A panel
 * member approves, requires revision, rejects or refers one named proposal
 * version for ethics review, with reasons. Reasons are released only to the
 * audiences ticked (none by default); internal notes are never released. Stale
 * version, missing panel authority and undisclosed conflict are refused by the
 * backend and shown in words.
 */
import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import FormLabel from '@mui/material/FormLabel';
import MenuItem from '@mui/material/MenuItem';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  createResearchReview,
  RESEARCH_PANEL_DECISIONS,
  RESEARCH_STAFF_FEEDBACK_AUDIENCES,
  type ResearchPanelDecision,
  type ResearchProposalVersionView,
  type ResearchReviewView,
  type ResearchStaffFeedbackAudience,
} from '@/lib/api/university/research-supervision';
import { parseResearchError, type ResearchApiError } from './research-error.helper';
import { checkReviewForm, type ReviewFormState } from './review-form.helper';
import { ReviewFeedbackPanel } from './ReviewFeedbackPanel';
import { AUDIENCE_LABEL, DECISION_LABEL } from './ReviewFeedbackPanel.helpers';
import { ResearchErrorAlert } from './ResearchStates';
import { useResearchIntent } from './use-research-intent.helper';

const DECISION_HELP: Record<ResearchPanelDecision, string> = {
  approve: 'The proposal version is approved. This is not ethics approval.',
  require_revision: 'The student must revise and submit a new version.',
  reject: 'The proposal version is not accepted. The student may appeal.',
  refer_for_ethics: 'The version goes to ethics review. Data collection is still not permitted.',
};

export interface PanelReviewFormProps {
  projectId: string;
  versions: ResearchProposalVersionView[];
  online: boolean;
  onReviewed?: (review: ResearchReviewView) => void;
}

export function PanelReviewForm({ projectId, versions, online, onReviewed }: PanelReviewFormProps) {
  const current = versions.length > 0 ? versions[versions.length - 1].version : null;
  const [state, setState] = useState<ReviewFormState>({
    decision: '',
    examinedVersion: current,
    reasonsText: '',
    audiences: [],
    internalNotes: '',
    conflictIdsText: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<ResearchApiError | null>(null);
  const [review, setReview] = useState<ResearchReviewView | null>(null);
  const { intentFor, settle } = useResearchIntent();

  useEffect(() => {
    setState((prev) => (prev.examinedVersion === null ? { ...prev, examinedVersion: current } : prev));
  }, [current]);

  const check = checkReviewForm(state);
  const canSubmit = online && !submitting && check.ok;
  const update = (patch: Partial<ReviewFormState>) => setState((prev) => ({ ...prev, ...patch }));

  const toggleAudience = (audience: ResearchStaffFeedbackAudience, checked: boolean) =>
    update({ audiences: checked ? [...state.audiences, audience] : state.audiences.filter((item) => item !== audience) });

  const submit = async () => {
    if (!check.ok || !canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      const view = await createResearchReview(projectId, { intent_id: intentFor(JSON.stringify(check.body)), ...check.body });
      settle();
      setReview(view);
      onReviewed?.(view);
    } catch (caught) {
      setError(parseResearchError(caught));
    } finally {
      setSubmitting(false);
    }
  };

  if (current === null) {
    return (
      <Typography variant="body2" role="status">
        Waiting for a proposal version. A panel decision is always bound to a named version.
      </Typography>
    );
  }

  return (
    <Box component="form" aria-label="Panel review" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <Stack spacing={2}>
        <TextField
          select
          label="Examined proposal version"
          value={state.examinedVersion ?? ''}
          onChange={(event) => update({ examinedVersion: Number(event.target.value) })}
          helperText={state.examinedVersion !== current ? `Only the current version (${current}) can be decided; an older version will be refused.` : 'This is the current version.'}
          sx={{ maxWidth: 320 }}
        >
          {versions.map((item) => (
            <MenuItem key={item.version} value={item.version}>
              Version {item.version}{item.version === current ? ' (current)' : ''}
            </MenuItem>
          ))}
        </TextField>
        <FormControl>
          <FormLabel id="panel-decision-label">Decision</FormLabel>
          <RadioGroup aria-labelledby="panel-decision-label" value={state.decision} onChange={(event) => update({ decision: event.target.value as ResearchPanelDecision })}>
            {RESEARCH_PANEL_DECISIONS.map((decision) => (
              <FormControlLabel
                key={decision}
                value={decision}
                control={<Radio />}
                label={<span>{DECISION_LABEL[decision]}<Typography component="span" variant="body2" color="text.secondary">{` — ${DECISION_HELP[decision]}`}</Typography></span>}
              />
            ))}
          </RadioGroup>
        </FormControl>
        <TextField
          label="Reasons (one per line)"
          required
          multiline
          minRows={3}
          value={state.reasonsText}
          onChange={(event) => update({ reasonsText: event.target.value })}
          helperText="Write the minimum needed. Reasons are shown only to the audiences you tick below."
        />
        <FormControl component="fieldset">
          <FormLabel component="legend">Release reasons to</FormLabel>
          <FormGroup row>
            {RESEARCH_STAFF_FEEDBACK_AUDIENCES.map((audience) => (
              <FormControlLabel
                key={audience}
                control={<Checkbox checked={state.audiences.includes(audience)} onChange={(event) => toggleAudience(audience, event.target.checked)} />}
                label={AUDIENCE_LABEL[audience]}
              />
            ))}
          </FormGroup>
        </FormControl>
        <TextField
          label="Internal notes (never released)"
          multiline
          minRows={2}
          value={state.internalNotes}
          onChange={(event) => update({ internalNotes: event.target.value })}
        />
        <TextField
          label="Declared relationships (person ids, comma-separated)"
          value={state.conflictIdsText}
          onChange={(event) => update({ conflictIdsText: event.target.value })}
          helperText="Declare anyone related to the student or supervisor. A conflict stops the decision until the recusal rule is followed."
        />
        {!check.ok && (state.reasonsText || state.decision) ? (
          <Box component="ul" sx={{ m: 0, pl: 3 }} aria-live="polite">
            {check.problems.map((problem) => <li key={problem}><Typography variant="body2">{problem}</Typography></li>)}
          </Box>
        ) : null}
        {error ? <ResearchErrorAlert error={error} title="The decision was not recorded" /> : null}
        <Box>
          <Button type="submit" variant="contained" disabled={!canSubmit}>
            {submitting ? 'Recording…' : 'Record decision'}
          </Button>
        </Box>
        {review ? <ReviewFeedbackPanel projectId={projectId} review={review} /> : null}
      </Stack>
    </Box>
  );
}
