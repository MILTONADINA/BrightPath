import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { refuseDerivedSection } from './enrollment-derived-section.guard';
import { enrolledInSections } from './enrollment-roster-count.helper';

/**
 * Bulk-path mirror of assertSectionHasCapacity (enrollment-capacity-guard):
 * the bulk enrol paths insert N rows per section in ONE createMany, so the
 * single-row "active >= capacity" gate is insufficient — a batch must satisfy
 * active + additions <= capacity per section (class_sections.capacity is
 * `Int? @default(40)`; null = unlimited → skip). Runs inside the caller's
 * transaction so the recount is authoritative against the insert; callers pass
 * a Serializable transaction (parity with insertEnrollmentWithCapacity) so two
 * concurrent last-slot batches cannot both read under-capacity (TOCTOU).
 *
 * `enrolleeSectionIds` is one section id PER ROW BEING INSERTED (duplicates
 * meaningful — they are counted as the number of additions to that section).
 */
export async function assertSectionsHaveCapacity(
  tx: Prisma.TransactionClient,
  tenantId: string,
  enrolleeSectionIds: string[],
): Promise<void> {
  const additions = new Map<string, number>();
  for (const id of enrolleeSectionIds) {
    additions.set(id, (additions.get(id) ?? 0) + 1);
  }
  if (additions.size === 0) return;
  const sections = await tx.class_sections.findMany({
    where: {
      id: { in: [...additions.keys()] },
      tenant_id: tenantId,
      is_active: true,
    },
    select: { id: true, capacity: true, source_cohort_key: true },
    take: additions.size,
  });
  if (sections.length !== additions.size) {
    throw new NotFoundException('Target class section not found');
  }
  for (const section of sections) {
    refuseDerivedSection(section.source_cohort_key);
  }
  // null capacity = unlimited
  const limited = sections.filter((section) => section.capacity != null);
  const counts = await enrolledInSections(
    tx,
    tenantId,
    limited.map((section) => section.id),
  );
  for (const section of limited) {
    const active = counts.get(section.id) ?? 0;
    if (active + (additions.get(section.id) ?? 0) > (section.capacity ?? 0)) {
      throw new BadRequestException('Class section is at full capacity');
    }
  }
}

/**
 * Capacity-gated createMany for the bulk enrol paths — asserts every target
 * section still has room for its share of `rows`, then inserts them
 * (skipDuplicates preserved from the original call sites). Keeps
 * EnrollmentsBulkService under its 200-line cap.
 */
export async function createEnrollmentsWithCapacity(
  tx: Prisma.TransactionClient,
  tenantId: string,
  rows: Prisma.student_enrollmentsCreateManyInput[],
): Promise<{ count: number }> {
  await assertSectionsHaveCapacity(
    tx,
    tenantId,
    rows.map((r) => r.class_section_id),
  );
  return tx.student_enrollments.createMany({
    data: rows,
    skipDuplicates: true,
  });
}

/**
 * enrollment_date is @db.Date: store the tenant-local calendar date, NOT the
 * UTC instant (new Date() truncates to the UTC day = off-by-one east of UTC
 * near local midnight). Extracted from EnrollmentsBulkService (line-cap).
 */
export async function resolveBulkEnrollDate(
  prisma: PrismaService,
  tenantId: string,
): Promise<Date> {
  return new Date(await resolveTenantLocalDate(prisma, tenantId));
}
