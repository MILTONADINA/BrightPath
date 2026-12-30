import { useState } from 'react';
import { Box, Button } from '@mui/material';
import { backendApi } from '@/lib/api/backendApi';
import { FieldsDialog } from '@/components/governed/FieldsDialog';
import { GovernedPager } from '@/components/governed/GovernedPager';
import { describeInstant, toIso } from '@/components/governed/values';
import { DISCLOSURE_PATH, EVIDENCE_FIELDS, evidence, latestVersion, loadReceipts } from './policy-api';
import { ReceiptCard } from './ReceiptCard';

const KEY = ['alumni-policy', 'disclosure'] as const;

export function DisclosureTab({ mayDraft }: { mayDraft: boolean }) {
  const [drafting, setDrafting] = useState(false);
  const [publishing, setPublishing] = useState<{ id: string; expectedVersion: number } | null>(null);
  return (
    <Box>
      {mayDraft && <Button variant="contained" sx={{ mb: 2 }} onClick={() => setDrafting(true)}>Draft a version</Button>}
      <GovernedPager
        queryKey={KEY}
        load={(cursor) => loadReceipts(DISCLOSURE_PATH, cursor)}
        emptyText="No disclosure policy has been drafted."
        render={(row, loaded) => {
          const draft = row.operation === 'DIRECTORY_PROPOSE';
          const published = loaded.filter((r) => r.operation === 'DIRECTORY_PUBLISH');
          const done = published.some((r) => r.values.proposalId === row.id);
          return (
            <ReceiptCard
              row={row}
              title={draft ? (done ? 'Draft (published)' : 'Draft') : `Published version ${row.version}`}
              detail={`Minimum cohort ${String(row.values.minCohort)}, ${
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
          title="Draft a disclosure policy" submitLabel="Save draft" invalidate={KEY}
          onClose={() => setDrafting(false)}
          fields={[
            { name: 'minCohort', label: 'Minimum cohort', type: 'number' },
            { name: 'effectiveFrom', label: 'Effective from', type: 'datetime' },
            { name: 'effectiveUntil', label: 'Effective until', type: 'datetime', optional: true },
            ...EVIDENCE_FIELDS,
          ]}
          onSubmit={(v, intentId) => backendApi.post(DISCLOSURE_PATH, {
            ...evidence(v, intentId), minCohort: Number(v.minCohort), mode: 'DENY',
            effectiveFrom: toIso(v.effectiveFrom), effectiveUntil: toIso(v.effectiveUntil),
          })}
        />
      )}
      {publishing && (
        <FieldsDialog
          title="Publish this draft" submitLabel="Publish" invalidate={KEY}
          onClose={() => setPublishing(null)} fields={EVIDENCE_FIELDS}
          onSubmit={(v, intentId) => backendApi.post(`${DISCLOSURE_PATH}/${publishing.id}/publish`, {
            ...evidence(v, intentId), expectedVersion: publishing.expectedVersion,
          })}
        />
      )}
    </Box>
  );
}
