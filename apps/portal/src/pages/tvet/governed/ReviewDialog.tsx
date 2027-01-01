import { useQuery } from '@tanstack/react-query';
import { idempotentPost } from '@/lib/api/comm-safety';
import { FieldsDialog } from '@/components/governed/FieldsDialog';
import { RefusalNotice } from '@/components/governed/refusal';
import { choicesKey, decisionBody, loadChoices, type GovernedRequest } from './governed-api';

interface Props {
  path: string;
  organizationId: string;
  row: GovernedRequest;
  decision: 'approve' | 'reject';
  invalidate: readonly unknown[];
  intents: Map<string, string>;
  onClose: () => void;
}

/** One decision on one draft version, with stored evidence of its attachment. */
export function ReviewDialog({ path, organizationId, row, decision, invalidate, intents, onClose }: Props) {
  const attachmentId = String(row.payload.attachmentId);
  const evidence = useQuery({
    queryKey: choicesKey(organizationId, 'evidence', attachmentId),
    queryFn: () => loadChoices(organizationId, 'evidence', attachmentId),
    retry: false,
  });
  if (evidence.isError) return <RefusalNotice error={evidence.error} />;
  const publishing = decision === 'approve';
  return (
    <FieldsDialog
      title={publishing ? 'Publish this request' : 'Reject this request'}
      submitLabel={publishing ? 'Publish' : 'Reject'}
      intents={intents} invalidate={invalidate} onClose={onClose}
      fields={[
        { name: 'reason', label: 'Reason', multiline: true },
        { name: 'evidence_ref', label: 'Evidence', type: 'select', options: evidence.data ?? [] },
      ]}
      onSubmit={(v, intentId) => idempotentPost(`${path}/${row.id}/review`, {
        ...decisionBody(v, intentId, organizationId), decision, reviewed_version: row.version,
      })}
    />
  );
}
