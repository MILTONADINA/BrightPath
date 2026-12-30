import { Alert, Card, CardContent, Stack, Typography } from '@mui/material';
import LockPersonIcon from '@mui/icons-material/LockPerson';
import { useAuth } from '@/contexts/AuthContext';
import {
  fetchPublicationRecords,
  publishPublicationValues,
  recordPublicationValues,
  type PublicationRecord,
} from '@/lib/api/admissions-policy-setup-api';
import { instantValue, type FormField } from './form-values';
import { IntentForm } from './IntentForm';
import { PagedSection } from './PagedSection';
import { usePagedList } from './usePagedList';
import type { KindDefinition } from './publication-kinds';

const PUBLISH_FIELDS: FormField[] = [
  { name: 'signoff_ref', label: 'Sign-off reference', maxLength: 240 },
  { name: 'reason', label: 'Reason', maxLength: 2000 },
  { name: 'effective_from', label: 'In force from', type: 'datetime' },
  { name: 'effective_to', label: 'In force until', type: 'datetime', optional: true },
  { name: 'reference', label: 'Evidence reference', maxLength: 240 },
  { name: 'source_ref', label: 'Evidence source', maxLength: 240 },
  { name: 'recorded_at', label: 'Evidence recorded at', type: 'datetime' },
];

/** Record by one named person, publish by another (FR-026). */
export function PublicationPanel({ school, def }: { school: string; def: KindDefinition }) {
  const { profile } = useAuth();
  const list = usePagedList<PublicationRecord & { grant_id: string }>(
    async (cursor) => {
      const page = await fetchPublicationRecords(school, def.kind, cursor);
      return {
        rows: page.data.map((row) => ({ ...row, grant_id: page.grant_id })),
        next: page.meta.hasMore ? page.meta.nextCursor : null,
      };
    },
    [school, def.kind]
  );
  // No product list of programmes or periods is published, so a capacity can
  // only be re-recorded for a pair an earlier record already names.
  const scopes = [
    ...new Set((list.data?.rows ?? []).map((r) => `${r.programme_id}|${r.period_id}`)),
  ];
  const fields: FormField[] =
    def.kind !== 'capacity'
      ? def.fields
      : [
          {
            name: 'scope',
            label: 'Programme and period',
            type: 'select',
            options: scopes.map((s) => ({ value: s, label: s.replace('|', ' / ') })),
          },
          ...def.fields,
        ];
  const noScope = def.kind === 'capacity' && list.status === 'ready' && scopes.length === 0;
  return (
    <Stack spacing={2}>
      {noScope && (
        <Alert severity="info">
          No programme and period has a recorded capacity yet, and the product has no list to choose
          a first one from.
        </Alert>
      )}
      <IntentForm
        fields={fields}
        submitLabel="Record values"
        onDone={list.reload}
        disabled={list.status !== 'ready'}
        send={(intent_id, v) =>
          recordPublicationValues(school, def.kind, { intent_id, ...def.toValues(v) })
        }
      />
      <PagedSection
        title="Recorded values"
        list={list}
        empty="Nothing has been recorded."
        renderRow={(record) => (
          <Card key={record.id} variant="outlined">
            <CardContent>
              <Typography>{def.describe(record)}</Typography>
              <Typography variant="body2">
                Recorded {new Date(record.created_at).toLocaleString()}. Latest published version:{' '}
                {record.current_version || 'none'}.
              </Typography>
              {record.own ? (
                <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                  <LockPersonIcon aria-hidden="true" />
                  <Typography>You recorded this, so another named person publishes it.</Typography>
                </Stack>
              ) : (
                <IntentForm
                  fields={PUBLISH_FIELDS}
                  submitLabel="Publish"
                  onDone={list.reload}
                  disabled={!profile?.id}
                  send={(intent_id, v) =>
                    publishPublicationValues(school, def.kind, {
                      intent_id,
                      ...def.ofRecord(record),
                      base_version: record.current_version,
                      grant_id: record.grant_id,
                      signoff_ref: v.signoff_ref,
                      reason: v.reason,
                      effective_from: instantValue(v.effective_from),
                      effective_to: v.effective_to ? instantValue(v.effective_to) : null,
                      evidence_provenance: [
                        {
                          reference: v.reference,
                          source_ref: v.source_ref,
                          recorded_by: profile?.id,
                          recorded_at: instantValue(v.recorded_at),
                        },
                      ],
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
