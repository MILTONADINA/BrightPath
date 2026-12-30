import { useState } from 'react';
import { Alert, Box, Button } from '@mui/material';
import { backendApi } from '@/lib/api/backendApi';
import { FieldsDialog } from '@/components/governed/FieldsDialog';
import { GovernedPager } from '@/components/governed/GovernedPager';
import { describeInstant, toIso } from '@/components/governed/values';
import { useAuth } from '@/contexts/AuthContext';
import { EVIDENCE_FIELDS, evidence, latestVersion, type PolicyReceipt } from './policy-api';
import { ReceiptCard } from './ReceiptCard';

const PATH = '/alumni/quiet-hours-policies';

/** `HH:MM` to minutes after midnight. */
const minutes = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};
const clock = (value: unknown) => {
  const total = Number(value);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

/** J173: draft, publish by a second person, history. */
export function QuietHoursTab({ mayDraft }: { mayDraft: boolean }) {
  const organizationId = useAuth().getCurrentOrganizationId();
  const [drafting, setDrafting] = useState(false);
  const [publishing, setPublishing] = useState<{ id: string; expectedVersion: number } | null>(null);
  if (!organizationId) return <Alert severity="info">Select a school to continue.</Alert>;
  const key = ['alumni-policy', 'quiet-hours', organizationId];
  return (
    <Box>
      {mayDraft && <Button variant="contained" sx={{ mb: 2 }} onClick={() => setDrafting(true)}>Draft a version</Button>}
      <GovernedPager
        queryKey={key}
        load={async (cursor) => {
          const { data } = await backendApi.get<{ data: PolicyReceipt[]; nextCursor: string | null }>(PATH, {
            params: { organizationId, limit: 100, ...(cursor ? { after: cursor } : {}) },
          });
          return { rows: data.data, next: data.nextCursor };
        }}
        emptyText="No quiet-hours policy has been drafted."
        render={(row, loaded) => {
          const draft = row.operation === 'QUIET_PROPOSE';
          const published = loaded.filter((r) => r.operation === 'QUIET_PUBLISH');
          const done = published.some((r) => r.values.proposalId === row.id);
          return (
            <ReceiptCard
              row={row}
              title={draft ? (done ? 'Draft (published)' : 'Draft') : `Published version ${row.version}`}
              detail={`${clock(row.values.startMinute)} to ${clock(row.values.endMinute)}, ${String(row.values.timezone)}, ${
                describeInstant(row.values.effectiveFrom, 'effective', 'no start date')}, ${
                describeInstant(row.values.effectiveUntil, 'until', 'no end date')}`}
              actions={draft && !done ? (
                <Button onClick={() => setPublishing({ id: row.id, expectedVersion: latestVersion(published) })}>
                  Publish as approver
                </Button>
              ) : undefined}
            />
          );
        }}
      />
      {drafting && (
        <FieldsDialog
          title="Draft quiet hours" submitLabel="Save draft" invalidate={key}
          onClose={() => setDrafting(false)}
          fields={[
            { name: 'timezone', label: 'Time zone (IANA name)' },
            { name: 'start', label: 'Quiet from', helper: '24-hour HH:MM' },
            { name: 'end', label: 'Quiet until', helper: '24-hour HH:MM' },
            { name: 'effectiveFrom', label: 'Effective from', type: 'datetime' },
            { name: 'effectiveUntil', label: 'Effective until', type: 'datetime', optional: true },
            ...EVIDENCE_FIELDS,
          ]}
          onSubmit={(v, intentId) => backendApi.post(PATH, {
            ...evidence(v, intentId), organizationId, timezone: v.timezone,
            startMinute: minutes(v.start), endMinute: minutes(v.end),
            effectiveFrom: toIso(v.effectiveFrom), effectiveUntil: toIso(v.effectiveUntil),
          })}
        />
      )}
      {publishing && (
        <FieldsDialog
          title="Publish this draft" submitLabel="Publish" invalidate={key}
          onClose={() => setPublishing(null)} fields={EVIDENCE_FIELDS}
          onSubmit={(v, intentId) => backendApi.post(`${PATH}/${publishing.id}/publish`, {
            ...evidence(v, intentId), organizationId, expectedVersion: publishing.expectedVersion,
          })}
        />
      )}
    </Box>
  );
}
