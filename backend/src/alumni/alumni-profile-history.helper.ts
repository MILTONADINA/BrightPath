import {
  scopedWhere,
  type AlumniConsentCtx,
  type AlumniConsentDeps,
} from './alumni-consent-context.helper';

/**
 * BPB-ALUMNI-PROFILE-CONSENT D3 - versioned history (FR-014, US-50.5,
 * GET /alumni/:id/history). Identity, awards, contacts, visibility, purpose
 * grants, directory transitions, free text and external links are separate
 * version streams; revising one never rewrites another. Entries carry
 * versions, actor and authority only: no contact value, link, text or
 * receipt content leaves this read.
 */

const STREAM_LIMIT = 100;

export async function readProfileHistory(
  deps: Pick<AlumniConsentDeps, 'prisma'>,
  ctx: AlumniConsentCtx,
) {
  const where = scopedWhere(ctx);
  const byVersion = { version: 'desc' as const };
  const [awards, contacts, visibility, grants, directory, text, links] =
    await Promise.all([
      deps.prisma.alumni_award_links.findMany({
        where,
        select: {
          id: true,
          award_ref: true,
          award_version: true,
          actor_id: true,
        },
        orderBy: { award_ref: 'asc' },
        take: STREAM_LIMIT,
      }),
      deps.prisma.alumni_contact_points.findMany({
        where,
        select: {
          kind: true,
          version: true,
          purpose: true,
          actor_id: true,
          effective_at: true,
          superseded_at: true,
        },
        orderBy: byVersion,
        take: STREAM_LIMIT,
      }),
      deps.prisma.alumni_field_visibility_grants.findMany({
        where,
        select: {
          field: true,
          purpose: true,
          audience: true,
          version: true,
          revoked_at: true,
          window_end: true,
          actor_id: true,
        },
        orderBy: byVersion,
        take: STREAM_LIMIT,
      }),
      deps.prisma.alumni_purpose_grants.findMany({
        where,
        select: {
          purpose: true,
          audience: true,
          version: true,
          revoked_at: true,
          window_end: true,
          actor_id: true,
        },
        orderBy: byVersion,
        take: STREAM_LIMIT,
      }),
      deps.prisma.alumni_directory_states.findMany({
        where,
        select: {
          version: true,
          state: true,
          grant_version: true,
          actor_kind: true,
          actor_id: true,
          authority: true,
          effective_at: true,
        },
        orderBy: byVersion,
        take: STREAM_LIMIT,
      }),
      deps.prisma.alumni_free_text.findMany({
        where: { ...where, position: 0 },
        select: {
          field: true,
          version: true,
          provenance: true,
          corrects_version: true,
          actor_id: true,
          effective_at: true,
        },
        orderBy: byVersion,
        take: STREAM_LIMIT,
      }),
      deps.prisma.alumni_external_profiles.findMany({
        where,
        select: {
          destination_class: true,
          version: true,
          actor_id: true,
          validated_at: true,
          superseded_at: true,
        },
        orderBy: byVersion,
        take: STREAM_LIMIT,
      }),
    ]);
  return {
    identity: { alumni_id: ctx.alumniId, version: ctx.identityVersion },
    awards,
    contacts,
    visibility,
    purpose_grants: grants,
    directory,
    free_text: text,
    external_profiles: links,
  };
}
