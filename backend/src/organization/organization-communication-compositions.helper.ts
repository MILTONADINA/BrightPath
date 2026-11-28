import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { toIdCursorPage } from '../common/id-cursor-page.helper';
import { sanitizeStoredRichContent } from '../common/rich-content-allowlist.helper';
import {
  AUTHORITY_SCHEMA,
  type AuthorityActor,
  INSTITUTION_AUTHORITY_OPERATIONS as OPS,
  assertLeafAuthority,
  auditAuthority,
  authorityError,
} from '../common/capabilities/institution-model-authority.capabilities';
import {
  compositionDigest,
  deriveAudience,
} from './organization-communication-audience.helper';
import {
  InstitutionModelCompositionCreateDto,
  InstitutionModelLeafPageQueryDto,
} from './dto/organization-authority.dto';

export const COMPOSITION_SELECT = {
  id: true,
  organization_id: true,
  purpose_id: true,
  channel: true,
  content_version: true,
  content_digest: true,
  subject: true,
  body: true,
  audience_count: true,
  author_id: true,
  created_at: true,
} as const;
export const AUDIENCE_SELECT = {
  id: true,
  subject_id: true,
  recipient_id: true,
  status: true,
  denial_reason: true,
  dispatched_at: true,
} as const;

/** FR-011 compose: exact-leaf authority, intent replay, server-derived audience snapshot. */
export async function composeComposition(
  prisma: PrismaService,
  actor: AuthorityActor,
  dto: InstitutionModelCompositionCreateDto,
) {
  const scope = {
    tenantId: actor.tenantId,
    organizationId: dto.organization_id,
  };
  const content = {
    organization_id: dto.organization_id,
    purpose_id: dto.purpose_id,
    channel: dto.channel,
    content_version: dto.content_version,
    subject: dto.subject ?? null,
    // feature-09 FR-025: stored and digested in its sanitized form.
    body: sanitizeStoredRichContent(dto.body),
  };
  const digest = compositionDigest(content);
  return requireAppliedSchema(...AUTHORITY_SCHEMA, async () => {
    await assertLeafAuthority(
      prisma,
      actor,
      dto.organization_id,
      OPS.COMMUNICATION_COMPOSE,
    );
    const where = {
      tenant_id: actor.tenantId,
      organization_id: dto.organization_id,
    };
    const prior = await prisma.communication_compositions.findFirst({
      where: { ...where, intent_id: dto.intent_id },
      select: COMPOSITION_SELECT,
    });
    if (prior) {
      if (prior.content_digest !== digest)
        throw authorityError(
          'INTENT_CONFLICT',
          'Intent already used for different content',
        );
      return prior;
    }
    return prisma.$transaction(async (tx) => {
      const audience = await deriveAudience(
        tx,
        scope,
        dto.purpose_id,
        dto.channel,
      );
      const row = await tx.communication_compositions.create({
        data: {
          ...where,
          ...content,
          content_digest: digest,
          audience_count: audience.length,
          author_id: actor.userId,
          intent_id: dto.intent_id,
        },
        select: COMPOSITION_SELECT,
      });
      if (audience.length > 0) {
        await tx.communication_audience_snapshots.createMany({
          data: audience.map((member) => ({
            ...where,
            composition_id: row.id,
            ...member,
            status: 'eligible',
          })),
        });
      }
      await auditAuthority(
        tx,
        actor,
        dto.organization_id,
        'communication.composed',
        'communication_composition',
        row.id,
        {
          purpose_id: dto.purpose_id,
          channel: dto.channel,
          content_version: dto.content_version,
          audience_count: audience.length,
        },
      );
      return row;
    });
  });
}

/** FR-011 audience page of one composition, under the composing leaf grant. */
export async function listCompositionAudience(
  prisma: PrismaService,
  actor: AuthorityActor,
  id: string,
  query: InstitutionModelLeafPageQueryDto,
) {
  const limit = query.limit ?? 25;
  return requireAppliedSchema(...AUTHORITY_SCHEMA, async () => {
    await assertLeafAuthority(
      prisma,
      actor,
      query.organization_id,
      OPS.COMMUNICATION_COMPOSE,
    );
    await loadComposition(prisma, actor, query.organization_id, id);
    const where = {
      tenant_id: actor.tenantId,
      organization_id: query.organization_id,
      composition_id: id,
    };
    const [rows, total] = await Promise.all([
      prisma.communication_audience_snapshots.findMany({
        where: {
          ...where,
          ...(query.after ? { id: { gt: query.after } } : {}),
        },
        select: AUDIENCE_SELECT,
        orderBy: { id: 'asc' },
        take: limit + 1,
      }),
      prisma.communication_audience_snapshots.count({ where }),
    ]);
    return toIdCursorPage(rows, limit, total);
  });
}

/** Per-intent dispatch outcome counts, all predicated on tenant + leaf + composition. */
export async function compositionDispatchSummary(
  prisma: PrismaService,
  actor: AuthorityActor,
  leaf: string,
  id: string,
  intentId: string,
) {
  const where = {
    tenant_id: actor.tenantId,
    organization_id: leaf,
    composition_id: id,
  };
  const [sent, denied, remaining] = await Promise.all([
    prisma.communication_audience_snapshots.count({
      where: { ...where, dispatch_intent_id: intentId, status: 'sent_sandbox' },
    }),
    prisma.communication_audience_snapshots.count({
      where: { ...where, dispatch_intent_id: intentId, status: 'denied' },
    }),
    prisma.communication_audience_snapshots.count({
      where: { ...where, status: 'eligible' },
    }),
  ]);
  return {
    composition_id: id,
    attempted: sent + denied,
    sent_sandbox: sent,
    denied,
    remaining,
  };
}

/** One composition in the caller's tenant and exact leaf, or 404. */
export async function loadComposition(
  prisma: PrismaService,
  actor: AuthorityActor,
  leaf: string,
  id: string,
) {
  const row = await prisma.communication_compositions.findFirst({
    where: { id, tenant_id: actor.tenantId, organization_id: leaf },
    select: COMPOSITION_SELECT,
  });
  if (!row) throw new NotFoundException('Composition not found');
  return row;
}
