/** Learner search (server side) and choice. */
import { useState } from 'react';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { useQuery } from '@tanstack/react-query';
import { searchLearners, type Choice } from '@/lib/api/enrolment-memberships/reads';
import { ChoiceField } from './ChoiceField';
import { LEARNER_LIST_CAPABILITIES, useListAdmission } from './useListAdmission';

interface Props {
  organizationId: string;
  value: Choice | null;
  onChange: (value: Choice | null) => void;
  showError: boolean;
  disabled: boolean;
}

export function LearnerField({ organizationId, value, onChange, showError, disabled }: Props) {
  const [text, setText] = useState('');
  const [term, setTerm] = useState('');
  const available = useListAdmission(LEARNER_LIST_CAPABILITIES);
  const query = useQuery({
    queryKey: ['enrolment-learners', organizationId, term],
    queryFn: () => searchLearners(organizationId, term),
    enabled: available,
    retry: false,
  });
  const search = () => setTerm(text.trim());

  return (
    <Stack spacing={2}>
      {available ? (
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          <TextField
            label="Find learner"
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return;
              event.preventDefault();
              search();
            }}
            disabled={disabled}
            fullWidth
          />
          <Button onClick={search} disabled={disabled} aria-label="Search learners">
            Search
          </Button>
        </Stack>
      ) : null}
      <ChoiceField
        available={available}
        label="Learner"
        typedLabel="Learner id"
        plural="learners"
        emptyText="No learner matches."
        chooseError="Choose a learner."
        query={query}
        value={value}
        onChange={onChange}
        showError={showError}
        disabled={disabled}
      />
    </Stack>
  );
}
