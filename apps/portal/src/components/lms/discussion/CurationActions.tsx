/**
 * Pin, endorse (one contribution version) and lock / reopen (one thread)
 * for FR-006, FR-008 and FR-009. Each is its own capability; each control is
 * rendered only when the server grants it, and each opens the reason dialog.
 * The server decides whether a pin or endorsement is shown afterwards (a pin
 * never discloses withheld bytes; an edit or loss of authority invalidates an
 * endorsement), and the page re-reads the thread to render that decision.
 */

import { useId } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import type { LmsContributionView, LmsThreadState } from '@/lib/api/lms/discussion';
import { can, LMS_DISCUSSION_CAP, type DiscussionGrants, type LmsDiscussionCap } from './discussionGrants';
import { ReasonDialog, type ReasonDialogValues } from './ReasonDialog';
import { useDiscussionActionDialog } from './useDiscussionActionDialog';

type CurationKey = 'pin' | 'endorse' | 'lock' | 'reopen';

interface CurationSpec {
  key: CurationKey;
  cap: LmsDiscussionCap;
  label: string;
  title: string;
  stored: readonly string[];
  done: string;
}

const STORED = [
  'Your account as the actor and the time the server recorded the action',
  'Your reason and, if given, the evidence reference',
];

const SPECS: Record<CurationKey, CurationSpec> = {
  pin: {
    key: 'pin',
    cap: LMS_DISCUSSION_CAP.PIN,
    label: 'Pin',
    title: 'Pin this contribution',
    stored: [
      ...STORED,
      'The exact contribution version you pinned',
      'Pinning grants no new access: if the contribution is later hidden, the pin shows nothing of it',
    ],
    done: 'Pin recorded.',
  },
  endorse: {
    key: 'endorse',
    cap: LMS_DISCUSSION_CAP.ENDORSE,
    label: 'Endorse answer',
    title: 'Endorse this answer version',
    stored: [
      ...STORED,
      'The exact answer version you endorsed',
      'The endorsement stops showing if the answer is edited or your endorsement authority ends; the record is kept',
    ],
    done: 'Endorsement recorded for this answer version.',
  },
  lock: {
    key: 'lock',
    cap: LMS_DISCUSSION_CAP.LOCK,
    label: 'Lock thread',
    title: 'Lock this thread',
    stored: [
      ...STORED,
      'The thread version you locked',
      'Permitted history stays readable; corrections and appeals stay available',
    ],
    done: 'Thread locked. New replies are no longer accepted.',
  },
  reopen: {
    key: 'reopen',
    cap: LMS_DISCUSSION_CAP.REOPEN,
    label: 'Reopen thread',
    title: 'Reopen this thread',
    stored: [...STORED, 'The thread version you reopened'],
    done: 'Thread reopened. Replies are accepted again.',
  },
};

export type CurationTarget =
  | { kind: 'contribution'; item: LmsContributionView }
  /** `thread` is null when the server returned no lock state: lock/reopen stay disabled. */
  | { kind: 'thread'; thread: LmsThreadState | null };

export interface CurationActionsProps {
  topicId: string;
  target: CurationTarget;
  grants: DiscussionGrants;
  offline: boolean;
  announce: (message: string) => void;
}

interface Offered {
  spec: CurationSpec;
  version: number | null;
}

function offered(target: CurationTarget, grants: DiscussionGrants): Offered[] {
  if (target.kind === 'contribution') {
    const { item } = target;
    if (item.state !== 'visible') return [];
    const out: Offered[] = [];
    if (can(grants, SPECS.pin.cap) && !item.pinned) out.push({ spec: SPECS.pin, version: item.version });
    if (can(grants, SPECS.endorse.cap) && item.endorsed_version !== item.version) {
      out.push({ spec: SPECS.endorse, version: item.version });
    }
    return out;
  }
  const { thread } = target;
  if (!thread) {
    // Lock state unknown: offer nothing actionable, but say why.
    return [SPECS.lock, SPECS.reopen]
      .filter((s) => can(grants, s.cap))
      .map((spec) => ({ spec, version: null }));
  }
  const spec = thread.locked ? SPECS.reopen : SPECS.lock;
  return can(grants, spec.cap) ? [{ spec, version: thread.version }] : [];
}

export function CurationActions({ topicId, target, grants, offline, announce }: CurationActionsProps) {
  const dialog = useDiscussionActionDialog(topicId, announce);
  const missingId = useId();
  const list = offered(target, grants);
  if (list.length === 0) return null;
  const anyMissing = list.some((o) => o.version === null);
  const spec = dialog.last ? SPECS[dialog.last.key as CurationKey] : null;
  const targetId = target.kind === 'contribution' ? target.item.id : topicId;

  const submit = (values: ReasonDialogValues) => {
    if (!spec || !dialog.active) return;
    dialog.submit(
      {
        operation: spec.key,
        targetId,
        input: {
          base_version: dialog.active.baseVersion,
          reason: values.reason,
          evidence_ref: values.evidenceRef,
        },
      },
      () => spec.done,
    );
  };

  return (
    <Box
      sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}
      role="group"
      aria-label={target.kind === 'thread' ? 'Thread curation actions' : 'Curation actions'}
    >
      {list.map(({ spec: s, version }) => (
        <Button
          key={s.key}
          size="small"
          variant="outlined"
          color="inherit"
          disabled={version === null || offline}
          aria-describedby={version === null ? missingId : undefined}
          onClick={(e) => {
            if (version !== null) dialog.open(s.key, e.currentTarget, version);
          }}
        >
          {s.label}
        </Button>
      ))}
      {anyMissing && (
        <Typography id={missingId} variant="caption" color="text.secondary">
          Lock and reopen are not available yet because the server did not return the thread’s lock state.
        </Typography>
      )}
      {spec && (
        <ReasonDialog
          open={!!dialog.active}
          title={spec.title}
          actionLabel={spec.label}
          stored={spec.stored}
          pending={dialog.pending}
          offline={offline}
          refusal={dialog.refusal}
          returnFocusRef={dialog.triggerRef}
          onSubmit={submit}
          onClose={dialog.close}
        />
      )}
    </Box>
  );
}
