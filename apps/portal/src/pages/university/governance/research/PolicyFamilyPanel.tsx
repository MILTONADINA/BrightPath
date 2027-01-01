import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, CircularProgress } from '@mui/material';
import { withStepUp } from '@/lib/web-session/step-up-broker';
import { backendApi } from '@/lib/api/backendApi';
import { LifecyclePanel, type LifecycleRecord } from '@/components/governed/LifecyclePanel';
import type { FieldValues } from '@/components/governed/FieldsDialog';
import { toIso } from '@/components/governed/inputs';
import { DraftsList, LoadFailure } from './DraftsList';
import { PolicyHistory } from './PolicyHistory';
import { decision, EVIDENCE_FIELDS, loadDrafts, policyPath, type PolicyScope } from './policy-api';
import { FAMILIES } from './families';

/** One family of one programme: in force, draft, publish and withdraw. */
export function PolicyFamilyPanel({ family, scope }: { family: string; scope: PolicyScope }) {
  const client = useQueryClient();
  const [before, setBefore] = useState<number | null>(null);
  const base = ['research-policy', family, scope.organization_id, scope.programme_id] as const;
  const drafts = useQuery({
    queryKey: [...base, 'drafts', before],
    retry: false,
    gcTime: 0,
    queryFn: () => loadDrafts(family, scope, before),
  });
  const chosen = FAMILIES[family];
  const path = policyPath(family);
  if (drafts.isPending) return <CircularProgress aria-label="Loading" />;
  if (drafts.isError)
    return <LoadFailure error={drafts.error} onRetry={() => void drafts.refetch()} />;
  const head = drafts.data.head_id;
  const scheduled = drafts.data.scheduled;
  const older = drafts.data.next_before_revision;
  const refresh = () => client.invalidateQueries({ queryKey: base });
  return (
    <Box>
      {scheduled && (
        <Alert severity="info">
          Scheduled: version {scheduled.version}, from {scheduled.valid_from}, until{' '}
          {scheduled.valid_to ?? 'no end date'}
        </Alert>
      )}
      <LifecyclePanel
        queryKey={base}
        loadCurrent={async () =>
          (await backendApi.get<LifecycleRecord>(`${path}/current`, { params: scope })).data
        }
        actions={(current) => {
          // Only the head can be withdrawn. Never substitute it for a displayed older version.
          const target = scheduled ?? current;
          return [
            {
              label: 'Draft a version',
              fields: [
                ...chosen.fields,
                { name: 'valid_from', label: 'Valid from', type: 'datetime' },
                { name: 'valid_to', label: 'Valid to', type: 'datetime', optional: true },
                ...EVIDENCE_FIELDS,
              ],
              send: async (v, intentId) => {
                await backendApi.post(`${path}/drafts`, {
                  ...scope,
                  ...decision(v, intentId),
                  expected_head_id: head,
                  values: chosen.values(v),
                  valid_from: toIso(v.valid_from),
                  valid_to: toIso(v.valid_to),
                });
                await refresh();
              },
            },
            ...(target?.version && target.id === head
              ? [
                  {
                    label: `Withdraw version ${target.version}`,
                    submitLabel: 'Withdraw',
                    fields: [
                      {
                        name: 'valid_from',
                        label: 'Withdraw from (not in the past)',
                        type: 'datetime' as const,
                      },
                      ...EVIDENCE_FIELDS,
                    ],
                    send: async (v: FieldValues, intentId: string) => {
                      await withStepUp('ROLE_GRANT', () =>
                        backendApi.post(`${path}/withdrawals`, {
                          ...scope,
                          ...decision(v, intentId),
                          expected_head_id: target.id,
                          valid_from: toIso(v.valid_from),
                        })
                      );
                      await refresh();
                    },
                  },
                ]
              : []),
          ];
        }}
      />
      <DraftsList
        family={family}
        scope={scope}
        scheduled={scheduled}
        drafts={drafts.data.items}
        queryKey={base}
      />
      <PolicyHistory entries={drafts.data.history ?? []} />
      {before !== null && (
        <Button sx={{ minHeight: 48 }} onClick={() => setBefore(null)}>
          Newest drafts
        </Button>
      )}
      {older !== null && (
        <Button sx={{ minHeight: 48 }} onClick={() => setBefore(older)}>
          Older drafts
        </Button>
      )}
    </Box>
  );
}
