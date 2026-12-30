import { useState } from 'react';
import { Alert, Box, Tab, Tabs, Typography } from '@mui/material';
import { backendApi } from '@/lib/api/backendApi';
import { LifecyclePanel, type LifecycleRecord } from '@/components/governed/LifecyclePanel';
import { lines } from '@/components/governed/inputs';
import { toIso } from '@/components/governed/values';
import { useAuth } from '@/contexts/AuthContext';
import { FAMILIES } from './families';

const EVIDENCE = [
  { name: 'reason', label: 'Reason', multiline: true },
  { name: 'evidence', label: 'Evidence references', multiline: true, helper: 'One per line' },
] as const;

/** J152-J154, J157-J159: draft and withdraw. Publishing needs a draft list route the server lacks. */
export default function RegistrationPoliciesPage() {
  const organizationId = useAuth().getCurrentOrganizationId();
  const [family, setFamily] = useState('workload');
  if (!organizationId) return <Alert severity="info">Select a school to continue.</Alert>;
  const chosen = FAMILIES[family];
  const path = `/university/governance/registration-policies/${family}`;
  const scope = { organization_id: organizationId, programme_key: '' };
  return (
    <Box sx={{ p: 2 }}>
      <Typography variant="h5" component="h1" sx={{ mb: 1 }}>Registration policies</Typography>
      <Tabs value={family} onChange={(_, next: string) => setFamily(next)} sx={{ mb: 2 }}>
        {Object.entries(FAMILIES).map(([value, f]) => <Tab key={value} value={value} label={f.label} />)}
      </Tabs>
      <LifecyclePanel
        key={family}
        queryKey={['registration-policy', family, organizationId]}
        loadCurrent={async () => (await backendApi.get<LifecycleRecord>(`${path}/current`, { params: scope })).data}
        actions={[
          {
            label: 'Draft a version',
            fields: [
              ...chosen.fields,
              { name: 'effective_from', label: 'Effective from', type: 'datetime' },
              { name: 'effective_to', label: 'Effective to', type: 'datetime' },
              ...EVIDENCE,
            ],
            send: (v, intentId, current) => backendApi.post(`${path}/drafts`, {
              ...scope, base_id: current?.id ?? null, intent_id: intentId, reason: v.reason,
              evidence: lines(v.evidence), effective_from: toIso(v.effective_from),
              effective_to: toIso(v.effective_to), values: chosen.values(v),
            }),
          },
          {
            label: 'Withdraw', needsCurrent: true, fields: EVIDENCE,
            send: (v, intentId, current) => backendApi.post(`${path}/withdrawals`, {
              ...scope, base_id: current?.id, draft_id: current?.id, intent_id: intentId,
              reason: v.reason, evidence: lines(v.evidence),
            }),
          },
        ]}
      />
    </Box>
  );
}
