import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { WriteFailure } from '@/components/tertiary/request-feedback';
import {
  draftOffering,
  listOfferableCourses,
  listOfferingYears,
  listUnlinkedOfferings,
  type UnlinkedOffering,
} from '@/lib/api/tertiary-offering-drafts';
import { ChoiceSelect } from '../offering-section-mappings/ChoiceSelect';
import { useContentIntent } from '../offering-section-mappings/useContentIntent';

const SEMESTERS = [1, 2, 3];

export function DraftForm({ organizationId }: { organizationId: string }) {
  const client = useQueryClient();
  const [courseId, setCourseId] = useState('');
  const [yearId, setYearId] = useState('');
  const [semester, setSemester] = useState(1);
  const [target, setTarget] = useState<UnlinkedOffering | null>(null);
  const { intentFor, forget } = useContentIntent();
  const save = useMutation({
    mutationFn: draftOffering,
    onSuccess: async () => {
      setCourseId('');
      setTarget(null);
      forget();
      await client.invalidateQueries({ queryKey: ['offering-drafts'] });
    },
  });
  // A stored offering keeps its own year and semester.
  const term = target
    ? { academic_year_id: target.academic_year_id, semester: target.semester }
    : { academic_year_id: yearId, semester };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({
      organization_id: organizationId,
      university_course_id: courseId,
      ...term,
      ...(target ? { target_offering_id: target.id } : {}),
      intent_id: intentFor([organizationId, courseId, term.academic_year_id, term.semester, target?.id ?? null]),
    });
  };

  return (
    <Box component="form" onSubmit={submit} sx={{ display: 'grid', gap: 2 }}>
      <ChoiceSelect
        label="Published course"
        queryKey={['offering-draft-choices', 'courses', organizationId]}
        load={(cursor) => listOfferableCourses(organizationId, cursor)}
        value={courseId}
        onChange={setCourseId}
      />
      <ChoiceSelect
        label="Stored offering without a course"
        optional
        queryKey={['offering-draft-choices', 'unlinked', organizationId]}
        load={(cursor) => listUnlinkedOfferings(organizationId, cursor)}
        value={target?.id ?? ''}
        onChange={(_, item) => setTarget(item ?? null)}
      />
      {!target && (
        <>
          <ChoiceSelect
            label="Academic year"
            queryKey={['offering-draft-choices', 'years', organizationId]}
            load={(cursor) => listOfferingYears(organizationId, cursor)}
            value={yearId}
            onChange={setYearId}
          />
          <TextField select label="Semester" value={semester} onChange={(e) => setSemester(Number(e.target.value))}>
            {SEMESTERS.map((each) => (
              <MenuItem key={each} value={each}>{`Semester ${each}`}</MenuItem>
            ))}
          </TextField>
        </>
      )}
      <WriteFailure error={save.error} />
      {save.isSuccess && <Typography role="status">Drafted. Another person publishes it.</Typography>}
      <Button
        type="submit"
        variant="contained"
        disabled={save.isPending || !courseId || !term.academic_year_id}
        sx={{ minHeight: 48 }}
      >
        Draft offering
      </Button>
    </Box>
  );
}
