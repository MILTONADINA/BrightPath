/**
 * Report, quarantine, safeguarding escalation, author correction and block
 * for one contribution (FR-002, FR-004, FR-005, FR-007, FR-010, FR-012).
 *
 * Each control is rendered ONLY when the server's thread response grants the
 * exact capability; the server still re-checks authority, audience, school,
 * separation of duties and the base version. The UI never hides content on
 * its own: after any outcome the thread is re-read and the server's
 * visibility state is rendered. An escalation shows only the opaque case id.
 */

import { useId } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import {
  LMS_REPLY_BODY_MAX,
  LMS_SAFEGUARDING_NOTE_MAX,
  type LmsContributionView,
  type LmsEscalationReceipt,
} from '@/lib/api/lms/discussion';
import { can, LMS_DISCUSSION_CAP, type DiscussionGrants, type LmsDiscussionCap } from './discussionGrants';
import { ReasonDialog, type ReasonDialogExtraField, type ReasonDialogValues } from './ReasonDialog';
import { useDiscussionActionDialog } from './useDiscussionActionDialog';

type ModerationKey = 'report' | 'quarantine' | 'escalate' | 'correct' | 'block';

interface ActionSpec {
  key: ModerationKey;
  cap: LmsDiscussionCap;
  label: string;
  title: string;
  stored: readonly string[];
  extra?: (item: LmsContributionView) => ReasonDialogExtraField;
  showEvidenceRef?: boolean;
  done: string;
}

const COMMON_STORED = [
  'Your account as the actor and the time the server recorded the action',
  'The version of the contribution you acted on',
  'Your reason and, if given, the evidence reference',
];

const SPECS: readonly ActionSpec[] = [
  {
    key: 'report',
    cap: LMS_DISCUSSION_CAP.REPORT,
    label: 'Report',
    title: 'Report this contribution',
    stored: [...COMMON_STORED, 'One report per person and version; repeating it does not add another'],
    done: 'Report recorded.',
  },
  {
    key: 'quarantine',
    cap: LMS_DISCUSSION_CAP.QUARANTINE,
    label: 'Quarantine',
    title: 'Quarantine this contribution',
    stored: [
      ...COMMON_STORED,
      'The contribution text is kept but the server withholds it from the thread',
      'The author can see that a decision was made and may appeal',
    ],
    done: 'Quarantine recorded. The thread now shows the server’s updated state.',
  },
  {
    key: 'escalate',
    cap: LMS_DISCUSSION_CAP.ESCALATE,
    label: 'Escalate to safeguarding',
    title: 'Escalate to safeguarding',
    stored: [
      ...COMMON_STORED,
      'The safeguarding note is stored only in the sealed safeguarding record, never in the thread',
      'You receive an opaque case reference and nothing else',
    ],
    extra: () => ({
      label: 'Safeguarding note',
      max: LMS_SAFEGUARDING_NOTE_MAX,
      helper: 'Visible only to people with safeguarding access.',
    }),
    done: '',
  },
  {
    key: 'correct',
    cap: LMS_DISCUSSION_CAP.CORRECT,
    label: 'Correct',
    title: 'Correct your contribution',
    stored: [
      ...COMMON_STORED,
      'The corrected text as a new version; earlier versions are kept as history',
      'Any endorsement of the earlier version stops applying',
    ],
    extra: (item) => ({ label: 'Corrected text', max: LMS_REPLY_BODY_MAX, initial: item.body ?? '' }),
    done: 'Correction recorded as a new version.',
  },
  {
    key: 'block',
    cap: LMS_DISCUSSION_CAP.BLOCK,
    label: 'Block author in this thread',
    title: 'Block this participant in this thread',
    stored: [
      ...COMMON_STORED,
      'The block applies only to this participant’s interaction in this thread',
      'The participant can see that a decision was made and may appeal',
    ],
    done: 'Block recorded for this thread.',
  },
];

export interface ModerationActionsProps {
  topicId: string;
  item: LmsContributionView;
  grants: DiscussionGrants;
  offline: boolean;
  announce: (message: string) => void;
}

function baseVersionFor(key: ModerationKey, item: LmsContributionView): number | null {
  if (key === 'block') return item.participant_version ?? null;
  return item.version;
}

export function ModerationActions({ topicId, item, grants, offline, announce }: ModerationActionsProps) {
  const dialog = useDiscussionActionDialog(topicId, announce);
  const visible = SPECS.filter((s) => {
    if (!can(grants, s.cap)) return false;
    if (s.key === 'quarantine' && item.state === 'quarantined') return false;
    return true;
  });
  const missingId = useId();
  if (visible.length === 0) return null;
  const anyMissing = visible.some((s) => baseVersionFor(s.key, item) === null);
  const spec = SPECS.find((s) => s.key === dialog.last?.key) ?? null;

  const submit = (values: ReasonDialogValues) => {
    if (!spec || !dialog.active) return;
    const base = {
      base_version: dialog.active.baseVersion,
      reason: values.reason,
      evidence_ref: values.evidenceRef,
    };
    if (spec.key === 'escalate') {
      dialog.submit(
        { operation: 'escalate', targetId: item.id, input: { ...base, safeguarding_note: values.extra } },
        (r) => `Escalated to safeguarding. Case reference: ${(r as LmsEscalationReceipt).case_id}.`,
      );
    } else if (spec.key === 'correct') {
      dialog.submit({ operation: 'correct', targetId: item.id, input: { ...base, body: values.extra } }, () => spec.done);
    } else if (spec.key === 'block') {
      dialog.submit(
        { operation: 'block', targetId: item.author_id, input: { ...base, topic_id: topicId } },
        () => spec.done,
      );
    } else {
      dialog.submit({ operation: spec.key, targetId: item.id, input: base }, () => spec.done);
    }
  };

  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }} role="group" aria-label="Moderation actions">
      {visible.map((s) => {
        const version = baseVersionFor(s.key, item);
        const missing = version === null;
        return (
          <Button
            aria-describedby={missing ? missingId : undefined}
            key={s.key}
            size="small"
            variant="outlined"
            color={s.key === 'escalate' ? 'warning' : 'inherit'}
            disabled={missing || offline}
            onClick={(e) => {
              if (version !== null) dialog.open(s.key, e.currentTarget, version);
            }}
          >
            {s.label}
          </Button>
        );
      })}
      {anyMissing && (
        <Typography id={missingId} variant="caption" color="text.secondary" sx={{ width: '100%' }}>
          Some actions are not available yet because the server did not return the version they need.
        </Typography>
      )}
      {spec && (
        <ReasonDialog
          open={!!dialog.active}
          title={spec.title}
          actionLabel={spec.label}
          stored={spec.stored}
          extraField={spec.extra?.(item)}
          showEvidenceRef={spec.showEvidenceRef ?? true}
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
