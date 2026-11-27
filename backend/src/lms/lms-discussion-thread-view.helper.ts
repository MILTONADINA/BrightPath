import { Prisma } from '@prisma/client';
import { assertSafeIdentifier } from '../common/safe-sql-identifier.helper';
import {
  LMS_DISCUSSION_CAPABILITY as CAP,
  type LmsDiscussionCapabilityId,
} from '../common/capabilities/lms-discussion.capabilities';
import type { LmsDiscussionCapabilityService } from './lms-discussion-capability.service';
import type {
  LmsContributionRef,
  LmsTx,
} from './lms-discussion-contribution.port';
import type { LmsDiscussionPolicy } from './lms-discussion-policy.helper';
import type { LmsDiscussionTransitionEngine } from './lms-discussion-transition.engine';
import type {
  LmsContributionView,
  LmsVisibilityFact,
} from './lms-discussion-visibility.helper';

/**
 * Thread-view projection of feature 67 (US-67.3, US-67.4; FR-002, FR-003,
 * FR-004, FR-008): the fields the portal needs to enable moderation, appeal,
 * block and lock controls, computed only from authoritative server state.
 * Nothing here reads a role label; every grant is an exact capability held in
 * the thread's school (deny by default: no grant source today, so a caller
 * receives an empty capability list and no moderation summary it is not the
 * affected party of). Safeguarding evidence, reasons and evidence refs are
 * never selected.
 */

export const LMS_THREAD_FACT_OPERATIONS = [
  'quarantine',
  'pin',
  'endorse',
  'correct',
  'reply',
];
export const LMS_THREAD_MAX_FACTS = 2000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Capabilities the thread view may report; unlocking/retention/safeguarding never. */
export const LMS_THREAD_CAPABILITIES: readonly LmsDiscussionCapabilityId[] = [
  CAP.READ,
  CAP.REPLY,
  CAP.REPORT,
  CAP.QUARANTINE,
  CAP.BLOCK,
  CAP.ESCALATE,
  CAP.CORRECT,
  CAP.APPEAL,
  CAP.PIN,
  CAP.LOCK,
  CAP.REOPEN,
  CAP.ENDORSE,
  CAP.MODERATION_READ,
];

/** Safe summary of a quarantine or block affecting one contribution. */
export interface LmsModerationSummaryView {
  transition_id: string;
  operation: 'quarantine' | 'block';
  /** `appealed` once any appeal names this transition. */
  state: 'in_effect' | 'appealed';
  /** True only for the affected participant, holding appeal, inside the signed window. */
  appealable: boolean;
  recorded_at: string;
}

export interface LmsThreadContributionView extends LmsContributionView {
  moderation: LmsModerationSummaryView | null;
  participant_version: number | null;
}

export interface LmsThreadStateView {
  locked: boolean;
  version: number;
}

/** The exact thread capabilities the caller holds in this school, in a stable order. */
export async function lmsViewerCapabilities(
  capability: LmsDiscussionCapabilityService,
  tenantId: string,
  organizationId: string,
  actorId: string,
): Promise<LmsDiscussionCapabilityId[]> {
  const held: LmsDiscussionCapabilityId[] = [];
  for (const cap of LMS_THREAD_CAPABILITIES) {
    if (await capability.has(tenantId, organizationId, actorId, cap)) {
      held.push(cap);
    }
  }
  return held;
}

/**
 * Lock state and topic version from the authoritative transitions (the same
 * reads lock/reopen and reply use). The legacy forum flag also reads as
 * locked, exactly as the reply path refuses on it.
 */
export async function lmsThreadState(
  engine: LmsDiscussionTransitionEngine,
  tx: LmsTx,
  tenantId: string,
  organizationId: string,
  topic: LmsContributionRef,
): Promise<LmsThreadStateView> {
  const lock = await engine.latest(
    tx,
    tenantId,
    organizationId,
    'topic',
    topic.id,
    ['lock', 'unlock'],
  );
  const version = await engine.currentVersion(
    tx,
    tenantId,
    organizationId,
    'topic',
    topic.id,
  );
  return { locked: topic.forumLocked || lock?.operation === 'lock', version };
}

/** Visibility facts of one page of contributions (bounded). */
export function loadLmsThreadFacts(
  tx: LmsTx,
  tenantId: string,
  organizationId: string,
  ids: readonly string[],
): Promise<LmsVisibilityFact[]> {
  return tx.lms_discussion_transitions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      object_kind: 'contribution',
      object_id: { in: [...ids] },
      operation: { in: LMS_THREAD_FACT_OPERATIONS },
    },
    select: {
      object_id: true,
      operation: true,
      actor_id: true,
      result_version: true,
      created_at: true,
    },
    orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
    take: LMS_THREAD_MAX_FACTS,
  });
}

