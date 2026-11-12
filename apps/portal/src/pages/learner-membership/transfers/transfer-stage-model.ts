/**
 * Pure view model of the external transfer saga (FR-011). The six stages are read from the
 * server's stage history; this file decides nothing. It mirrors the server's transition table
 * only to choose which form to show: the server stays the authority and answers
 * TRANSFER.STAGE.NOT_ALLOWED for anything else.
 */
import type {
  TransferDecision,
  TransferHandoverStep,
  TransferSagaDetail,
  TransferStage,
} from '@/lib/api/learner-membership/transfers';

export type TransferStageKey =
  | 'request' | 'source_decision' | 'destination_decision'
  | 'handover' | 'source_closure' | 'destination_enrolment';
export type TransferStageStatus = 'done' | 'pending' | 'failed' | 'refused' | 'not_reached';

export interface TransferStageView {
  key: TransferStageKey;
  label: string;
  status: TransferStageStatus;
  /** The status in words; colour is never the only signal. */
  statusText: string;
  detail: string | null;
}

export const TRANSFER_STATE_LABELS: Record<string, string> = {
  requested: 'Requested',
  source_approved: 'Source approved',
  source_refused: 'Source refused',
  staged: 'Minimum record staged',
  reconciliation_open: 'Reconciliation case open',
  destination_accepted: 'Destination accepted',
  destination_rejected: 'Destination rejected',
  packet_issued: 'Handover packet issued',
  handed_over: 'Handed over',
  source_closed: 'Source closed',
  destination_failed: 'Destination failed',
  completed: 'Completed',
  compensated: 'Compensated',
};
export const TRANSFER_DIRECTION_LABELS: Record<string, string> = {
  out: 'Transfer out (this school is the source)',
  in: 'Transfer in (this school is the destination)',
};

const STATUS_TEXT: Record<TransferStageStatus, string> = {
  done: 'Done',
  pending: 'Pending',
  failed: 'Failed',
  refused: 'Refused',
  not_reached: 'Not reached',
};
const STOPPED_STATES = new Set(['source_refused', 'destination_rejected', 'compensated']);
const TERMINAL_STATES = new Set(['completed', 'compensated']);

/** An unknown state is shown as it is, never mapped to a known one. */
export function transferStateLabel(state: string): string {
  return TRANSFER_STATE_LABELS[state] ?? `Unrecognised state (${state})`;
}

function recorded(stages: TransferStage[], stage: string, outcome: string): boolean {
  return stages.some((row) => row.stage === stage && row.outcome === outcome);
}

function decisionStage(
  key: 'source_decision' | 'destination_decision',
  label: string,
  stages: TransferStage[],
): TransferStageView {
  if (recorded(stages, key, 'approve')) return { key, label, status: 'done', statusText: 'Done: approved', detail: null };
  if (recorded(stages, key, 'refuse')) return { key, label, status: 'refused', statusText: 'Refused', detail: null };
  return { key, label, status: 'pending', statusText: STATUS_TEXT.pending, detail: null };
}

