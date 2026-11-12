import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import MenuItem from '@mui/material/MenuItem';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Skeleton from '@mui/material/Skeleton';
import TextField from '@mui/material/TextField';
import { fetchClasses } from '@/lib/api/classes';
import { fetchSubjects } from '@/lib/api/subjects';
import { fetchCourseOfferingPage } from '@/lib/api/course-offering-api';

export type QuizAnchorMode = 'OFFERING' | 'CLASS_SUBJECT';

export interface QuizAnchorValue {
  mode: QuizAnchorMode;
  offeringId: string;
  classId: string;
  subjectId: string;
}

export const EMPTY_ANCHOR: QuizAnchorValue = { mode: 'CLASS_SUBJECT', offeringId: '', classId: '', subjectId: '' };

/** Exactly one anchor (FR-001): an offering XOR a class plus a subject. */
export function anchorBody(value: QuizAnchorValue) {
  return value.mode === 'OFFERING'
    ? { offering_id: value.offeringId }
    : { class_id: value.classId, subject_id: value.subjectId };
}

export function anchorComplete(value: QuizAnchorValue): boolean {
  return value.mode === 'OFFERING' ? value.offeringId !== '' : value.classId !== '' && value.subjectId !== '';
}

interface QuizAnchorChooserProps {
  value: QuizAnchorValue;
  onChange: (value: QuizAnchorValue) => void;
  disabled?: boolean;
}

/**
 * Anchor chooser. Options come from the caller's own school only: the class,
 * subject and offering endpoints are scoped by the backend to the caller's
 * school, and the backend re-checks the anchor (QUIZ_ANCHOR_INVALID) anyway.
 * Lists are bounded (offerings: one page of 100).
 */
export default function QuizAnchorChooser({ value, onChange, disabled }: QuizAnchorChooserProps) {
  const classes = useQuery({
    queryKey: ['lms-quiz-anchor', 'classes'],
    queryFn: () => fetchClasses(),
    enabled: value.mode === 'CLASS_SUBJECT',
  });
  const subjects = useQuery({
    queryKey: ['lms-quiz-anchor', 'subjects'],
    queryFn: () => fetchSubjects(),
    enabled: value.mode === 'CLASS_SUBJECT',
  });
  const offerings = useQuery({
    queryKey: ['lms-quiz-anchor', 'offerings'],
    queryFn: () => fetchCourseOfferingPage({ limit: 100 }),
    enabled: value.mode === 'OFFERING',
  });

  const setMode = (mode: QuizAnchorMode) => onChange({ ...EMPTY_ANCHOR, mode });
  const loading =
    value.mode === 'OFFERING' ? offerings.isLoading : classes.isLoading || subjects.isLoading;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <FormControl disabled={disabled}>
        <FormLabel id="quiz-anchor-mode">Anchor (required, exactly one)</FormLabel>
        <RadioGroup
          row
          aria-labelledby="quiz-anchor-mode"
          value={value.mode}
          onChange={(e) => setMode(e.target.value as QuizAnchorMode)}
        >
          <FormControlLabel value="CLASS_SUBJECT" control={<Radio />} label="Class and subject" />
          <FormControlLabel value="OFFERING" control={<Radio />} label="Tertiary course offering" />
        </RadioGroup>
      </FormControl>
      {loading ? (
        <Skeleton variant="rounded" height={56} aria-label="Loading anchor options" />
      ) : value.mode === 'OFFERING' ? (
        <TextField
          select
          required
          disabled={disabled}
          label="Course offering"
          value={value.offeringId}
          onChange={(e) => onChange({ ...value, offeringId: e.target.value })}
          helperText={offerings.isError ? 'Offerings could not be loaded.' : 'Required'}
          error={offerings.isError}
        >
          {(offerings.data?.data ?? []).map((o) => (
            <MenuItem key={o.id} value={o.id}>
              {o.course_code} {o.course_name}
            </MenuItem>
          ))}
        </TextField>
      ) : (
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          <TextField
            select
            required
            disabled={disabled}
            label="Class"
            value={value.classId}
            onChange={(e) => onChange({ ...value, classId: e.target.value })}
            helperText={classes.isError ? 'Classes could not be loaded.' : 'Required'}
            error={classes.isError}
            sx={{ minWidth: 220 }}
          >
            {(classes.data ?? []).map((c) => (
              <MenuItem key={c.id} value={c.id}>
                {c.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            required
            disabled={disabled}
            label="Subject"
            value={value.subjectId}
            onChange={(e) => onChange({ ...value, subjectId: e.target.value })}
            helperText={subjects.isError ? 'Subjects could not be loaded.' : 'Required'}
            error={subjects.isError}
            sx={{ minWidth: 220 }}
          >
            {(subjects.data ?? []).map((s) => (
              <MenuItem key={s.id} value={s.id}>
                {s.name}
              </MenuItem>
            ))}
          </TextField>
        </Box>
      )}
    </Box>
  );
}
