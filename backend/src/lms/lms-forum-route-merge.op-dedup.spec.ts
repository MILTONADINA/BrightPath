import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ROLES_KEY } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { LMS_DISCUSSION_CAPABILITY as CAP } from '../common/capabilities/lms-discussion.capabilities';
import { LmsDiscussionCurationController } from './lms-discussion-curation.controller';
import { LMS_DISCUSSION_CAPABILITY_KEY, LmsDiscussionCapabilityGuard } from './lms-discussion-capability.guard';
import { LMS_FORUM_AUTHOR_ROLES } from './lms-access-roles';
import { LmsForumLifecycleController } from './lms-forum-lifecycle.controller';
import { LmsForumTopicController } from './lms-forum-topic.controller';

// OP-DEDUP-FORUMS: each surviving handler carries the refusal the removed
// duplicate enforced (see lms-forum-route-merge.helper.ts).
describe('OP-DEDUP-FORUMS surviving handlers keep the removed duplicates refusals', () => {
  it.each([
    ['GET /lms/forums', LmsForumLifecycleController.prototype.list, CAP.READ],
    ['POST /lms/forums/:forumId/topics', LmsForumTopicController.prototype.createTopic, CAP.TOPIC_DRAFT],
    ['POST /lms/topics/:topicId/replies', LmsForumTopicController.prototype.createReply, CAP.REPLY],
  ])('%s requires the feature 67 discussion capability the removed handler required', (_route, handler, cap) => {
    expect(Reflect.getMetadata(GUARDS_METADATA, handler)).toContain(LmsDiscussionCapabilityGuard);
    expect(Reflect.getMetadata(LMS_DISCUSSION_CAPABILITY_KEY, handler)).toBe(cap);
  });

  it('POST /lms/topics/:id/lock keeps the feature 68 staff-role gate and transition limit', () => {
    const lock = LmsDiscussionCurationController.prototype.lock;
    expect(Reflect.getMetadata(GUARDS_METADATA, lock)).toContain(RolesGuard);
    expect(Reflect.getMetadata(ROLES_KEY, lock)).toEqual([...LMS_FORUM_AUTHOR_ROLES]);
    expect(Reflect.getMetadata('THROTTLER:LIMITlong', lock)).toBe(20);
  });

  it.each([
    ['lock', 'lock'],
    ['reopen', 'unlock'],
  ] as const)('OP-DEDUP-FU-FORUM-LOCK: POST /lms/topics/:id/%s transitions the feature 68 topic record', async (method, transition) => {
    const topics = { topicTransition: jest.fn().mockResolvedValue({ id: 't' }) };
    const legacyLocks = { lock: jest.fn(), reopen: jest.fn() };
    const ctl = new (LmsDiscussionCurationController as any)({}, {}, topics);
    Object.assign(ctl, { locks: legacyLocks });
    const req = { user: { sub: 'u1', tenant_id: 'tn' } } as any;
    const dto = { base_version: 1, reason: 'r', intent_id: 'intent-123' } as any;
    await ctl[method]('11111111-1111-4111-8111-111111111111', dto, req);
    expect(topics.topicTransition).toHaveBeenCalledWith(
      expect.objectContaining({ actorId: 'u1', tenantId: 'tn' }),
      transition,
      '11111111-1111-4111-8111-111111111111',
      dto,
    );
    expect(legacyLocks.lock).not.toHaveBeenCalled();
    expect(legacyLocks.reopen).not.toHaveBeenCalled();
  });
});
