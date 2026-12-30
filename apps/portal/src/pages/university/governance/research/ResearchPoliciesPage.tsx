import { useState } from 'react';
import { Alert, Box, MenuItem, Tab, Tabs, TextField, Typography } from '@mui/material';
import { backendApi } from '@/lib/api/backendApi';
import { LifecyclePanel, type LifecycleRecord } from '@/components/governed/LifecyclePanel';
import { RefusalNotice } from '@/components/governed/refusal';
import { useProgramChoices } from '@/components/governed/useProgramChoices';
import { toIso } from '@/components/governed/values';
import type { FieldValues } from '@/components/governed/FieldsDialog';
import { useAuth } from '@/contexts/AuthContext';
import { FAMILIES } from './families';

const EVIDENCE = [
  { name: 'reason', label: 'Reason', multiline: true },
  { name: 'reference', label: 'Evidence reference' },
  { name: 'provenance', label: 'Evidence provenance' },
] as const;

const decision = (v: FieldValues, intentId: string) => ({
  intent_id: intentId,
  reason: v.reason,
  evidence: [{ reference: v.reference, provenance: v.provenance }],
});

/**
 * Examination policies of one programme: in force, draft, withdraw by a second
 * person. Publishing needs a draft list route the server lacks.
 */
export default function ResearchPoliciesPage() {
  const organizationId = useAuth().getCurrentOrganizationId();
  const programs = useProgramChoices(organizationId);
  const [programId, setProgramId] = useState('');
  const [family, setFamily] = useState('decision_vocabularies');
  if (!organizationId) return <Alert severity="info">Select a school to continue.</Alert>;
  const chosen = FAMILIES[family];
  const path = `/university/governance/research-policies/${family}`;
  const scope = { organization_id: organizationId, programme_id: programId };
  return (
    <Box sx={{ p: 2 }}>
      <Typography variant="h5" component="h1" sx={{ mb: 2 }}>Research and examination policies</Typography>
      <TextField select fullWidth label="Programme" value={programId} onChange={(e) => setProgramId(e.target.value)} sx={{ mb: 2 }}>
        {(programs.data ?? []).map((p) => <MenuItem key={p.value} value={p.value}>{p.label}</MenuItem>)}
      </TextField>
      {programs.isError && <RefusalNotice error={programs.error} />}
      {programs.data?.length === 0 && <Typography color="text.secondary">No programme exists yet.</Typography>}
      <Tabs value={family} onChange={(_, next: string) => setFamily(next)} variant="scrollable" sx={{ mb: 2 }}>
        {Object.entries(FAMILIES).map(([value, f]) => <Tab key={value} value={value} label={f.label} />)}
      </Tabs>
      {programId && (
        <LifecyclePanel
          key={`${family}:${programId}`}
          queryKey={['research-policy', family, organizationId, programId]}
          loadCurrent={async () => (await backendApi.get<LifecycleRecord>(`${path}/current`, { params: scope })).data}
          actions={[
            {
              label: 'Draft a version',
              fields: [
                ...chosen.fields,
                { name: 'valid_from', label: 'Valid from', type: 'datetime' },
                { name: 'valid_to', label: 'Valid to', type: 'datetime', optional: true },
                ...EVIDENCE,
              ],
              send: (v, intentId, current) => backendApi.post(`${path}/drafts`, {
                ...scope, ...decision(v, intentId), expected_head_id: current?.id ?? null,
                values: chosen.values(v), valid_from: toIso(v.valid_from), valid_to: toIso(v.valid_to),
              }),
            },
            {
              label: 'Withdraw', needsCurrent: true,
              fields: [{ name: 'valid_from', label: 'Withdraw from (not in the past)', type: 'datetime' }, ...EVIDENCE],
              send: (v, intentId, current) => backendApi.post(`${path}/withdrawals`, {
                ...scope, ...decision(v, intentId), expected_head_id: current?.id, valid_from: toIso(v.valid_from),
              }),
            },
          ]}
        />
      )}
    </Box>
  );
}
