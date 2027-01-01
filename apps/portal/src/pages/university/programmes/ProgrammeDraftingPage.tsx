import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { FieldsDialog, type Field } from '@/components/governed/FieldsDialog';
import { LoadFailure } from '../governance/research/DraftsList';
import { CONTENT_FIELDS, draftContent } from './draft-fields';
import { loadChoices, loadDepartments, sendDraft, type Programme } from './programme-api';

/** One school's drafter: a new programme, or a new version of a listed one. */
function Drafting({ school }: { school: string }) {
  const departments = useQuery({
    queryKey: ['programme-departments', school],
    retry: false,
    queryFn: () => loadDepartments(school),
  });
  const programmes = useQuery({
    queryKey: ['programme-choices', school],
    retry: false,
    queryFn: () => loadChoices(school),
  });
  const [target, setTarget] = useState<'new' | Programme | null>(null);
  const [saved, setSaved] = useState(false);
  const failed = departments.error ?? programmes.error;
  if (failed)
    return (
      <LoadFailure
        error={failed}
        onRetry={() => {
          void departments.refetch();
          void programmes.refetch();
        }}
      />
    );
  if (!departments.data || !programmes.data) return <CircularProgress aria-label="Loading" />;
  const open = (next: 'new' | Programme) => {
    setSaved(false);
    setTarget(next);
  };
  const identity: Field[] = [
    {
      name: 'department_id',
      label: 'Department',
      type: 'select',
      options: departments.data.map((d) => ({ value: d.id, label: `${d.name} (${d.code})` })),
    },
    { name: 'code', label: 'Programme code' },
  ];
  // A new version keeps the programme's own code and department.
  const revised = target && target !== 'new' ? target : null;
  return (
    <Stack spacing={2}>
      {saved && (
        <Alert severity="success">
          Draft saved. Another person named as approver publishes it.
        </Alert>
      )}
      {departments.data.length === 0 && (
        <Alert severity="info">No department exists yet. Add one first.</Alert>
      )}
      <Button
        variant="contained"
        sx={{ minHeight: 48, alignSelf: 'flex-start' }}
        disabled={departments.data.length === 0}
        onClick={() => open('new')}
      >
        Draft a new programme
      </Button>
      {programmes.data.map((p) => (
        <Box key={p.id} sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
          <Typography>
            {p.name} ({p.code}),{' '}
            {p.version_no ? `version ${p.version_no} in force` : 'no version in force'}
          </Typography>
          <Button sx={{ minHeight: 48 }} onClick={() => open(p)}>
            Draft a new version of {p.code}
          </Button>
        </Box>
      ))}
      {target && (
        <FieldsDialog
          title={revised ? `New version of ${revised.code}` : 'New programme'}
          submitLabel="Save draft"
          fields={revised ? CONTENT_FIELDS : [...identity, ...CONTENT_FIELDS]}
          invalidate={['programme-choices', school]}
          onClose={() => setTarget(null)}
          onSubmit={async (values, intentId) => {
            await sendDraft(
              {
                organization_id: school,
                ...(revised
                  ? {
                      programme_id: revised.id,
                      code: revised.code,
                      department_id: revised.department_id,
                      base_version: revised.version_no ?? 0,
                    }
                  : {
                      code: values.code,
                      department_id: values.department_id,
                      base_version: 0,
                    }),
                ...draftContent(values),
              },
              intentId
            );
            setSaved(true);
          }}
        />
      )}
    </Stack>
  );
}

export default function ProgrammeDraftingPage() {
  const school = useAuth().getCurrentOrganizationId();
  if (!school) return <Alert severity="info">Select a school to continue.</Alert>;
  return (
    <Box sx={{ p: 2 }}>
      <Typography variant="h5" component="h1" sx={{ mb: 2 }}>
        Programme drafting
      </Typography>
      <Drafting key={school} school={school} />
    </Box>
  );
}
