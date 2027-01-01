import { useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { idempotentPost } from '@/lib/api/comm-safety';
import { FieldsDialog } from '@/components/governed/FieldsDialog';
import { RefusalNotice } from '@/components/governed/refusal';
import { toIso } from '@/components/governed/values';
import {
  PLACEMENT_PATH, choicesKey, decisionBody, loadChoices, type Choice,
} from './governed-api';

interface Props {
  organizationId: string;
  attachment: Choice;
  partners: readonly Choice[];
  intents: Map<string, string>;
  onClose: () => void;
}

/** A new version of one attachment's record, citing stored evidence of it. */
export function DraftDialog({ organizationId, attachment, partners, intents, onClose }: Props) {
  const versions = useRef(new Map<string, number>());
  const evidence = useQuery({
    queryKey: choicesKey(organizationId, 'evidence', attachment.value),
    queryFn: () => loadChoices(organizationId, 'evidence', attachment.value),
    retry: false,
  });
  if (evidence.isError) return <RefusalNotice error={evidence.error} />;
  return (
    <FieldsDialog
      intents={intents} title={`Draft a record: ${attachment.label}`} submitLabel="Save draft"
      invalidate={['tvet-governed', organizationId, attachment.value]} onClose={onClose}
      fields={[
        { name: 'partner_id', label: 'Industry partner', type: 'select', options: partners },
        {
          name: 'evidence_ref', label: 'Evidence', type: 'select', options: evidence.data ?? [],
          helper: evidence.data?.length === 0 ? 'Add evidence to this attachment first.' : undefined,
        },
        { name: 'withdrawn', label: 'Withdraw this record', type: 'check' },
        { name: 'effective_from', label: 'Effective from', type: 'datetime' },
        { name: 'effective_until', label: 'Effective until', type: 'datetime', optional: true },
        { name: 'reason', label: 'Reason', multiline: true },
      ]}
      onSubmit={(v, intentId) => {
        // Pin the decision base even if the first answer was lost.
        const base = versions.current.get(intentId) ?? attachment.recordVersion ?? 0;
        versions.current.set(intentId, base);
        return idempotentPost(PLACEMENT_PATH, {
          ...decisionBody(v, intentId, organizationId),
          attachment_id: attachment.value, partner_id: v.partner_id, withdrawn: v.withdrawn === 'true',
          base_version: base,
          effective_from: toIso(v.effective_from),
          ...(v.effective_until ? { effective_until: toIso(v.effective_until) } : {}),
        });
      }}
    />
  );
}
