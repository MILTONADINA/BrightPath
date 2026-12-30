import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { clampCreateAssessmentStatus } from './assessment-status-transition';
import {
  assertCallerCanMutateAssessment,
  type AssessmentCaller,
} from './assessment-ownership';
import { resolveTenantCalendarDateInput } from '../common/tenant-timezone.util';
import { assertReplayMatchesPriorAssessment } from './assessment-replay-identity.helper';
import {
  DEFAULT_MAX_MARKS,
  maxMarksColumns,
} from './assessment-max-marks.helper';

export interface AssessmentNaturalKey {
  tenantId: string;
  name: string;
  subject_id?: string | null;
  class_section_id?: string | null;
  term_id?: string | null;
  excludeId?: string;
}

/** One lock namespace shared by assessment CREATE and natural-key UPDATE. */
export async function lockAssessmentNaturalKey(
  prisma: Pick<Prisma.TransactionClient, '$executeRaw'>,
  key: AssessmentNaturalKey,
): Promise<void> {
  const lockKey = `assessment-natural-key:${[
    key.tenantId,
    key.name,
    key.subject_id ?? '',
    key.class_section_id ?? '',
    key.term_id ?? '',
  ].join('\u001f')}`;
  await prisma.$executeRaw(
    Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`,
  );
}

/**
 * Server-authoritative tenant enforcement for assessment writes.
 *
 * Both assessment create paths (assessments/ and grades/assessments/) accept a
 * `tenant_id` on the body, but it must NEVER be trusted — the Prisma DB role
 * bypasses RLS, so a tenant-A teacher could otherwise inject an assessment into
 * tenant B by sending a foreign tenant_id (mass-assignment), or attach the new
 * assessment to a foreign subject/class section/term whose later include:{}
 * joins would leak that tenant's PII. This mirrors grades-tenant-guard's
 * scopeGradesToCaller / assertGradeRefsToCaller pattern.
 *
 * 1. Resolves the caller's tenant from their profile (ignoring the body).
 * 2. Confirms every referenced subject / class section / term belongs to it.
 *
 * Throws TENANT_NOT_FOUND (404) when the caller has no tenant context, and
 * AUTH_TENANT_MISMATCH (403) when any referenced FK is outside the tenant.
 *
 * Returns the resolved caller tenant id and the class value to persist. NOTE:
 * assessments.class_section_id is a (misleadingly named) FK to classes.id, but
 * the portal dropdowns submit a class_sections.id — so the submitted section is
 * validated in-tenant AND resolved to its parent classes.id (via
 * class_sections.class_id) so the write satisfies the FK instead of P2003.
 * Callers MUST stamp the returned tenantId AND classSectionId, never the
 * client-supplied values.
 */
export async function scopeAssessmentToCaller(
  prisma: PrismaService,
  userId: string,
  refs: {
    subject_id?: string | null;
    class_section_id?: string | null;
    class_id?: string | null;
    term_id?: string | null;
    course_id?: string | null;
  },
): Promise<{ tenantId: string; classSectionId: string | null | undefined }> {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!profile?.tenant_id) {
    throw new DomainException(
      ErrorCode.TENANT_NOT_FOUND,
      'No tenant context for the current user',
      { userId },
    );
  }
  const tenantId = profile.tenant_id;
  const selectedSectionId = refs.class_section_id ?? refs.class_id;

  await assertRefOwned('subject', refs.subject_id, (id) =>
    prisma.subjects.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  );
  // Validate the submitted class_sections.id is in-tenant AND resolve it to its
  // parent classes.id — the table assessments.class_section_id actually FKs to.
  const classSectionId = await resolveSectionToClass(
    prisma,
    selectedSectionId,
    tenantId,
  );
  await assertRefOwned('term', refs.term_id, (id) =>
    prisma.terms.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  );
  await assertRefOwned('course', refs.course_id, (id) =>
    prisma.courses.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  );

  return { tenantId, classSectionId };
}

/** Tenant-scope and object-authorize either public assessment-create surface. */
export async function authorizeAssessmentCreate(
  prisma: PrismaService,
  userId: string,
  roles: string[] | undefined,
  refs: Parameters<typeof scopeAssessmentToCaller>[2],
): Promise<{ tenantId: string; classSectionId: string | null | undefined }> {
  const scoped = await scopeAssessmentToCaller(prisma, userId, refs);
  await assertCallerCanMutateAssessment(
    prisma,
    {
      class_section_id: scoped.classSectionId ?? null,
      subject_id: refs.subject_id ?? null,
    },
    scoped.tenantId,
    roles === undefined ? undefined : { userId, roles },
  );
  return scoped;
}

/**
 * Resolve a submitted class_sections.id (what the portal assessment dropdowns
 * send) to its parent classes.id — the table assessments.class_section_id FKs
 * to. Confirms the section belongs to the caller's tenant (throws
 * AUTH_TENANT_MISMATCH otherwise) and returns its class_id. class_id is nullable
 * (Prisma), so a section with no parent class resolves to null, persisting an
 * unlinked assessment rather than raising a foreign-key violation (P2003).
 */
export async function resolveSectionToClass(
  prisma: PrismaService,
  sectionId: string | null | undefined,
  tenantId: string,
): Promise<string | null | undefined> {
  if (!sectionId) return sectionId;
  const section = await prisma.class_sections.findFirst({
    where: { id: sectionId, tenant_id: tenantId },
    select: { class_id: true },
  });
  if (!section) {
    throw new DomainException(
      ErrorCode.AUTH_TENANT_MISMATCH,
      'The referenced class section is not in your tenant',
      { label: 'class section', id: sectionId },
    );
  }
  return section.class_id;
}

/**
 * R10-05: Tenant guard for the assessment UPDATE path.
 *
 * create() resolves the caller tenant from their profile and FK-validates every
 * reference via scopeAssessmentToCaller, but update() only re-points an already
 * tenant-verified assessment row. Re-pointing subject_id/class_section_id at a
 * foreign tenant's id is the SAME cross-tenant FK hole — the later
 * include:{subjects,classes} join would render tenant B's subject name/code and
 * class name. The caller's tenant is already trusted here (the row was confirmed
 * to belong to it), so validate the incoming FKs against that resolved tenantId
 * before the write, throwing AUTH_TENANT_MISMATCH (403) on a foreign reference.
 */
export async function assertAssessmentRefsInTenant(
  prisma: PrismaService,
  tenantId: string,
  refs: {
    subject_id?: string | null;
    class_section_id?: string | null;
    term_id?: string | null;
    course_id?: string | null;
  },
): Promise<void> {
  await assertRefOwned('subject', refs.subject_id, (id) =>
    prisma.subjects.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  );
  await assertRefOwned('class section', refs.class_section_id, (id) =>
    prisma.class_sections.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  );
  // R16-03: the grades/ update path also re-points term_id (the assessments/
  // create path validates term via scopeAssessmentToCaller). Validate it here so
  // a foreign term_id can't be attached and leaked via the list join's terms:{}.
  await assertRefOwned('term', refs.term_id, (id) =>
    prisma.terms.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  );
  await assertRefOwned('course', refs.course_id, (id) =>
    prisma.courses.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  );
}

/**
 * Authorize the final assessment target, not merely the row as it existed
 * before PATCH. Omitted fields inherit from the current row; submitted section
 * ids are tenant-checked and resolved to the parent classes.id before the
 * ownership decision and before persistence.
 */
export async function authorizeAssessmentUpdate(
  prisma: PrismaService,
  tenantId: string,
  current: {
    class_section_id: string | null;
    subject_id: string | null;
    organization_id?: string | null;
  },
  refs: {
    subject_id?: string | null;
    class_section_id?: string | null;
    term_id?: string | null;
    course_id?: string | null;
  },
  caller?: AssessmentCaller,
): Promise<{ classSectionId: string | null | undefined }> {
  await assertAssessmentRefsInTenant(prisma, tenantId, refs);
  const classSectionId = await resolveSectionToClass(
    prisma,
    refs.class_section_id,
    tenantId,
  );
  await assertCallerCanMutateAssessment(
    prisma,
    {
      class_section_id:
        refs.class_section_id === undefined
          ? current.class_section_id
          : (classSectionId ?? null),
      subject_id:
        refs.subject_id === undefined
          ? current.subject_id
          : (refs.subject_id ?? null),
    },
    tenantId,
    caller,
  );
  // Feature 30 FR-073: an assessment never moves to another school. Its grades
  // and its own school stay where they were written (decided after authority,
  // so the answer is no oracle).
  if (classSectionId && classSectionId !== current.class_section_id) {
    const from =
      current.organization_id ??
      (await resolveAssessmentOrganization(
        prisma,
        tenantId,
        current.class_section_id,
      ));
    const to = await resolveAssessmentOrganization(
      prisma,
      tenantId,
      classSectionId,
    );
    if (from && to !== from) {
      throw new BadRequestException(
        'An assessment cannot move to a class of another school',
      );
    }
  }
  return { classSectionId };
}

/**
 * Idempotency dedup for the assessment CREATE paths.
 *
 * Both create paths (assessments/ and grades/assessments/) re-create a duplicate
 * assessment on a client double-submit — the clients send no X-Idempotency-Key,
 * so the inert global IdempotencyInterceptor cannot cover it. Look up an existing
 * row by the natural key (tenant_id, name, subject_id, class_section_id, term_id)
 * and let the caller return it instead of inserting a duplicate. Nullable FKs
 * are matched as null so a same-named assessment with no subject/term dedups.
 * dedupeOrCreateAssessment serializes that key with a transaction-scoped
 * Postgres advisory lock before calling this lookup.
 */
export function findDuplicateAssessment(
  prisma: Pick<PrismaService, 'assessments'>,
  key: AssessmentNaturalKey,
): Promise<{ id: string } | null> {
  return prisma.assessments.findFirst({
    where: {
      ...(key.excludeId ? { id: { not: key.excludeId } } : {}),
      tenant_id: key.tenantId,
      name: key.name,
      subject_id: key.subject_id ?? null,
      class_section_id: key.class_section_id ?? null,
      term_id: key.term_id ?? null,
    },
    select: { id: true },
  });
}

/**
 * FR-016 (INV-TENANCY-001, ADR-006): the school leaf of the assessment's parent
 * class. assessments.class_section_id is a classes.id; that class's
 * organization_id is the leaf. A missing class or a class without a leaf
 * (legacy) yields null, never a wildcard.
 */
export async function resolveAssessmentOrganization(
  prisma: PrismaService,
  tenantId: string,
  classId: string | null | undefined,
): Promise<string | null> {
  if (!classId) return null;
  const klass = await prisma.classes.findFirst({
    where: { id: classId, tenant_id: tenantId },
    select: { organization_id: true },
  });
  return klass?.organization_id ?? null;
}

/**
 * Atomic idempotent create shared by both public assessment-create paths.
 * The advisory lock and lookup/insert live in one transaction, so overlapping
 * requests cannot both observe a miss.
 */
export async function dedupeOrCreateAssessment(
  prisma: PrismaService,
  tenantId: string,
  classSectionId: string | null | undefined,
  data: {
    name: string;
    description?: string | null;
    type?: string | null;
    weight?: number | null;
    max_marks?: number | null;
    passing_marks?: number | null;
    due_date?: string | null;
    date?: string | null;
    status?: string | null;
    subject_id?: string | null;
    term_id?: string | null;
    course_id?: string | null;
  },
  include?: Prisma.assessmentsInclude,
  /** FR-016: the school leaf resolved from the parent class by the caller. */
  organizationId?: string | null,
) {
  const naturalKey = {
    tenantId,
    name: data.name,
    subject_id: data.subject_id,
    class_section_id: classSectionId,
    term_id: data.term_id,
  };
  const dueDate = data.due_date
    ? await resolveTenantCalendarDateInput(prisma, tenantId, data.due_date)
    : null;
  const assessmentDate = data.date
    ? await resolveTenantCalendarDateInput(prisma, tenantId, data.date)
    : null;
  const replayInput = {
    type: data.type ?? 'exam',
    weight: data.weight,
    max_marks: data.max_marks ?? 100,
    passing_marks: data.passing_marks,
    due_date: dueDate,
    date: assessmentDate,
    description: data.description,
    course_id: data.course_id,
  };
  return prisma.$transaction(async (tx) => {
    await lockAssessmentNaturalKey(tx, naturalKey);
    const dup = await findDuplicateAssessment(tx, naturalKey);
    if (dup) {
      // INV-CONC-008: the prior row is a replay only if it carries every input
      // this request would have written; a different amount/date is a conflict.
      const prior = await tx.assessments.findFirst({
        where: { id: dup.id, tenant_id: tenantId },
        ...(include ? { include } : {}),
      });
      if (prior)
        assertReplayMatchesPriorAssessment(
          { ...prior, max_marks: prior.max_marks_exact },
          replayInput,
        );
      return prior;
    }
    return tx.assessments.create({
      data: {
        tenant_id: tenantId,
        // FR-016 (ADR-006): the created assessment carries its class's school
        // leaf so school-scoped reads and writes can predicate it.
        organization_id: organizationId ?? null,
        name: data.name,
        description: data.description,
        type: data.type ?? 'exam',
        weight: data.weight,
        ...maxMarksColumns(data.max_marks ?? DEFAULT_MAX_MARKS),
        passing_marks: data.passing_marks,
        due_date: dueDate,
        date: assessmentDate,
        status: clampCreateAssessmentStatus(data.status),
        is_published: clampCreateAssessmentStatus(data.status) === 'published',
        subject_id: data.subject_id,
        course_id: data.course_id,
        class_section_id: classSectionId,
        term_id: data.term_id,
        updated_at: new Date(),
      },
      ...(include ? { include } : {}),
    });
  });
}

async function assertRefOwned(
  label: string,
  id: string | null | undefined,
  lookup: (id: string) => Promise<{ id: string } | null>,
): Promise<void> {
  if (!id) return;
  const owned = await lookup(id);
  if (!owned) {
    throw new DomainException(
      ErrorCode.AUTH_TENANT_MISMATCH,
      `The referenced ${label} is not in your tenant`,
      { label, id },
    );
  }
}
