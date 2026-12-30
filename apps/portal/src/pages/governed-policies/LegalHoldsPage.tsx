import { useState } from 'react';
import { Alert, Box, Card, CardContent, Stack, TextField, Typography } from '@mui/material';
import GavelIcon from '@mui/icons-material/Gavel';
import LockOpenIcon from '@mui/icons-material/LockOpen';
import { fetchStudents } from '@/lib/api/students/core';
import {
  draftLegalHold,
  fetchLegalHoldDrafts,
  fetchLegalHolds,
  liftLegalHold,
  publishLegalHold,
} from '@/lib/api/legal-holds-api';
import {
  useAdmissionsOrganization,
  useAdmissionsRead,
} from '@/pages/admissions/components/useAdmissionsRead';
import { instantValue, type FormField } from './form-values';
import { IntentForm } from './IntentForm';
import { PagedSection } from './PagedSection';
import { usePagedList } from './usePagedList';

function LegalHolds({ school }: { school: string }) {
  const [search, setSearch] = useState('');
  // The held person is chosen from the student list, never typed as an id.
  const people = useAdmissionsRead(() => fetchStudents({ search, limit: 25 }), [search]);
  const drafts = usePagedList((after) => fetchLegalHoldDrafts(school, after), [school, 'drafts']);
  const holds = usePagedList((after) => fetchLegalHolds(school, after), [school, 'holds']);
  const reload = () => {
    drafts.reload();
    holds.reload();
  };
  const options = (people.data?.students ?? []).map((s) => ({
    value: s.id,
    label: `${s.first_name} ${s.last_name} (${s.admission_number})`,
  }));
  const nameOf = (id: string) => options.find((o) => o.value === id)?.label ?? `student ${id}`;
  const fields: FormField[] = [
    { name: 'subject_ref', label: 'Student', type: 'select', options },
    { name: 'ground', label: 'Ground', maxLength: 200 },
    { name: 'authority', label: 'Authority', maxLength: 200 },
    {
      name: 'expires_at',
      label: 'Ends at, if the authority says',
      type: 'datetime',
      optional: true,
    },
    { name: 'reason', label: 'Reason', maxLength: 500 },
  ];
  return (
    <Stack spacing={2}>
      <TextField
        label="Search students"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {(people.status === 'error' || people.status === 'denied') && (
        <Alert severity="error" role="alert">
          Could not load. Try again.
        </Alert>
      )}
      <IntentForm
        fields={fields}
        submitLabel="Save draft hold"
        onDone={reload}
        send={(intent_id, v) =>
          draftLegalHold({
            intent_id,
            organization_id: school,
            subject_ref: v.subject_ref,
            ground: v.ground,
            authority: v.authority,
            reason: v.reason,
            ...(v.expires_at ? { expires_at: instantValue(v.expires_at) } : {}),
          })
        }
      />
      <PagedSection
        title="Drafts"
        list={drafts}
        empty="There are no drafts."
        renderRow={(draft) => (
          <Card key={draft.id} variant="outlined">
            <CardContent>
              <Typography sx={{ mb: 1 }}>
                {nameOf(draft.subject_ref)}. {draft.ground}. {draft.authority}. {draft.reason}
              </Typography>
              <IntentForm
                submitLabel="Place hold"
                onDone={reload}
                send={(intent_id) => publishLegalHold(school, draft.id, intent_id)}
              />
            </CardContent>
          </Card>
        )}
      />
      <PagedSection
        title="Holds"
        list={holds}
        empty="No holds have been placed."
        renderRow={(hold) => (
          <Card key={hold.id} variant="outlined">
            <CardContent>
              <Stack direction="row" spacing={1}>
                {hold.in_force ? (
                  <GavelIcon aria-hidden="true" />
                ) : (
                  <LockOpenIcon aria-hidden="true" />
                )}
                <Typography>{hold.in_force ? 'In force' : 'Not in force'}</Typography>
              </Stack>
              <Typography sx={{ mb: 1 }}>
                {nameOf(hold.subject_ref)}. {hold.ground}. {hold.authority}.
              </Typography>
              {hold.in_force && (
                <IntentForm
                  fields={[
                    { name: 'reason', label: 'Reason for lifting', maxLength: 500 },
                    { name: 'evidence_ref', label: 'Evidence reference', maxLength: 200 },
                  ]}
                  submitLabel="Lift hold"
                  onDone={reload}
                  send={(intent_id, v) =>
                    liftLegalHold(school, hold.id, {
                      intent_id,
                      reason: v.reason,
                      evidence_ref: v.evidence_ref,
                    })
                  }
                />
              )}
            </CardContent>
          </Card>
        )}
      />
    </Stack>
  );
}

export default function LegalHoldsPage() {
  const school = useAdmissionsOrganization();
  if (!school) return <Alert severity="warning">This account names no school.</Alert>;
  return (
    <Box component="main" sx={{ p: { xs: 2, md: 3 }, maxWidth: 900, mx: 'auto' }}>
      <Typography variant="h4" component="h1" sx={{ mb: 2 }}>
        Legal holds
      </Typography>
      <LegalHolds key={school} school={school} />
    </Box>
  );
}