/** Latest correction body per contribution of the page. */
export async function loadLmsLatestCorrections(
  tx: LmsTx,
  tenantId: string,
  organizationId: string,
  ids: readonly string[],
): Promise<Map<string, { version: number; body: string }>> {
  const rows = await tx.lms_discussion_corrections.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      contribution_id: { in: [...ids] },
    },
    select: { contribution_id: true, version: true, body: true },
    orderBy: { version: 'desc' },
    take: LMS_THREAD_MAX_FACTS,
  });
  const latest = new Map<string, { version: number; body: string }>();
  for (const c of rows) {
    if (!latest.has(c.contribution_id)) {
      latest.set(c.contribution_id, { version: c.version, body: c.body });
    }
  }
  return latest;
}

/** Endorsers of the page who still hold the endorse capability in this school. */
export async function lmsCurrentEndorsers(
  capability: LmsDiscussionCapabilityService,
  tenantId: string,
  organizationId: string,
  facts: readonly LmsVisibilityFact[],
): Promise<Set<string>> {
  const checked = new Set<string>();
  const endorsers = new Set<string>();
  for (const f of facts) {
    if (f.operation !== 'endorse' || checked.has(f.actor_id)) continue;
    checked.add(f.actor_id);
    const holds = await capability.has(
      tenantId,
      organizationId,
      f.actor_id,
      CAP.ENDORSE,
    );
    if (holds) endorsers.add(f.actor_id);
  }
  return endorsers;
}

interface LmsModerationDecisionRow {
  id: string;
  operation: string;
  object_kind: string;
  object_id: string;
  created_at: Date;
}

export interface LmsThreadDecorationInput {
  tx: LmsTx;
  tenantId: string;
  organizationId: string;
  topicId: string;
  viewerId: string;
  /** Capabilities the viewer holds in this school (from lmsViewerCapabilities). */
  viewerCapabilities: readonly LmsDiscussionCapabilityId[];
  policy: LmsDiscussionPolicy | null;
  items: readonly LmsContributionView[];
  now?: number;
}

/**
 * Adds the per-contribution moderation summary and participant version.
 *
 * Moderation summary: the latest quarantine of the contribution, else the
 * latest block of its author in this thread. It is returned ONLY to the
 * contribution's author (the affected participant) or to a caller holding
 * lms.discussion.moderation.read in this school. OPEN QUESTION (OQ-67-R1):
 * whether any other party (e.g. a quarantine holder without moderation.read,
 * a guardian) may see it is answered by neither the spec nor BLUEPRINT.md, so
 * it is denied. `appealable` reflects the school's SIGNED appeal window only;
 * with no signed value it is false (the appeal itself is refused then).
 *
 * Participant version: the base version a block or a block appeal must name.
 * Returned only to a BLOCK holder or to the author about themself (the
 * version of the author's own interaction); null otherwise.
 */
export async function decorateLmsThreadItems(
  input: LmsThreadDecorationInput,
): Promise<LmsThreadContributionView[]> {
  const { tx, tenantId, organizationId, items, viewerId } = input;
  const caps = new Set(input.viewerCapabilities);
  const moderator = caps.has(CAP.MODERATION_READ);
  const canBlock = caps.has(CAP.BLOCK);
  const entitled = items.filter((i) => moderator || i.author_id === viewerId);
  const ids = entitled.map((i) => i.id);
  const authors = [...new Set(entitled.map((i) => i.author_id))];
  const decisions: LmsModerationDecisionRow[] =
    ids.length === 0
      ? []
      : await tx.lms_discussion_transitions.findMany({
          where: {
            tenant_id: tenantId,
            organization_id: organizationId,
            OR: [
              {
                object_kind: 'contribution',
                object_id: { in: ids },
                operation: 'quarantine',
              },
              {
                object_kind: 'participant',
                object_id: { in: authors },
                operation: 'block',
                scope_ref: input.topicId,
              },
            ],
          },
          select: {
            id: true,
            operation: true,
            object_kind: true,
            object_id: true,
            created_at: true,
          },
          orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
          take: LMS_THREAD_MAX_FACTS,
        });
  const appeals: Array<{ scope_ref: string | null }> =
    decisions.length === 0
      ? []
      : await tx.lms_discussion_transitions.findMany({
          where: {
            tenant_id: tenantId,
            organization_id: organizationId,
            operation: 'appeal',
            scope_ref: { in: decisions.map((d) => d.id) },
          },
          select: { scope_ref: true },
          take: LMS_THREAD_MAX_FACTS,
        });
  const appealed = new Set(appeals.map((a) => a.scope_ref));
  const quarantineOf = new Map<string, LmsModerationDecisionRow>();
  const blockOf = new Map<string, LmsModerationDecisionRow>();
  for (const d of decisions) {
    (d.object_kind === 'participant' ? blockOf : quarantineOf).set(
      d.object_id,
      d,
    );
  }
  const pageAuthors = [...new Set(items.map((i) => i.author_id))];
  const versions = await loadLmsParticipantVersions(
    tx,
    tenantId,
    organizationId,
    canBlock ? pageAuthors : pageAuthors.filter((a) => a === viewerId),
  );
  const windowMs =
    input.policy?.appealWindowDays != null
      ? input.policy.appealWindowDays * DAY_MS
      : null;
  const now = input.now ?? Date.now();
  const mayAppeal = caps.has(CAP.APPEAL);
  return items.map((item) => {
    const own = item.author_id === viewerId;
    const decision =
      moderator || own
        ? (quarantineOf.get(item.id) ?? blockOf.get(item.author_id))
        : undefined;
    const moderation: LmsModerationSummaryView | null = decision
      ? {
          transition_id: decision.id,
          operation: decision.operation === 'block' ? 'block' : 'quarantine',
          state: appealed.has(decision.id) ? 'appealed' : 'in_effect',
          appealable:
            own &&
            mayAppeal &&
            windowMs !== null &&
            now <= decision.created_at.getTime() + windowMs,
          recorded_at: decision.created_at.toISOString(),
        }
      : null;
    const showVersion = canBlock || own;
    return {
      ...item,
      moderation,
      participant_version: showVersion
        ? (versions.get(item.author_id) ?? 1)
        : null,
    };
  });
}

