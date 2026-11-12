import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import { CreateForumPostDto } from './dto/create-forum-post.dto';

/** The operation that replaces the legacy post write (feature 68). */
export const LEGACY_FORUM_POST_REPLACEMENTS = [
  'POST /lms/forums/:forumId/topics',
  'POST /lms/topics/:topicId/replies',
] as const;

/**
 * LmsForumsService - the legacy `POST /lms/forums/:forumId/posts` write path.
 *
 * Feature 68 (BPB-LMS-FORUM-MODEL, API Requirements) admits versioned topics
 * and replies as the only contribution writes; the legacy `forum_posts` table
 * becomes a read-only projection and this route "may not remain a second write
 * path once the replacing rows are admitted". It is therefore refused deny-by-
 * default BEFORE any read (no tenant lookup, no forum lookup), so a real and a
 * foreign forum id answer identically and nothing is written.
 */
@Injectable()
export class LmsForumsService {
  /** POST /lms/forums/:forumId/posts - always refused (OPERATION.NOT_PERMITTED). */
  createPost(
    _userId: string,
    _forumId: string,
    _dto: CreateForumPostDto,
    _authorizedRoleRows: readonly ActorRoleRow[] = [],
  ): never {
    throw new DomainException(
      ErrorCode.OPERATION_NOT_PERMITTED,
      'Legacy forum posts are disabled; create a topic or a reply instead',
      { replaced_by: [...LEGACY_FORUM_POST_REPLACEMENTS] },
    );
  }
}
