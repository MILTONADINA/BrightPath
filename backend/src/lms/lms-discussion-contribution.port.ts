import type { Prisma } from '@prisma/client';

/**
 * The one seam between feature 67 (discussion operations) and the forum,
 * topic and reply records. Feature 68 (BPB-LMS-FORUM-MODEL) owns the topic and
 * reply version tables; feature 67 adds no second definition, so every
 * transition here depends on this port and holds plain uuid references. The
 * adapter shipped with feature 67 targets the legacy `discussion_forums` and
 * `forum_posts` tables that exist on dev; feature 68's adapter replaces it.
 */
export const LMS_DISCUSSION_CONTRIBUTIONS = Symbol(
  'LMS_DISCUSSION_CONTRIBUTIONS',
);

export type LmsTx = Prisma.TransactionClient;

/** A contribution (topic root or reply) resolved inside its leaf school. */
export interface LmsContributionRef {
  id: string;
  forumId: string;
  /** Root contribution of the thread this contribution belongs to. */
  topicId: string;
  parentId: string | null;
  authorId: string;
  organizationId: string;
  classId: string;
  /** Legacy forum-level lock flag (read-only; lock is now a transition). */
  forumLocked: boolean;
  createdAt: Date;
}

/** A forum resolved inside its leaf school (class-bound forums only). */
export interface LmsForumRef {
  id: string;
  organizationId: string;
  classId: string;
  forumLocked: boolean;
}

export interface LmsNewContribution {
  tenantId: string;
  forumId: string;
  parentId: string | null;
  authorId: string;
  body: string;
}

export interface LmsDiscussionContributionPort {
  /** Forum in the tenant whose class school is one of `organizationIds`. */
  findForum(
    tx: LmsTx,
    tenantId: string,
    organizationIds: readonly string[],
    forumId: string,
  ): Promise<LmsForumRef | null>;

  /** Contribution in the tenant whose class school is one of `organizationIds`. */
  findContribution(
    tx: LmsTx,
    tenantId: string,
    organizationIds: readonly string[],
    contributionId: string,
  ): Promise<LmsContributionRef | null>;

  /** Row lock on the thread root; reply and lock both take it (race order). */
  lockThread(tx: LmsTx, tenantId: string, topicId: string): Promise<void>;

  /** Whether the actor is in the current server-derived class audience. */
  isCurrentAudience(
    tx: LmsTx,
    tenantId: string,
    organizationId: string,
    classId: string,
    actorId: string,
  ): Promise<boolean>;

  /** The current server-derived class audience (profile ids, bounded). */
  currentAudience(
    tx: LmsTx,
    tenantId: string,
    organizationId: string,
    classId: string,
  ): Promise<string[]>;

  /** Insert one contribution; returns its id. */
  insertContribution(tx: LmsTx, row: LmsNewContribution): Promise<string>;

  /** Contributions of one thread, keyset-paged by (created_at, id). */
  listThread(
    tx: LmsTx,
    tenantId: string,
    organizationId: string,
    topicId: string,
    after: { createdAt: Date; id: string } | null,
    limit: number,
  ): Promise<Array<LmsContributionRef & { body: string }>>;

  /** Every descendant of the given contributions (bounded). */
  descendantsOf(
    tx: LmsTx,
    tenantId: string,
    organizationId: string,
    ids: readonly string[],
  ): Promise<string[]>;

  /** Replace one contribution's body (retention redaction only). */
  redactContribution(
    tx: LmsTx,
    tenantId: string,
    organizationId: string,
    contributionId: string,
  ): Promise<boolean>;
}
