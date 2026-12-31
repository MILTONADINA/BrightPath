import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Box, Button } from '@mui/material';
import { backendApi } from '@/lib/api/backendApi';
import { FieldsDialog } from '@/components/governed/FieldsDialog';
import { RefusalNotice } from '@/components/governed/refusal';
import { toIso } from '@/components/governed/values';
import { DECISION_FIELDS, QUALIFICATION_PATH, decisionBody, loadChoices, words } from './governed-api';
import { RequestList } from './RequestList';

export function QualificationTab({ organizationId, mayDraft }: { organizationId: string; mayDraft: boolean }) {
  const [granting, setGranting] = useState(false);
  const [withdrawing, setWithdrawing] = useState<string | null>(null);
  const staff = useQuery({
    queryKey: ['tvet-governed', 'staff', organizationId],
    queryFn: () => loadChoices('/staff', (s) => words(s.first_name, s.last_name, s.firstName, s.lastName, s.email) || String(s.id)),
    retry: false,
  });
  const name = (id: unknown) => staff.data?.find((s) => s.value === id)?.label ?? 'staff member';
  const key = ['tvet-governed', QUALIFICATION_PATH];
  return (
    <Box>
      {mayDraft && <Button variant="contained" sx={{ mb: 2 }} onClick={() => setGranting(true)}>Draft a qualification</Button>}
      {staff.isError && <RefusalNotice error={staff.error} />}
      <RequestList
        path={QUALIFICATION_PATH} organizationId={organizationId}
        emptyText="No assessor qualification has been drafted."
        describe={(row) => row.payload.action === 'withdraw'
          ? 'Withdrawal of a qualification'
          : `Qualification for ${name(row.payload.staffId)}${row.payload.unitKey ? `, unit ${String(row.payload.unitKey)}` : ''}`}
        extraActions={(row) => mayDraft && row.decision === 'approve' && row.payload.action === 'grant'
          ? <Button onClick={() => setWithdrawing(row.id)}>Draft withdrawal</Button>
          : null}
      />
      {granting && (
        <FieldsDialog
          title="Draft an assessor qualification" submitLabel="Save draft" invalidate={key}
          onClose={() => setGranting(false)}
          fields={[
            { name: 'staff_id', label: 'Staff member', type: 'select', options: staff.data ?? [] },
            { name: 'unit_key', label: 'Unit key', optional: true },
            { name: 'external', label: 'External assessor', type: 'check' },
            { name: 'effective_from', label: 'Effective from', type: 'datetime' },
            { name: 'effective_until', label: 'Effective until', type: 'datetime', optional: true },
            ...DECISION_FIELDS,
          ]}
          onSubmit={(v, intentId) => backendApi.post(QUALIFICATION_PATH, {
            ...decisionBody(v, intentId, organizationId), action: 'grant',
            staff_id: v.staff_id, external: v.external === 'true',
            ...(v.unit_key ? { unit_key: v.unit_key } : {}),
            effective_from: toIso(v.effective_from),
            ...(v.effective_until ? { effective_until: toIso(v.effective_until) } : {}),
          })}
        />
      )}
      {withdrawing && (
        <FieldsDialog
          title="Draft a withdrawal" submitLabel="Save draft" invalidate={key}
          onClose={() => setWithdrawing(null)}
          fields={[{ name: 'effective_from', label: 'Effective from', type: 'datetime' }, ...DECISION_FIELDS]}
          onSubmit={(v, intentId) => backendApi.post(QUALIFICATION_PATH, {
            ...decisionBody(v, intentId, organizationId), action: 'withdraw',
            // A published grant request keeps its id as the qualification id.
            qualification_id: withdrawing, effective_from: toIso(v.effective_from),
          })}
        />
      )}
    </Box>
  );
}