/**
 * Current participant-interaction version per author: the highest result
 * version of its state-changing participant transitions in this school (1
 * when none), exactly what LmsDiscussionTransitionEngine.assertBase compares.
 */
export async function loadLmsParticipantVersions(
  tx: LmsTx,
  tenantId: string,
  organizationId: string,
  participantIds: readonly string[],
): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (participantIds.length === 0) return out;
  const rows = await tx.lms_discussion_transitions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      object_kind: 'participant',
      object_id: { in: [...participantIds] },
      state_changing: true,
    },
    select: { object_id: true, result_version: true },
    orderBy: { result_version: 'desc' },
    take: LMS_THREAD_MAX_FACTS,
  });
  for (const r of rows) {
    out.set(r.object_id, Math.max(out.get(r.object_id) ?? 1, r.result_version));
  }
  return out;
}

// ---------------------------------------------------------------------------
// Forum/topic list support (lms-discussion-topics-read.service.ts)
// ---------------------------------------------------------------------------

export const LMS_TOPIC_EXCERPT_MAX = 280;

/** `AND (alias.created_at, alias.id) < cursor` for a newest-first keyset page. */
export function lmsKeysetBefore(
  alias: 'f' | 'p',
  q: { after_created_at?: string; after_id?: string },
): Prisma.Sql {
  if (!q.after_created_at || !q.after_id) return Prisma.empty;
  const col = Prisma.raw(
    assertSafeIdentifier(alias, 'lms keyset alias', { allowed: ['f', 'p'] }),
  );
  return Prisma.sql`AND (${col}.created_at, ${col}.id) < (${new Date(q.after_created_at)}, ${q.after_id}::uuid)`;
}

/** Cursor past the last SCANNED row (filtering may shorten the page). */
export function lmsNextCursor(
  rows: ReadonlyArray<{ id: string; created_at: Date }>,
  limit: number,
): { after_created_at: string; after_id: string } | null {
  const last = rows[rows.length - 1];
  return rows.length === limit && last
    ? { after_created_at: last.created_at.toISOString(), after_id: last.id }
    : null;
}

/** One topic-kind or quarantine fact of a listed topic. */
export interface LmsTopicListFact {
  object_id: string;
  object_kind: string;
  operation: string;
  result_version: number;
  state_changing: boolean;
}

export interface LmsTopicListState {
  /** Quarantined topics are withheld from the list (OQ-67-R2). */
  quarantined: boolean;
  /** false only while the latest draft/publish transition is a draft. */
  published: boolean;
  locked: boolean;
  version: number;
}

/**
 * Publication, lock and version of one topic from its ascending transition
 * facts, using the same rules as publish, lock/reopen and the transition
 * engine's version (highest state-changing result version, 1 when none).
 */
export function lmsTopicListState(
  topicId: string,
  facts: readonly LmsTopicListFact[],
  forumLocked: boolean,
): LmsTopicListState {
  const own = facts.filter((f) => f.object_id === topicId);
  const topicFacts = own.filter((f) => f.object_kind === 'topic');
  const pub = topicFacts
    .filter((f) => f.operation === 'draft' || f.operation === 'publish')
    .pop();
  const lock = topicFacts
    .filter((f) => f.operation === 'lock' || f.operation === 'unlock')
    .pop();
  return {
    quarantined: own.some(
      (f) => f.object_kind === 'contribution' && f.operation === 'quarantine',
    ),
    published: pub?.operation !== 'draft',
    locked: forumLocked || lock?.operation === 'lock',
    version: topicFacts
      .filter((f) => f.state_changing)
      .reduce((v, f) => Math.max(v, f.result_version), 1),
  };
}

/** Topic-kind transitions and root quarantines of listed topics (bounded). */
export async function loadLmsTopicListFacts(
  tx: LmsTx,
  tenantId: string,
  organizationId: string,
  ids: readonly string[],
): Promise<LmsTopicListFact[]> {
  if (ids.length === 0) return [];
  return tx.lms_discussion_transitions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      OR: [
        { object_kind: 'topic', object_id: { in: [...ids] } },
        {
          object_kind: 'contribution',
          object_id: { in: [...ids] },
          operation: 'quarantine',
        },
      ],
    },
    select: {
      object_id: true,
      object_kind: true,
      operation: true,
      result_version: true,
      state_changing: true,
    },
    orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
    take: LMS_THREAD_MAX_FACTS,
  });
}
