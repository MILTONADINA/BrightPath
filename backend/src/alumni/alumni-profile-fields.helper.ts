import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  boundFreeText,
  validateExternalLink,
  type AlumniFreeTextField,
} from '../common/graph-alumni-profile-consent-policy-helper';
import {
  assertSameIntent,
  auditConsentEvent,
  scopedWhere,
  type AlumniConsentCtx,
  type AlumniConsentDeps,
} from './alumni-consent-context.helper';
import { lockGrantKey } from './alumni-grant-versioning.helper';

/**
 * BPB-ALUMNI-PROFILE-CONSENT D3 - free text (FR-013) and external profile
 * links (FR-009). Values are stored here but disclosed only through the
 * disclosure filter under their own field grants. Free text is bounded,
 * refused when it carries markup, active schemes or bidi/control characters,
 * and escaped on every output. Achievements start UNVERIFIED; a staff
 * correction is its own version with STAFF_CORRECTION provenance.
 */

export interface PutFreeTextInput {
  body: string | string[];
  intent_id: string;
  expected_version: number;
}

async function nextVersion(
  tx: Prisma.TransactionClient,
  ctx: AlumniConsentCtx,
  field: AlumniFreeTextField,
  expected: number,
) {
  const latest = await tx.alumni_free_text.findFirst({
    where: { ...scopedWhere(ctx), field },
    orderBy: { version: 'desc' },
    select: { version: true },
  });
  if ((latest?.version ?? 0) !== expected) {
    throw new DomainException(
      ErrorCode.ALUMNI_GRANT_VERSION_CONFLICT,
      'The text changed since it was read',
      { current_version: latest?.version ?? 0 },
    );
  }
  return (latest?.version ?? 0) + 1;
}

export async function putFreeText(
  deps: AlumniConsentDeps,
  ctx: AlumniConsentCtx,
  field: AlumniFreeTextField,
  input: PutFreeTextInput,
) {
  const bounded = boundFreeText(field, input.body);
  if (!bounded.ok) {
    throw new DomainException(
      ErrorCode.ALUMNI_FREE_TEXT_INVALID,
      'Text is too long or contains markup or control characters',
      { reason: bounded.reason },
    );
  }
  const provenance =
    ctx.actorKind === 'SUBJECT' ? 'SUBJECT_SUBMITTED' : 'STAFF_CORRECTION';
  const now = deps.now();
  return deps.prisma.$transaction(async (tx) => {
    await lockGrantKey(tx, ctx, 'alumni_free_text', { field });
    const replay = await tx.alumni_free_text.findFirst({
      where: {
        tenant_id: ctx.tenantId,
        organization_id: ctx.organizationId,
        intent_id: input.intent_id,
      },
    });
    if (
      assertSameIntent(replay as unknown as Record<string, unknown> | null, {
        alumni_id: ctx.alumniId,
        field,
      })
    ) {
      return { field, version: replay!.version };
    }
    const version = await nextVersion(tx, ctx, field, input.expected_version);
    await tx.alumni_free_text.updateMany({
      where: { ...scopedWhere(ctx), field, superseded_at: null },
      data: { superseded_at: now },
    });
    await tx.alumni_free_text.createMany({
      data: bounded.entries.map((body, position) => ({
        ...scopedWhere(ctx),
        field,
        position,
        body,
        // Nothing is verified by being typed in; verification is separate.
        verification_label: 'UNVERIFIED',
        provenance,
        corrects_version:
          provenance === 'STAFF_CORRECTION' ? version - 1 : null,
        version,
        actor_id: ctx.actorUserId,
        intent_id: input.intent_id,
        effective_at: now,
      })),
    });
    await auditConsentEvent(
      deps,
      ctx,
      provenance === 'STAFF_CORRECTION'
        ? 'alumni.free_text.corrected'
        : 'alumni.free_text.updated',
      `${ctx.alumniId}:${field}`,
      { version },
      tx,
    );
    return { field, version };
  });
}

export interface PutExternalLinkInput {
  destination_class: string;
  url: string;
  intent_id: string;
  expected_version: number;
}

export async function putExternalLink(
  deps: AlumniConsentDeps,
  ctx: AlumniConsentCtx,
  input: PutExternalLinkInput,
) {
  if (ctx.actorKind !== 'SUBJECT') {
    throw new DomainException(
      ErrorCode.ALUMNI_CONSENT_REQUIRED,
      'Only the alumnus can set their external profile link',
    );
  }
  const verdict = validateExternalLink(input.destination_class, input.url);
  if (!verdict.ok) {
    // No partial storage of a refused URL; the reason code only is returned.
    throw new DomainException(
      ErrorCode.ALUMNI_LINK_NOT_ALLOWED,
      'That external link is not an approved destination',
      { reason: verdict.reason },
    );
  }
  const now = deps.now();
  const key = { destination_class: input.destination_class };
  return deps.prisma.$transaction(async (tx) => {
    await lockGrantKey(tx, ctx, 'alumni_external_profiles', key);
    const replay = await tx.alumni_external_profiles.findFirst({
      where: {
        tenant_id: ctx.tenantId,
        organization_id: ctx.organizationId,
        intent_id: input.intent_id,
      },
    });
    if (
      assertSameIntent(replay as unknown as Record<string, unknown> | null, {
        alumni_id: ctx.alumniId,
        ...key,
        url: verdict.url,
      })
    ) {
      return { ...key, version: replay!.version };
    }
    const latest = await tx.alumni_external_profiles.findFirst({
      where: { ...scopedWhere(ctx), ...key },
      orderBy: { version: 'desc' },
      select: { id: true, version: true },
    });
    if ((latest?.version ?? 0) !== input.expected_version) {
      throw new DomainException(
        ErrorCode.ALUMNI_GRANT_VERSION_CONFLICT,
        'The link changed since it was read',
        { current_version: latest?.version ?? 0 },
      );
    }
    await tx.alumni_external_profiles.updateMany({
      where: { ...scopedWhere(ctx), ...key, superseded_at: null },
      data: { superseded_at: now },
    });
    const created = await tx.alumni_external_profiles.create({
      data: {
        ...scopedWhere(ctx),
        ...key,
        url: verdict.url,
        validated_at: now,
        version: (latest?.version ?? 0) + 1,
        actor_id: ctx.actorUserId,
        intent_id: input.intent_id,
      },
    });
    await auditConsentEvent(
      deps,
      ctx,
      'alumni.external_profile.updated',
      created.id,
      { version: created.version },
      tx,
    );
    return { ...key, version: created.version };
  });
}
