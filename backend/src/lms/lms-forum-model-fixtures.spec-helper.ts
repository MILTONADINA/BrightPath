/* Shared jest fixtures for the feature-68 row specs (test-only module). */
import {
  LMS_FORUM_CAPABILITY_GRANTS,
  type LmsForumCapabilityGrants,
} from '../common/capabilities/lms-forum.capabilities';
import type { LmsForumActor } from './lms-forum-lifecycle.rows';

export const T = '11111111-1111-4111-8111-111111111111';
export const S = '22222222-2222-4222-8222-222222222222';
export const OTHER_S = '33333333-3333-4333-8333-333333333333';
export const FORUM = '55555555-5555-4555-8555-555555555555';
export const TOPIC = '88888888-8888-4888-8888-888888888888';
export const REPLY = '99999999-9999-4999-8999-999999999999';
export const ME = '66666666-6666-4666-8666-666666666666';

export const teacher: LmsForumActor = {
  actorId: ME,
  tenantId: T,
  roleScope: { tenantWide: false, organizationIds: [S] },
  roleRows: [{ role: 'teacher', organization_id: S }],
};

export const NO_GRANTS: LmsForumCapabilityGrants = LMS_FORUM_CAPABILITY_GRANTS;

export function grantsFor(...caps: string[]): LmsForumCapabilityGrants {
  const out: Record<string, readonly string[]> = {
    ...LMS_FORUM_CAPABILITY_GRANTS,
  };
  for (const cap of caps) out[cap] = ['teacher'];
  return out as LmsForumCapabilityGrants;
}

export function forumRow(over: Record<string, unknown> = {}) {
  return {
    id: FORUM,
    tenant_id: T,
    organization_id: S,
    course_offering_id: null,
    class_id: 'class-7a',
    title: 'Class 7A',
    description: null,
    lifecycle_state: 'active',
    lifecycle_version: 3,
    created_by: 'someone-else',
    created_at: new Date('2026-11-10T00:00:00Z'),
    ...over,
  };
}

export function topicRow(over: Record<string, unknown> = {}) {
  return {
    id: TOPIC,
    tenant_id: T,
    organization_id: S,
    forum_id: FORUM,
    created_by: ME,
    current_version: 1,
    pin_state: 'unpinned',
    lock_state: 'open',
    moderation_state: 'visible',
    state_version: 1,
    create_intent_id: 'intent-topic',
    create_effect_digest: 'x',
    created_at: new Date('2026-11-10T01:00:00Z'),
    updated_at: new Date('2026-11-10T01:00:00Z'),
    ...over,
  };
}

export function replyRow(over: Record<string, unknown> = {}) {
  return {
    id: REPLY,
    tenant_id: T,
    organization_id: S,
    topic_id: TOPIC,
    topic_version: 1,
    parent_reply_id: null,
    created_by: ME,
    current_version: 1,
    moderation_state: 'visible',
    safeguarding_state: 'none',
    appeal_state: 'none',
    endorsement_state: 'none',
    endorsed_version: null,
    state_version: 1,
    create_intent_id: 'intent-reply',
    create_effect_digest: 'x',
    created_at: new Date('2026-11-10T02:00:00Z'),
    updated_at: new Date('2026-11-10T02:00:00Z'),
    ...over,
  };
}

const model = () => ({
  findFirst: jest.fn(),
  findMany: jest.fn().mockResolvedValue([]),
  create: jest.fn(),
  updateMany: jest.fn(),
});

export function prismaMock() {
  const tables = {
    lms_topics: model(),
    lms_topic_versions: model(),
    lms_replies: model(),
    lms_reply_versions: model(),
    lms_contribution_transitions: model(),
    lms_topic_counters: model(),
  };
  const prisma = {
    ...tables,
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
    fn(prisma),
  );
  return prisma;
}

export const doc = (...paragraphs: unknown[]) => ({
  type: 'doc',
  content: paragraphs.map((p) =>
    typeof p === 'string'
      ? { type: 'paragraph', content: [{ type: 'text', text: p }] }
      : p,
  ),
});
