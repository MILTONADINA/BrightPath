/** The registration screen of the TERTIARY_REGISTRATION_SUBMIT holder. */
import { useRef } from 'react';
import { Alert, Stack, Typography } from '@mui/material';
import { useActingSchool } from '@/pages/academic/enrolment/useActingSchool';
import { RegistrationForm } from './RegistrationForm';
import type { Submission } from './registrationDeskApi';

export default function RegistrationDesk() {
  const { organizationId, personId, ownGrants } = useActingSchool();
  const intents = useRef(new Map<string, Submission>());
  return (
    <Stack spacing={2}>
      <Typography variant="h4" component="h1">
        Course registration
      </Typography>
      {organizationId && personId ? (
        // A new school starts an empty form: no other school's list is shown.
        <RegistrationForm
          key={organizationId}
          schoolId={organizationId}
          principal={personId}
          intents={intents}
        />
      ) : (
        <Alert severity="info">
          {ownGrants.isLoading ? 'Loading school…' : 'Choose an acting school first.'}
        </Alert>
      )}
    </Stack>
  );
}
