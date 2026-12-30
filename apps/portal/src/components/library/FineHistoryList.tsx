/**
 * FR-006 obligation, appeal and decision history for fines handled on this
 * screen. Each obligation is shown in its own currency from minor units; amounts
 * are never added together. States are text plus icon: assessed, appealed,
 * upheld and corrected (reversed).
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import GavelIcon from '@mui/icons-material/Gavel';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import UndoIcon from '@mui/icons-material/Undo';
import HowToRegIcon from '@mui/icons-material/HowToReg';
import {
  formatMinorUnits,
  type LibraryAssessedFine,
  type LibraryFineAppeal,
} from '@/lib/api/library/fines-appeals';
import { formatLibraryDate } from '@/lib/api/library/library-request';
import { LIBRARY_TARGET_SX, LIBRARY_WRAP_SX } from './LibraryViewStates.helpers';

export type FineHistoryEntry =
  | { kind: 'assessed'; fine: LibraryAssessedFine }
  | { kind: 'appealed'; appeal: LibraryFineAppeal }
  | { kind: 'decided'; appeal: LibraryFineAppeal };

function Line({ children }: { children: string }) {
  return <Typography variant="body2" sx={{ display: 'block', ...LIBRARY_WRAP_SX }}>{children}</Typography>;
}

function Heading({ Icon, children }: { Icon: typeof GavelIcon; children: string }) {
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
      <Icon fontSize="small" aria-hidden="true" />
      <Typography component="h3" variant="subtitle1" fontWeight={600}>{children}</Typography>
    </Box>
  );
}

function Assessed({ fine, onAppeal }: { fine: LibraryAssessedFine; onAppeal: (fineId: string) => void }) {
  const ob = fine.obligation;
  const money = ob ? formatMinorUnits(ob.amount_minor, ob.currency) : null;
  return (
    <>
      <Heading Icon={ReceiptLongIcon}>Fine assessed</Heading>
      {ob ? (
        <>
          <Line>{money ? `Amount: ${money}` : 'Amount: not readable'}</Line>
          <Line>{`Currency: ${ob.currency}`}</Line>
          <Line>{`Policy version reference: ${ob.policy_version_id}`}</Line>
        </>
      ) : (
        <Line>No exact-money obligation was returned for this fine.</Line>
      )}
      <Line>Remaining headroom is shown in the list of fine obligations below.</Line>
      <Line>{`Fine reference: ${fine.id}`}</Line>
      <Button variant="outlined" sx={{ ...LIBRARY_TARGET_SX, justifySelf: 'start' }} aria-label={`Appeal fine ${fine.id}`} onClick={() => onAppeal(fine.id)}>
        Appeal this fine
      </Button>
    </>
  );
}

function Appealed({ appeal, onDecide }: { appeal: LibraryFineAppeal; onDecide: (appealId: string) => void }) {
  return (
    <>
      <Heading Icon={GavelIcon}>Appealed</Heading>
      <Line>The fine is disputed until a reviewer decides.</Line>
      {appeal.timely === false && <Line>Filed after the appeal window. A reviewer will decide whether to consider it.</Line>}
      {appeal.filed_on && <Line>{`Filed on ${formatLibraryDate(appeal.filed_on)}`}</Line>}
      <Line>{`Appeal reference: ${appeal.id}`}</Line>
      <Button variant="outlined" sx={{ ...LIBRARY_TARGET_SX, justifySelf: 'start' }} aria-label={`Decide appeal ${appeal.id}`} onClick={() => onDecide(appeal.id)}>
        Decide this appeal
      </Button>
    </>
  );
}

function Decided({ appeal }: { appeal: LibraryFineAppeal }) {
  const reversed = appeal.status === 'reversed';
  return (
    <>
      <Heading Icon={reversed ? UndoIcon : HowToRegIcon}>{reversed ? 'Corrected: fine reversed' : 'Appeal decided: fine upheld'}</Heading>
      <Line>{reversed ? 'The fine is no longer collectable.' : 'The fine stands and is pending again.'}</Line>
      {appeal.decision_reason && <Line>{`Reason: ${appeal.decision_reason}`}</Line>}
      {appeal.decided_on && <Line>{`Decided on ${formatLibraryDate(appeal.decided_on)}`}</Line>}
    </>
  );
}

export function FineHistoryList(props: {
  entries: FineHistoryEntry[];
  onAppeal: (fineId: string) => void;
  onDecide: (appealId: string) => void;
}) {
  if (props.entries.length === 0) {
    return <Typography role="status">No fines or appeals on this screen yet</Typography>;
  }
  return (
    <Box component="ul" aria-label="Fines and appeals" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 1.5 }}>
      {props.entries.map((entry) => (
        <Paper component="li" key={`${entry.kind}-${entry.kind === 'assessed' ? entry.fine.id : entry.appeal.id}`} variant="outlined" sx={{ p: 2, display: 'grid', gap: 0.5 }}>
          {entry.kind === 'assessed' && <Assessed fine={entry.fine} onAppeal={props.onAppeal} />}
          {entry.kind === 'appealed' && <Appealed appeal={entry.appeal} onDecide={props.onDecide} />}
          {entry.kind === 'decided' && <Decided appeal={entry.appeal} />}
        </Paper>
      ))}
    </Box>
  );
}
