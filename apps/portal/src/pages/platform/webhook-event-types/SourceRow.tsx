import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import BlockIcon from '@mui/icons-material/Block';
import EditNoteIcon from '@mui/icons-material/EditNote';
import PublishedWithChangesIcon from '@mui/icons-material/PublishedWithChanges';
import {
  decideEventType,
  publishEventType,
  type EventTypeSource,
} from '@/lib/api/platform/webhook-event-types';

const STATUS = {
  draft: ['Waiting for approval', EditNoteIcon],
  reviewed: ['Approved, not published', CheckCircleOutlineIcon],
  revoked: ['Rejected', BlockIcon],
  published: ['Published', PublishedWithChangesIcon],
} as const;

interface Props {
  source: EventTypeSource;
  reviewRef: string;
  reason: string;
  busy: boolean;
  send: (act: () => Promise<unknown>) => void;
}

export function SourceRow({ source, reviewRef, reason, busy, send }: Props) {
  const [label, Icon] = STATUS[source.state];
  const open = source.state === 'draft' || source.state === 'reviewed';
  const cannotDecide = busy || !reviewRef || !reason;
  const name = `${source.event_type} version ${source.source_version}`;
  return (
    <Box component="li" sx={{ py: 1, display: 'grid', gap: 0.5 }}>
      <Typography>{name}</Typography>
      <Typography variant="body2">
        Schema {source.schema_version}; contract {source.payload_contract_ref}; fields {source.allowed_fields.join(', ')};
        data classes {source.data_classes.join(', ')}; up to {source.max_payload_bytes} bytes
      </Typography>
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
        <Icon aria-hidden="true" fontSize="small" />
        <Typography variant="body2">{label}</Typography>
        {!source.drafted_by_me && source.state === 'draft' && (
          <Button sx={{ minHeight: 48 }} disabled={cannotDecide} aria-label={`Approve ${name}`}
            onClick={() => send(() => decideEventType(source, 'reviewed', reviewRef, reason))}>
            Approve
          </Button>
        )}
        {!source.drafted_by_me && open && (
          <Button sx={{ minHeight: 48 }} color="error" disabled={cannotDecide} aria-label={`Reject ${name}`}
            onClick={() => send(() => decideEventType(source, 'revoked', reviewRef, reason))}>
            Reject
          </Button>
        )}
        {source.drafted_by_me && source.state === 'reviewed' && (
          <Button sx={{ minHeight: 48 }} disabled={busy} aria-label={`Publish ${name}`}
            onClick={() => send(() => publishEventType(source))}>
            Publish
          </Button>
        )}
      </Box>
    </Box>
  );
}
