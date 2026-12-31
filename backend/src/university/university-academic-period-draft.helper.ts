import {
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import type { SchoolCapabilityRequest } from '../auth/role-grants/school-capability.guard';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { CreateAcademicPeriodVersionDto } from './dto/tertiary-academic-period.dto';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';

/** The scope is the schools of the caller's stored grant, never a role label. */
export function periodContext(
  req: SchoolCapabilityRequest,
): UniversityAuthorizationContext {
  const tenantId = req.tenantId;
  const userId = req.user?.sub;
  if (!tenantId || !userId || !req.organizationScope) {
    throw new ForbiddenException('Academic period context is missing');
  }
  return {
    tenantId,
    userId,
    roleRows: [],
    organizationScope: req.organizationScope,
  };
}

export interface DraftRow {
  intent_id: string;
  organization_id: string;
  period_key: string;
  payload: Prisma.JsonValue;
  author_id: string;
  created_at: Date;
}

/** Stable form of a request: sorted keys, absent values left out. */
function canonical(value: object): string {
  return JSON.stringify(
    Object.entries(value)
      .filter(([, v]) => v !== undefined && v !== null)
      .sort(([a], [b]) => a.localeCompare(b)),
  );
}

function requireSchool(
  context: UniversityAuthorizationContext,
  organizationId: string,
): void {
  if (!scopeCoversOrganization(context.organizationScope, organizationId)) {
    throw new ForbiddenException({
      code: 'ACADEMIC_PERIOD_SCHOOL_SCOPE_REFUSED',
      message: 'Your grant does not cover this school',
    });
  }
}

async function findDraft(
  prisma: PrismaService,
  tenantId: string,
  intentId: string,
): Promise<DraftRow | undefined> {
  const rows = await prisma.$queryRaw<DraftRow[]>(Prisma.sql`
    SELECT intent_id, organization_id, period_key, payload, author_id, created_at
    FROM public.tertiary_academic_period_drafts
    WHERE tenant_id = ${tenantId}::uuid AND intent_id = ${intentId}`);
  return rows[0];
}

/** Stores one draft; the same request again answers the same draft. */
export async function draftAcademicPeriod(
  prisma: PrismaService,
  context: UniversityAuthorizationContext,
  dto: CreateAcademicPeriodVersionDto,
) {
  requireSchool(context, dto.organization_id);
  const { tenantId, userId } = context;
  const school = await prisma.organizations.findFirst({
    where: { id: dto.organization_id, tenant_id: tenantId },
    select: { id: true },
  });
  if (!school) {
    throw new UnprocessableEntityException({
      code: 'ACADEMIC_PERIOD_SCHOOL_NOT_FOUND',
      message: 'The school is not defined for this tenant',
    });
  }
  await prisma.$transaction(async (tx) => {
    const inserted = await tx.$executeRaw(Prisma.sql`
      INSERT INTO public.tertiary_academic_period_drafts
        (tenant_id, intent_id, organization_id, period_key, payload, author_id)
      VALUES (${tenantId}::uuid, ${dto.intent_id}, ${dto.organization_id}::uuid,
        ${dto.period_key}, ${JSON.stringify(dto)}::jsonb, ${userId}::uuid)
      ON CONFLICT (tenant_id, intent_id) DO NOTHING`);
    if (inserted === 0) return;
    await writeAuditWithFact(tx, {
      data: {
        tenant_id: tenantId,
        user_id: userId,
        action: 'tertiary.academic_period.version_drafted',
        resource_type: 'tertiary_academic_period_draft',
        resource_id: dto.organization_id,
        school_id: dto.organization_id,
        changes: { intent_id: dto.intent_id, period_key: dto.period_key },
        status: 'success',
      },
    });
  });
  const stored = await findDraft(prisma, tenantId, dto.intent_id);
  if (
    !stored ||
    stored.author_id !== userId ||
    canonical(stored.payload as object) !== canonical(dto)
  ) {
    throw new ConflictException({
      code: 'INTENT_ID_REUSED',
      message: 'intent_id was already used for a different draft',
    });
  }
  return stored;
}

/**
 * Publication needs a stored draft of exactly these values, written by another
 * person of the same school.
 */
export async function assertPublishableDraft(
  prisma: PrismaService,
  context: UniversityAuthorizationContext,
  dto: CreateAcademicPeriodVersionDto,
): Promise<void> {
  requireSchool(context, dto.organization_id);
  const draft = await findDraft(prisma, context.tenantId, dto.intent_id);
  if (!draft || canonical(draft.payload as object) !== canonical(dto)) {
    throw new ConflictException({
      code: 'ACADEMIC_PERIOD_DRAFT_REQUIRED',
      message: 'Publish exactly the values of a stored draft',
    });
  }
  if (draft.author_id === context.userId) {
    throw new ForbiddenException({
      code: 'ACADEMIC_PERIOD_SELF_PUBLICATION',
      message: 'The author of a draft cannot publish it',
    });
  }
}

/** The latest drafts of one school, newest first, 100 at most. */
export function listAcademicPeriodDrafts(
  prisma: PrismaService,
  context: UniversityAuthorizationContext,
  { organization_id: organizationId }: { organization_id: string },
) {
  requireSchool(context, organizationId);
  return prisma.$queryRaw<DraftRow[]>(Prisma.sql`
    SELECT intent_id, organization_id, period_key, payload, author_id, created_at
    FROM public.tertiary_academic_period_drafts
    WHERE tenant_id = ${context.tenantId}::uuid
      AND organization_id = ${organizationId}::uuid
    ORDER BY created_at DESC, intent_id LIMIT 100`);
}

/** The list above as the draft route answers it: one bounded page. */
export async function readAcademicPeriodDraftPage(
  ...args: Parameters<typeof listAcademicPeriodDrafts>
) {
  return {
    items: await listAcademicPeriodDrafts(...args),
    pagination: 'STATIC_BOUNDED' as const,
  };
}
