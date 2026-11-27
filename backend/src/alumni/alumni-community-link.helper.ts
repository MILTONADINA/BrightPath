import { DomainException, ErrorCode } from '../common/errors';
import {
  COMMUNITY_LINK_DISCLAIMER,
  communityLinkMissing,
  communitySpaceAvailable,
  type CommunitySpace,
} from '../common/graph-alumni-jobs-community-policy-helper';
import type {
  AlumniCommunityLinkPublishDto,
  AlumniCommunityLinkReportDto,
  AlumniCommunityLinkWithdrawDto,
} from './dto/alumni-jobs-community.dto';
import {
  alumniIntentDigest,
  emitAlumniSignal,
  replayOrRefuse,
  requireCapability,
  requireFlag,
  type AlumniJcActor,
  type AlumniJcDeps,
} from './alumni-jobs-community.ports';

/**
 * FR-008 / FR-009 / US-47.5 / US-47.6 community. An external link publishes
 * only with an owner, privacy and moderation notices and an exit path; the
 * gate has no bypass. A report hides the link pending review and starts the
 * `community_report_age` clock. News, forum and gallery spaces exist only when
 * an accepted moderated service (and, for galleries, media grants) is bound.
 */

type LinkRow = {
  id: string;
  provider_label: string;
  title: string;
  url: string;
  owner_principal_id: string;
  privacy_notice_ref: string;
  moderation_notice_ref: string;
  exit_path: string;
  state: string;
};

export function projectCommunityLink(row: LinkRow) {
  return {
    id: row.id,
    provider_label: row.provider_label,
    title: row.title,
    url: row.url,
    owner_principal_id: row.owner_principal_id,
    privacy_notice_ref: row.privacy_notice_ref,
    moderation_notice_ref: row.moderation_notice_ref,
    exit_path: row.exit_path,
    state: row.state,
    disclaimer: COMMUNITY_LINK_DISCLAIMER,
  };
}

export async function publishCommunityLink(
  deps: AlumniJcDeps,
  actor: AlumniJcActor,
  body: AlumniCommunityLinkPublishDto,
) {
  await requireFlag(deps, actor.tenantId, 'alumni.community.enabled');
  const org = body.organization_id;
  await requireCapability(deps, actor, org, 'alumni.community.link');
  const missing = communityLinkMissing(body);
  if (missing.length > 0) {
    throw new DomainException(
      ErrorCode.ALUMNI_COMMUNITY_LINK_INCOMPLETE,
      'Add who runs this community, its notices and an exit before publishing',
      { missing },
    );
  }
  // The owner must be a principal of this tenant with a role in this school.
  const owner = await deps.prisma.user_roles.findFirst({
    where: {
      user_id: body.owner_principal_id!,
      tenant_id: actor.tenantId,
      OR: [{ organization_id: org }, { organization_id: null }],
    },
    select: { id: true },
  });
  if (!owner) {
    throw new DomainException(
      ErrorCode.ALUMNI_COMMUNITY_LINK_INCOMPLETE,
      'The owner is not a principal of this school',
      { missing: ['owner'] },
    );
  }
  const digest = alumniIntentDigest('alumni.community.link', actor, null, body);
  const prior = replayOrRefuse(
    await deps.prisma.alumni_community_links.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: org,
        intent_id: body.intent_id,
      },
    }),
    digest,
  );
  if (prior) return projectCommunityLink(prior);
  const link = await deps.prisma.$transaction(async (tx) => {
    const row = await tx.alumni_community_links.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: org,
        provider_label: body.provider_label,
        title: body.title,
        url: new URL(body.url).toString(),
        owner_principal_id: body.owner_principal_id!,
        privacy_notice_ref: body.privacy_notice_ref!.trim(),
        moderation_notice_ref: body.moderation_notice_ref!.trim(),
        exit_path: body.exit_path!.trim(),
        state: 'PUBLISHED',
        published_by_user_id: actor.userId,
        intent_id: body.intent_id,
        intent_digest: digest,
      },
    });
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'CREATE',
        resourceType: 'alumni.community.linked',
        resourceId: row.id,
      },
      { tx },
    );
    return row;
  });
  return projectCommunityLink(link);
}

export async function listCommunityLinks(
  deps: AlumniJcDeps,
  actor: AlumniJcActor,
  cursor: string | undefined,
  limit: number,
) {
  await requireFlag(deps, actor.tenantId, 'alumni.community.enabled');
  const viewer = await deps.ports.viewerAudience(actor.tenantId, actor.userId);
  if (!viewer) return { items: [], next_cursor: null };
  const take = Math.min(Math.max(limit, 1), 100);
  const rows = await deps.prisma.alumni_community_links.findMany({
    where: {
      tenant_id: actor.tenantId,
      organization_id: viewer.organization_id,
      state: 'PUBLISHED',
      ...(cursor ? { id: { gt: cursor } } : {}),
    },
    orderBy: { id: 'asc' },
    take: take + 1,
  });
  const page = rows.slice(0, take);
  return {
    items: page.map(projectCommunityLink),
    next_cursor: rows.length > take ? page[page.length - 1].id : null,
  };
}

