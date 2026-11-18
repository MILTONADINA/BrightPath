import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import type { LmsQuizQuestionType } from '@/lib/api/lms/lms-quiz.fetch';
import QuestionLabeledListField from './QuestionLabeledListField';
import { MAX_LENGTH_BOUNDS, templateBlankIds, type QuestionDraftPayload } from './question-payload';

interface FieldsProps {
  draft: QuestionDraftPayload;
  disabled?: boolean;
  onChange: (draft: QuestionDraftPayload) => void;
}

export function MultipleChoiceFields({ draft, disabled, onChange }: FieldsProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <QuestionLabeledListField
        legend="Option"
        path="payload.options"
        idPrefix="o"
        entries={draft.options}
        min={2}
        max={20}
        disabled={disabled}
        onChange={(options) => onChange({ ...draft, options })}
      />
      <FormControlLabel
        control={
          <Checkbox
            checked={draft.allowMultiple}
            disabled={disabled}
            onChange={(e) => onChange({ ...draft, allowMultiple: e.target.checked })}
          />
        }
        label="Allow more than one selected option"
      />
    </Box>
  );
}

export function TrueFalseFields() {
  return (
    <Typography color="text.secondary">
      True / false questions have no options to configure. The correct answer is set by an examiner
      in the protected key view.
    </Typography>
  );
}

function MaxLengthField({ draft, disabled, onChange, type }: FieldsProps & { type: 'SHORT_ANSWER' | 'ESSAY' }) {
  const max = MAX_LENGTH_BOUNDS[type] as number;
  return (
    <TextField
      required
      label="Maximum answer length (characters)"
      value={draft.maxLength}
      disabled={disabled}
      onChange={(e) => onChange({ ...draft, maxLength: e.target.value })}
      helperText={`Required, whole number 1-${max}`}
      inputProps={{ inputMode: 'numeric', 'data-path': 'payload.max_length' }}
      sx={{ maxWidth: 320 }}
    />
  );
}

export function ShortAnswerFields(props: FieldsProps) {
  return <MaxLengthField {...props} type="SHORT_ANSWER" />;
}

export function EssayFields(props: FieldsProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <MaxLengthField {...props} type="ESSAY" />
      <Typography variant="body2" color="text.secondary">
        Essays are marked against a rubric reference set by an examiner; they carry no automatic key.
      </Typography>
    </Box>
  );
}

export function MatchingFields({ draft, disabled, onChange }: FieldsProps) {
  return (
    <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', '& > *': { flex: '1 1 280px' } }}>
      <QuestionLabeledListField
        legend="Left item"
        path="payload.left"
        idPrefix="l"
        entries={draft.left}
        min={2}
        max={50}
        disabled={disabled}
        onChange={(left) => onChange({ ...draft, left })}
      />
      <QuestionLabeledListField
        legend="Right item"
        path="payload.right"
        idPrefix="r"
        entries={draft.right}
        min={2}
        max={50}
        disabled={disabled}
        onChange={(right) => onChange({ ...draft, right })}
      />
    </Box>
  );
}

export function FillInTheBlankFields({ draft, disabled, onChange }: FieldsProps) {
  const blanks = [...new Set(templateBlankIds(draft.template))];
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <TextField
        required
        multiline
        minRows={2}
        label="Template"
        value={draft.template}
        disabled={disabled}
        onChange={(e) => onChange({ ...draft, template: e.target.value })}
        helperText="Required. Mark each blank as {{blank_id}}, e.g. The capital of Kenya is {{capital}}."
        inputProps={{ 'data-path': 'payload.template', maxLength: 10000 }}
      />
      <Typography variant="body2" aria-live="polite">
        Blanks found: {blanks.length === 0 ? 'none' : blanks.join(', ')}
      </Typography>
    </Box>
  );
}

/** Renders only the fields the chosen type needs. */
export default function QuestionTypeFields({ type, ...props }: FieldsProps & { type: LmsQuizQuestionType }) {
  switch (type) {
    case 'MULTIPLE_CHOICE':
      return <MultipleChoiceFields {...props} />;
    case 'TRUE_FALSE':
      return <TrueFalseFields />;
    case 'SHORT_ANSWER':
      return <ShortAnswerFields {...props} />;
    case 'ESSAY':
      return <EssayFields {...props} />;
    case 'MATCHING':
      return <MatchingFields {...props} />;
    case 'FILL_IN_THE_BLANK':
      return <FillInTheBlankFields {...props} />;
  }
}
