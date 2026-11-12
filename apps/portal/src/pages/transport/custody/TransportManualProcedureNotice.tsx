/**
 * FR-008 / US-38.6: shown in place of any status or custody claim whenever a
 * transport call could not be confirmed. It never states what the server
 * would have said; it pins the school's manual procedure.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import { TRANSPORT_COPY } from '@/lib/api/transport/custody-records';

export interface TransportManualProcedureNoticeProps {
  /** Optional extra line, e.g. the handover or emergency copy. */
  detail?: string;
}

export function TransportManualProcedureNotice({ detail }: TransportManualProcedureNoticeProps) {
  return (
    <Alert severity="warning" role="alert" data-testid="transport-manual-procedure">
      <AlertTitle>{TRANSPORT_COPY.notConfirmedManual}</AlertTitle>
      {detail}
    </Alert>
  );
}

export default TransportManualProcedureNotice;