export async function reportCommunityLink(
  deps: AlumniJcDeps,
  actor: AlumniJcActor,
  linkId: string,
  body: AlumniCommunityLinkReportDto,
  now: Date,
) {
  await requireFlag(deps, actor.tenantId, 'alumni.community.enabled');
  const viewer = await deps.ports.viewerAudience(actor.tenantId, actor.userId);
  const notFound = () =>
    new DomainException(
      ErrorCode.ALUMNI_COMMUNITY_LINK_NOT_FOUND,
      'Link not found',
    );
  if (!viewer) throw notFound();
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: viewer.organization_id,
  };
  const link = await deps.prisma.alumni_community_links.findFirst({
    where: { ...scope, id: linkId },
  });
  if (!link) throw notFound();
  const digest = alumniIntentDigest(
    'alumni.community.report',
    actor,
    linkId,
    body,
  );
  const prior = replayOrRefuse(
    await deps.prisma.alumni_community_link_reports.findFirst({
      where: { ...scope, intent_id: body.intent_id },
    }),
    digest,
  );
  if (prior)
    return { report_id: prior.id, link_id: linkId, exit_path: link.exit_path };
  const report = await deps.prisma.$transaction(async (tx) => {
    const created = await tx.alumni_community_link_reports.create({
      data: {
        ...scope,
        link_id: linkId,
        reporter_user_id: actor.userId,
        reason: body.reason,
        intent_id: body.intent_id,
        intent_digest: digest,
      },
    });
    // Edge case: a reported link is hidden pending review.
    await tx.alumni_community_links.updateMany({
      where: { ...scope, id: linkId, state: 'PUBLISHED' },
      data: { state: 'HIDDEN', updated_at: now },
    });
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'CREATE',
        resourceType: 'alumni.community.reported',
        resourceId: linkId,
      },
      { tx },
    );
    return created;
  });
  emitAlumniSignal('community_report_age', actor.tenantId, 0);
  return { report_id: report.id, link_id: linkId, exit_path: link.exit_path };
}

export async function withdrawCommunityLink(
  deps: AlumniJcDeps,
  actor: AlumniJcActor,
  linkId: string,
  body: AlumniCommunityLinkWithdrawDto,
  now: Date,
) {
  await requireFlag(deps, actor.tenantId, 'alumni.community.enabled');
  const link = await deps.prisma.alumni_community_links.findFirst({
    where: { id: linkId, tenant_id: actor.tenantId },
  });
  if (!link)
    throw new DomainException(
      ErrorCode.ALUMNI_COMMUNITY_LINK_NOT_FOUND,
      'Link not found',
    );
  await requireCapability(
    deps,
    actor,
    link.organization_id,
    'alumni.community.link',
  );
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: link.organization_id,
  };
  if (link.withdraw_intent_id === body.intent_id) {
    replayOrRefuse(
      { intent_digest: link.withdraw_intent_digest ?? '' },
      alumniIntentDigest('alumni.community.withdraw', actor, linkId, body),
    );
    return { link_id: linkId, state: link.state, exit_path: link.exit_path };
  }
  const oldest = await deps.prisma.alumni_community_link_reports.findFirst({
    where: { ...scope, link_id: linkId, resolved_at: null },
    orderBy: { created_at: 'asc' },
    select: { created_at: true },
  });
  await deps.prisma.$transaction(async (tx) => {
    await tx.alumni_community_links.updateMany({
      where: { ...scope, id: linkId },
      data: {
        state: 'WITHDRAWN',
        withdraw_intent_id: body.intent_id,
        withdraw_intent_digest: alumniIntentDigest(
          'alumni.community.withdraw',
          actor,
          linkId,
          body,
        ),
        withdrawn_reason: body.reason,
        updated_at: now,
      },
    });
    await tx.alumni_community_link_reports.updateMany({
      where: { ...scope, link_id: linkId, resolved_at: null },
      data: { resolved_at: now },
    });
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'UPDATE',
        resourceType: 'alumni.community.withdrawn',
        resourceId: linkId,
      },
      { tx },
    );
  });
  if (oldest) {
    emitAlumniSignal(
      'community_report_age',
      actor.tenantId,
      Math.max(
        0,
        Math.round((now.getTime() - oldest.created_at.getTime()) / 1000),
      ),
    );
  }
  return { link_id: linkId, state: 'WITHDRAWN', exit_path: link.exit_path };
}

/** FR-008: fail closed unless a moderated service (and media grants) is bound. */
export async function readCommunitySpace(
  deps: AlumniJcDeps,
  actor: AlumniJcActor,
  space: CommunitySpace,
) {
  const unavailable = () =>
    new DomainException(
      ErrorCode.ALUMNI_COMMUNITY_SPACE_UNAVAILABLE,
      'This community space is not available',
    );
  const flag = await deps.ports.flagEnabled(
    actor.tenantId,
    'alumni.community.enabled',
  );
  const viewer = await deps.ports.viewerAudience(actor.tenantId, actor.userId);
  if (!flag || !viewer) throw unavailable();
  const binding = await deps.ports.forumBinding(
    actor.tenantId,
    viewer.organization_id,
  );
  if (!communitySpaceAvailable(space, binding, flag) || !binding)
    throw unavailable();
  return { space, available: true, moderated_service_ref: binding.service_ref };
}
