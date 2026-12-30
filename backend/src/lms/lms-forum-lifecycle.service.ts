import { Inject, Injectable } from '@nestjs/common';
import {
  LMS_FORUM_GRANTS,
  type LmsForumCapabilityGrants,
} from '../common/capabilities/lms-forum.capabilities';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  LmsForumCreateDto,
  LmsForumListQueryDto,
  LmsForumTransitionDto,
} from './dto/lms-forum-lifecycle.dto';
import { createDraftForum } from './lms-forum-create.helper';
import { listLmsForums } from './lms-forum-list.helper';
import type { ForumTransition } from './lms-forum-lifecycle.helper';
import type { LmsForumActor } from './lms-forum-lifecycle.rows';
import { applyForumTransition } from './lms-forum-transition.helper';

export const LMS_FORUM_LIFECYCLE_MIGRATION =
  '20261110124357_68_lms_forum_lifecycle.sql';
const FEATURE = 'LMS forum lifecycle';

/** Forum lifecycle (FR-001 / US-68.1): draft creation, transitions, listing. */
@Injectable()
export class LmsForumLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(LMS_FORUM_GRANTS)
    private readonly grants: LmsForumCapabilityGrants,
  ) {}

  createDraft(actor: LmsForumActor, dto: LmsForumCreateDto) {
    return requireAppliedSchema(FEATURE, LMS_FORUM_LIFECYCLE_MIGRATION, () =>
      createDraftForum(this.prisma, actor, dto),
    );
  }

  transition(
    actor: LmsForumActor,
    transition: ForumTransition,
    forumId: string,
    dto: LmsForumTransitionDto,
  ) {
    return requireAppliedSchema(FEATURE, LMS_FORUM_LIFECYCLE_MIGRATION, () =>
      applyForumTransition(
        this.prisma,
        this.grants,
        actor,
        transition,
        forumId,
        dto,
      ),
    );
  }

  list(actor: LmsForumActor, query: LmsForumListQueryDto) {
    return requireAppliedSchema(FEATURE, LMS_FORUM_LIFECYCLE_MIGRATION, () =>
      listLmsForums(this.prisma, this.grants, actor, query),
    );
  }
}