/** The six stages of FR-011, in order, each with its state in words. */
export function buildTransferStages(saga: TransferSagaDetail): TransferStageView[] {
  const { stages, direction, state } = saga;
  const effective = recorded(stages, 'handover', 'effective');
  const enrolled = recorded(stages, 'handover', 'destination_enrolled');
  const failed = recorded(stages, 'handover', 'destination_failed') || state === 'destination_failed';

  const destination = decisionStage('destination_decision', 'Destination decision', stages);
  if (direction === 'in' && destination.status === 'pending') {
    if (recorded(stages, 'admit', 'conflict')) {
      destination.detail = 'Possible duplicate identity: a reconciliation case is open. Nothing was merged.';
    } else if (recorded(stages, 'admit', 'staged')) {
      destination.detail = 'Minimum record staged apart from local learner records.';
    }
  }

  const views: TransferStageView[] = [
    { key: 'request', label: 'Request', status: 'done', statusText: 'Done: recorded', detail: 'A request grants no access to any learner record.' },
    decisionStage('source_decision', 'Source decision', stages),
    destination,
    {
      key: 'handover',
      label: 'Effective handover',
      status: effective ? 'done' : 'pending',
      statusText: effective ? 'Done: effective' : STATUS_TEXT.pending,
      detail: !effective && recorded(stages, 'export', 'issued')
        ? 'Handover packet issued. The effective handover is not recorded yet.'
        : null,
    },
    direction === 'out'
      ? {
          key: 'source_closure',
          label: 'Source closure',
          status: effective ? 'done' : 'pending',
          statusText: effective ? 'Done: source membership closed' : STATUS_TEXT.pending,
          detail: effective ? 'Source history is kept.' : null,
        }
      : {
          key: 'source_closure',
          label: 'Source closure',
          status: 'pending',
          statusText: 'Pending: not recorded here',
          detail: 'The source is an external institution; this school holds no record of its closure.',
        },
    {
      key: 'destination_enrolment',
      label: 'Destination enrolment',
      status: enrolled ? 'done' : failed ? 'failed' : 'pending',
      statusText: enrolled ? 'Done: enrolled' : failed ? 'Failed' : STATUS_TEXT.pending,
      detail: failed && !enrolled ? 'The destination did not enrol the learner. No destination access exists.' : null,
    },
  ];

  if (!STOPPED_STATES.has(state)) return views;
  // After a refusal or a compensation the later stages can no longer happen.
  return views.map((view) =>
    view.status === 'pending'
      ? { ...view, status: 'not_reached' as const, statusText: STATUS_TEXT.not_reached, detail: null }
      : view,
  );
}

/**
 * A transfer is complete only when the server says so AND the history holds both the
 * effective handover and the destination enrolment. Anything else is not complete.
 */
export function isTransferComplete(saga: TransferSagaDetail): boolean {
  return (
    saga.completed === true &&
    saga.state === 'completed' &&
    recorded(saga.stages, 'handover', 'effective') &&
    recorded(saga.stages, 'handover', 'destination_enrolled')
  );
}

export interface TransferActions {
  sourceDecision: TransferDecision[];
  destinationDecision: TransferDecision[];
  admit: boolean;
  exportPacket: boolean;
  handoverSteps: TransferHandoverStep[];
  compensate: boolean;
}

const BOTH: TransferDecision[] = ['approve', 'refuse'];

/** Which forms to offer for a state. A hint for the screen only; the server enforces. */
export function availableTransferActions(direction: string, state: string): TransferActions {
  const actions: TransferActions = {
    sourceDecision: [],
    destinationDecision: [],
    admit: false,
    exportPacket: false,
    handoverSteps: [],
    compensate: !TERMINAL_STATES.has(state) && state in TRANSFER_STATE_LABELS,
  };
  if (state === 'requested') actions.sourceDecision = BOTH;
  if (direction === 'out') {
    if (state === 'source_approved') actions.destinationDecision = BOTH;
    if (state === 'destination_accepted') actions.exportPacket = true;
    if (state === 'packet_issued') actions.handoverSteps = ['effective'];
    if (state === 'source_closed') actions.handoverSteps = ['destination_enrolled', 'destination_failed'];
  } else if (direction === 'in') {
    if (state === 'source_approved') actions.admit = true;
    if (state === 'staged') actions.destinationDecision = BOTH;
    // While a duplicate-identity case is open the record can be refused, never accepted.
    if (state === 'reconciliation_open') actions.destinationDecision = ['refuse'];
    if (state === 'destination_accepted') actions.handoverSteps = ['effective'];
    if (state === 'handed_over') actions.handoverSteps = ['destination_failed'];
  }
  return actions;
}

/** UTC, said so: the school timezone is not known to this screen, so none is implied. */
export function formatTransferInstant(iso: string): string {
  const instant = new Date(iso);
  if (Number.isNaN(instant.getTime())) return iso;
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
  }).format(instant) + ' UTC';
}
