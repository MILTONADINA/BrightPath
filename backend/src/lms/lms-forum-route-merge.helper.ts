import { applyDecorators, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { LMS_FORUM_AUTHOR_ROLES } from './lms-access-roles';
import { FORUM_TRANSITION_THROTTLE } from './lms-forum-actor.helper';
import {
  LmsDiscussionCapabilityGuard,
  RequiresLmsDiscussionCapability,
} from './lms-discussion-capability.guard';
import type { LmsDiscussionCapabilityId } from '../common/capabilities/lms-discussion.capabilities';

/**
 * OP-DEDUP-FORUMS. GET/POST /lms/forums, POST /lms/forums/:forumId/topics,
 * POST /lms/topics/:id/replies and POST /lms/topics/:id/lock were each bound
 * twice (feature 67 discussion controllers, legacy forum controller and the
 * feature 68 forum-model controllers); Express served only the first.
 *
 * Feature 68 owns the forum, topic and reply records, so its list/create
 * handlers survive and also require the feature 67 discussion capability the
 * removed handler required. Feature 68 delegates transitions (pin, lock, ...)
 * to feature 67, so the feature 67 lock survives and also carries the
 * feature 68 staff-role gate and transition rate limit.
 */
export const RequiresRemovedDiscussionCapability = (
  capability: LmsDiscussionCapabilityId,
) =>
  applyDecorators(
    UseGuards(LmsDiscussionCapabilityGuard),
    RequiresLmsDiscussionCapability(capability),
  );

export const RequiresRemovedForumAuthorRole = () =>
  applyDecorators(
    UseGuards(RolesGuard),
    Roles(...LMS_FORUM_AUTHOR_ROLES),
    Throttle(FORUM_TRANSITION_THROTTLE),
  );
