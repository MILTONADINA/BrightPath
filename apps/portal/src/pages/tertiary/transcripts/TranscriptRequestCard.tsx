/**
 * One transcript request in the staff queue (feature 90 Screen Requirements item 3):
 * purpose, recipient, independent type chips, the exact-money fee obligation, labels,
 * the issuer-only Issue action with its source-frozen preview and verification status,
 * disclosure selection with re-authorization, delivery-only records and capability-only
 * retrieval. Role checks here only hide controls; NestJS authorizes every call.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Divider from '@mui/material/Divider';
import Typography from '@mui/material/Typography';
import type {
  TranscriptDeliveryRecord,
  TranscriptIssuance,
  TranscriptLabelRecord,
  TranscriptQueueRequest,
  TranscriptSelection,
} from '@/lib/api/transcript-issuance';
import { useTranscriptFeeObligation } from '@/hooks/useTranscriptIssuance';
import { classifyTranscriptError } from './transcript-errors';
import {
  FEE_PROTECTED_RIGHT_NOTE,
  deliveryClaimText,
  feeObligationText,
  type TranscriptLabelView,
} from './transcript-labels';
import { TranscriptTypeChips } from './TranscriptTypeChips';
import { TranscriptLabelsSummary } from './TranscriptLabelsSummary';
import { DisclosureSelectionDialog } from './DisclosureSelectionDialog';
import { TranscriptLabelDialog } from './TranscriptLabelDialog';
import { IssueTranscriptDialog } from './IssueTranscriptDialog';
import { TranscriptDeliveryDialog } from './TranscriptDeliveryDialog';
import { IssuanceVerificationPanel } from './IssuanceVerificationPanel';

export interface TranscriptQueueAbilities {
  canPrepare: boolean;
  canIssue: boolean;
  canRetrieve: boolean;
}

interface Props {
  request: TranscriptQueueRequest;
  abilities: TranscriptQueueAbilities;
  isOnline: boolean;
}

type DialogName = 'selection' | 'labels' | 'issue' | 'delivery' | null;

/** The document view: authenticity is official only when the server issued it. */
export function documentView(
  labels: TranscriptLabelRecord | null,
  issuance: TranscriptIssuance | null,
): TranscriptLabelView | null {
  if (!labels && !issuance) return null;
  return {
    scope: labels?.scope ?? null,
    authenticity: issuance ? 'official' : (labels?.authenticity ?? null),
    as_of: labels?.as_of ?? null,
    pending_results: labels?.pending_results ?? [],
    appealed_results: labels?.appealed_results ?? [],
    omitted_results: labels?.omitted_results ?? [],
    issuance: issuance
      ? { issuer_id: issuance.issuer_id, key_version: issuance.key_version, issued_at: issuance.issued_at }
      : null,
    markers_reported: labels !== null,
  };
}

function FeeLine({ requestId }: { requestId: string }) {
  const fee = useTranscriptFeeObligation(requestId);
  let text: string;
  if (fee.isLoading) text = 'Loading fee obligation...';
  else if (fee.isError) {
    text = classifyTranscriptError(fee.error).kind === 'denied' ? 'Fee not visible to you' : 'Fee could not be loaded';
  } else text = feeObligationText(fee.data);
  return (
    <Box>
      <Typography variant="body2" data-testid="transcript-fee">
        Fee: {text}
      </Typography>
      {fee.data && (
        <Typography variant="caption" color="text.secondary">
          {FEE_PROTECTED_RIGHT_NOTE}
        </Typography>
      )}
    </Box>
  );
}

export function TranscriptRequestCard({ request, abilities, isOnline }: Props) {
  const [dialog, setDialog] = useState<DialogName>(null);
  const [selection, setSelection] = useState<TranscriptSelection | null>(null);
  const [labels, setLabels] = useState<TranscriptLabelRecord | null>(null);
  const [issuance, setIssuance] = useState<TranscriptIssuance | null>(null);
  const [delivery, setDelivery] = useState<TranscriptDeliveryRecord | null>(null);
  const offline = !isOnline;
  const view = documentView(labels, issuance);
  const close = () => setDialog(null);
  const recipient = selection?.recipient_id
    ? selection.recipient_id
    : request.destination
      ? `${request.destination} (as requested; not yet authorized)`
      : 'Not selected';

  return (
    <Card variant="outlined" data-testid="transcript-request-card">
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
          <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 600 }}>
            {request.student_name}
            {request.admission_number ? ` (${request.admission_number})` : ''}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Status: {request.status ?? 'unknown'}
          </Typography>
        </Box>
        <Typography variant="body2">Purpose: {selection?.purpose_code ?? request.purpose ?? 'Not selected'}</Typography>
        <Typography variant="body2" data-testid="transcript-recipient">
          Recipient: {recipient}
        </Typography>
        <TranscriptTypeChips scope={labels?.scope ?? null} authenticity={selection?.transcript_type ?? null} />
        <FeeLine requestId={request.id} />
        {view && <TranscriptLabelsSummary view={view} />}
        {issuance && (
          <IssuanceVerificationPanel issuanceId={issuance.id} canRetrieve={abilities.canRetrieve} disabled={offline} />
        )}
        {delivery && (
          <Typography variant="body2" data-testid="transcript-delivery-claim">
            {deliveryClaimText(delivery)}
          </Typography>
        )}
        <Divider />
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          {abilities.canPrepare && (
            <Button size="small" onClick={() => setDialog('selection')} disabled={offline}>
              {selection ? 'Change purpose or recipient' : 'Select purpose and recipient'}
            </Button>
          )}
          {abilities.canPrepare && (
            <Button size="small" onClick={() => setDialog('labels')} disabled={offline}>
              Label
            </Button>
          )}
          {abilities.canIssue && (
            <Button size="small" variant="contained" onClick={() => setDialog('issue')} disabled={offline}>
              Issue
            </Button>
          )}
          {abilities.canPrepare && selection && (
            <Button size="small" onClick={() => setDialog('delivery')} disabled={offline}>
              Record delivery
            </Button>
          )}
        </Box>
      </CardContent>
      {dialog === 'selection' && (
        <DisclosureSelectionDialog
          open
          requestId={request.id}
          previous={selection}
          disabled={offline}
          onClose={close}
          onSelected={(next) => {
            if (selection && next.recipient_id !== selection.recipient_id) setDelivery(null);
            setSelection(next);
          }}
        />
      )}
      {dialog === 'labels' && (
        <TranscriptLabelDialog open requestId={request.id} disabled={offline} onClose={close} onRecorded={setLabels} />
      )}
      {dialog === 'issue' && (
        <IssueTranscriptDialog open requestId={request.id} disabled={offline} onClose={close} onIssued={setIssuance} />
      )}
      {dialog === 'delivery' && selection && (
        <TranscriptDeliveryDialog
          open
          requestId={request.id}
          selection={selection}
          disabled={offline}
          onClose={close}
          onRecorded={setDelivery}
        />
      )}
    </Card>
  );
}
