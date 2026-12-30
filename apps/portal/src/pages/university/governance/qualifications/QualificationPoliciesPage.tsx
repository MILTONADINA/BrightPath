import { useState } from 'react';
import { Alert, Box, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { backendApi } from '@/lib/api/backendApi';
import { LifecyclePanel, type LifecycleRecord } from '@/components/governed/LifecyclePanel';
import { lines } from '@/components/governed/inputs';
import { RefusalNotice } from '@/components/governed/refusal';
import { useProgramChoices } from '@/components/governed/useProgramChoices';
import { toIso } from '@/components/governed/values';
import type { FieldValues } from '@/components/governed/FieldsDialog';
import { useAuth } from '@/contexts/AuthContext';

const FAMILIES = [
  'staff_research_qualification', 'supervisor_conflict', 'lecturer_qualification',
  'delivery_provider', 'achievement', 'prerequisite_waiver',
];

const FIELDS = [
  { name: 'codes', label: 'Codes', multiline: true, helper: 'One per line' },
  { name: 'effective_from', label: 'Effective from', type: 'datetime' },
  { name: 'effective_to', label: 'Effective to', type: 'datetime' },
  { name: 'reference', label: 'Evidence reference' },
  { name: 'version', label: 'Evidence version' },
  { name: 'recorded_from', label: 'Evidence recorded from' },
] as const;

/** J018, J019, J150, J151, J155, J156: the code list of one family and programme. */
export default function QualificationPoliciesPage() {
  const organizationId = useAuth().getCurrentOrganizationId();
  const programs = useProgramChoices();
  const [family, setFamily] = useState(FAMILIES[0]);
  const [programId, setProgramId] = useState('');
  if (!organizationId) return <Alert severity="info">Select a school to continue.</Alert>;
  const path = `/university/governance/qualifications/${family}/policies`;
  const scope = { organization_id: organizationId, programme_id: programId };
  const body = (v: FieldValues, current: LifecycleRecord | null) => ({
    ...scope, supersedes_id: current?.id ?? null,
    effective_from: toIso(v.effective_from), effective_to: toIso(v.effective_to),
    evidence: [{ reference: v.reference, version: v.version, recorded_from: v.recorded_from }],
    codes: lines(v.codes),
  });
  return (
    <Box sx={{ p: 2 }}>
      <Typography variant="h5" component="h1" sx={{ mb: 2 }}>Qualification policies</Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2 }}>
        <TextField select fullWidth label="Family" value={family} onChange={(e) => setFamily(e.target.value)}>
          {FAMILIES.map((f) => <MenuItem key={f} value={f}>{f.replace(/_/g, ' ')}</MenuItem>)}
        </TextField>
        <TextField select fullWidth label="Programme" value={programId} onChange={(e) => setProgramId(e.target.value)}>
          {(programs.data ?? []).map((p) => <MenuItem key={p.value} value={p.value}>{p.label}</MenuItem>)}
        </TextField>
      </Stack>
      {programs.isError && <RefusalNotice error={programs.error} />}
      {programs.data?.length === 0 && <Typography color="text.secondary">No programme exists yet.</Typography>}
      {programId && (
        <LifecyclePanel
          key={`${family}:${programId}`}
          queryKey={['qualification-policy', family, organizationId, programId]}
          loadCurrent={async () => (await backendApi.get<LifecycleRecord>(`${path}/current`, { params: scope })).data}
          actions={[
            { label: 'Draft a code list', fields: FIELDS, send: (v, _id, current) => backendApi.post(`${path}/drafts`, body(v, current)) },
            // The server matches this to another person's draft of the same content.
            { label: 'Publish as approver', fields: FIELDS, send: (v, _id, current) => backendApi.post(path, body(v, current)) },
          ]}
        />
      )}
    </Box>
  );
}
