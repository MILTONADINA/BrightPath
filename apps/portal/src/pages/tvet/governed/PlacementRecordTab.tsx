import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button } from '@mui/material';
import { idempotentPost } from '@/lib/api/comm-safety';
import { FieldsDialog } from '@/components/governed/FieldsDialog';
import { RefusalNotice } from '@/components/governed/refusal';
import { toIso } from '@/components/governed/values';
import {
  DECISION_FIELDS, PLACEMENT_PATH, decisionBody, loadChoices, loadRequests, words, type GovernedRequest,
} from './governed-api';
import { RequestList } from './RequestList';

/** The published version of one attachment's record (0: none); the server refuses a stale one. */
async function currentVersion(organizationId: string, attachmentId: string, own: boolean): Promise<number> {
  let cursor: string | null = null;
  let latest = 0;
  do {
    const page: { rows: GovernedRequest[]; next: string | null } = await loadRequests(PLACEMENT_PATH, organizationId, cursor, own);
    for (const row of page.rows) {
      if (row.decision === 'approve' && row.payload.attachmentId === attachmentId) {
        latest = Math.max(latest, Number(row.payload.baseVersion) + 1);
      }
    }
    cursor = page.next;
  } while (cursor);
  return latest;
}

/** Requests carry no draft time, so publication is offered only where one
 * draft waits and it was made against the version now published. */
function onlyCurrentDraft(row: GovernedRequest, all: GovernedRequest[]): boolean {
  const same = all.filter((other) => other.payload.attachmentId === row.payload.attachmentId);
  const version = Math.max(0, ...same.filter((o) => o.decision === 'approve').map((o) => Number(o.payload.baseVersion) + 1));
  return same.filter((o) => o.decision === null).length === 1 && row.payload.baseVersion === version;
}

export function PlacementRecordTab({ organizationId, mayDraft, mayReview = false }: { organizationId: string; mayDraft: boolean; mayReview?: boolean }) {
  const versions = useRef(new Map<string, number>());
  const intents = useRef(new Map<string, string>());
  const [drafting, setDrafting] = useState(false);
  const attachments = useQuery({
    queryKey: ['tvet-governed', 'attachments', organizationId],
    queryFn: () => loadChoices('/tvet/attachments', (a) => words(a.company_name, a.start_date) || 'Unnamed attachment'),
    retry: false,
  });
  const partners = useQuery({
    queryKey: ['tvet-governed', 'partners', organizationId],
    queryFn: () => loadChoices('/tvet/partners', (p) => words(p.company_name, p.name) || 'Unnamed partner'),
    retry: false,
  });
  // Read in this render, not only in the list's callbacks, so an answer redraws the list.
  const [attachmentList, partnerList] = [attachments.data, partners.data];
  const named = (list: typeof partners.data, id: unknown) => list?.find((o) => o.value === id)?.label;
  const label = (list: typeof partners.data, id: unknown) => named(list, id) ?? 'not listed';
  return (
    <Box>
      {mayDraft && attachments.data?.length === 0 && <Alert severity="info">Create an attachment before drafting a record.</Alert>}
      {mayDraft && partners.data?.length === 0 && <Alert severity="info">Register an industry partner before drafting a record.</Alert>}
      {mayDraft && <Button disabled={!attachments.data?.length || !partners.data?.length} variant="contained" sx={{ mb: 2 }} onClick={() => setDrafting(true)}>Draft a record</Button>}
      {attachments.isError && <RefusalNotice error={attachments.error} />}
      {partners.isError && <RefusalNotice error={partners.error} />}
      <RequestList
        publishable={(row, all) => onlyCurrentDraft(row, all)
          && !!named(attachmentList, row.payload.attachmentId) && !!named(partnerList, row.payload.partnerId)}
        mayReview={mayReview} path={PLACEMENT_PATH} organizationId={organizationId}
        emptyText="No placement record has been drafted. After the first record is published, the school's placement list shows published records only."
        describe={(row) => `${row.payload.withdrawn ? 'Withdrawal' : 'Record'}: ${label(attachmentList, row.payload.attachmentId)} with ${label(partnerList, row.payload.partnerId)}`}
      />
      {drafting && (
        <FieldsDialog
          intents={intents.current} title="Draft a placement record" submitLabel="Save draft" invalidate={['tvet-governed', PLACEMENT_PATH, organizationId]}
          onClose={() => setDrafting(false)}
          fields={[
            { name: 'attachment_id', label: 'Attachment', type: 'select', options: attachments.data ?? [] },
            { name: 'partner_id', label: 'Industry partner', type: 'select', options: partners.data ?? [] },
            { name: 'withdrawn', label: 'Withdraw this record', type: 'check' },
            { name: 'effective_from', label: 'Effective from', type: 'datetime' },
            { name: 'effective_until', label: 'Effective until', type: 'datetime', optional: true },
            ...DECISION_FIELDS,
          ]}
          onSubmit={async (v, intentId) => {
            // Pin the decision base even if the first answer was lost.
            const version = versions.current.get(intentId) ?? await currentVersion(organizationId, v.attachment_id, !mayReview);
            versions.current.set(intentId, version);
            return idempotentPost(PLACEMENT_PATH, {
              ...decisionBody(v, intentId, organizationId),
              attachment_id: v.attachment_id, partner_id: v.partner_id, withdrawn: v.withdrawn === 'true',
              base_version: version,
              effective_from: toIso(v.effective_from),
              ...(v.effective_until ? { effective_until: toIso(v.effective_until) } : {}),
            });
          }}
        />
      )}
    </Box>
  );
}
