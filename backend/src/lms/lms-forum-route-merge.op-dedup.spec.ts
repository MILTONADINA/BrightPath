import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ROLES_KEY } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { LMS_DISCUSSION_CAPABILITY as CAP } from '../common/capabilities/lms-discussion.capabilities';
import { LmsDiscussionCurationController } from './lms-discussion-curation.controller';
import {
  LMS_DISCUSSION_CAPABILITY_KEY,
  LmsDiscussionCapabilityGuard,
} from './lms-discussion-capability.guard';
import { LMS_FORUM_AUTHOR_ROLES } from './lms-access-roles';
import { LmsForumLifecycleController } from './lms-forum-lifecycle.controller';
import { LmsForumTopicController } from './lms-forum-topic.controller';

// OP-DEDUP-FORUMS: each surviving handler carries the refusal the removed
// duplicate enforced (see lms-forum-route-merge.helper.ts).
describe('OP-DEDUP-FORUMS surviving handlers keep the removed duplicates refusals', () => {
  it.each([
    ['GET /lms/forums', LmsForumLifecycleController.prototype.list, CAP.READ],
    [
      'POST /lms/forums/:forumId/topics',
      LmsForumTopicController.prototype.createTopic,
      CAP.TOPIC_DRAFT,
    ],
    [
      'POST /lms/topics/:topicId/replies',
      LmsForumTopicController.prototype.createReply,
      CAP.REPLY,
    ],
  ])(
    '%s requires the feature 67 discussion capability the removed handler required',
    (_route, handler, cap) => {
      expect(Reflect.getMetadata(GUARDS_METADATA, handler)).toContain(
        LmsDiscussionCapabilityGuard,
      );
      expect(Reflect.getMetadata(LMS_DISCUSSION_CAPABILITY_KEY, handler)).toBe(
        cap,
      );
    },
  );

  it('POST /lms/topics/:id/lock keeps the feature 68 staff-role gate and transition limit', () => {
    const lock = LmsDiscussionCurationController.prototype.lock;
    expect(Reflect.getMetadata(GUARDS_METADATA, lock)).toContain(RolesGuard);
    expect(Reflect.getMetadata(ROLES_KEY, lock)).toEqual([
      ...LMS_FORUM_AUTHOR_ROLES,
    ]);
    expect(Reflect.getMetadata('THROTTLER:LIMITlong', lock)).toBe(20);
  });
});
