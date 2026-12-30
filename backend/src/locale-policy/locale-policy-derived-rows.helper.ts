/**
 * BM-085 (PROVISIONAL), feature 24 migration order: until the journeys read the
 * versioned model, publishing writes the old `grade_levels` and `subjects` rows
 * they read, inside the publishing transaction. A derived row names its source;
 * a typed row is never overwritten or adopted. Only what is in force on the
 * school's date is derived: a later start is refused.
 */
import type { Prisma } from '@prisma/client';
import { asDerivedRowWriter } from '../common/academic-derived-row.helper';
import { exactInsensitive } from '../common/exact-identifier.helper';
import {
  resolveTenantTimezone,
  tenantCalendarDate,
} from '../common/tenant-timezone.util';
import { LocalePolicyRefusalException } from './locale-policy-request';

type Tx = Prisma.TransactionClient;
type Scope = { tenantId: string; organizationId: string };

const LEVEL_SOURCE = 'academic_level_structure';

export async function assertNotAfterToday(
  tx: Tx,
  tenantId: string,
  date: string,
  now: Date = new Date(),
): Promise<void> {
  const today = tenantCalendarDate(
    await resolveTenantTimezone(tx, tenantId),
    now,
  );
  if (date > today)
    throw new LocalePolicyRefusalException('FUTURE_EFFECTIVE_DATE');
}

/** One row per level by (school, code); derived codes now absent are deactivated. */
export async function deriveGradeLevels(
  tx: Tx,
  scope: Scope,
  levels: ReadonlyArray<{ code: string; name: string; ordinal: number }>,
): Promise<void> {
  const school = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
  };
  const codes = levels.map((level) => level.code);
  const existing = await tx.grade_levels.findMany({
    where: { ...school, code: { in: codes } },
    select: { id: true, code: true, source_record: true },
    take: codes.length,
  });
  await asDerivedRowWriter(tx, async () => {
    for (const level of levels) {
      const data = {
        name: level.name.normalize('NFC'),
        level: level.ordinal,
        is_active: true,
      };
      const row = existing.find((each) => each.code === level.code);
      if (!row) {
        await tx.grade_levels.create({
          data: {
            ...data,
            ...school,
            code: level.code,
            // A level structure states no education level.
            education_level: null,
            source_record: LEVEL_SOURCE,
          },
        });
      } else if (row.source_record) {
        await tx.grade_levels.updateMany({
          where: { id: row.id, ...school, source_record: LEVEL_SOURCE },
          data,
        });
      }
    }
    await tx.grade_levels.updateMany({
      where: { ...school, source_record: LEVEL_SOURCE, code: { notIn: codes } },
      data: { is_active: false },
    });
  });
}

/**
 * The one row of a subject identity. `subjects` is unique per tenant on code, so
 * a code held by a typed subject or by another identity refuses the publish:
 * schools never share a derived row.
 */
export async function deriveSubject(
  tx: Tx,
  scope: Scope,
  version: { subject_key: string; code: string; name: string },
): Promise<void> {
  const own = await tx.subjects.findFirst({
    where: {
      tenant_id: scope.tenantId,
      source_organization_id: scope.organizationId,
      source_subject_key: version.subject_key,
    },
    select: { id: true },
  });
  const holder = await tx.subjects.findFirst({
    where: {
      tenant_id: scope.tenantId,
      // Literal match: `_` and `%` in a code are not wildcards (INV-SEC-101).
      code: exactInsensitive(version.code),
      ...(own ? { id: { not: own.id } } : {}),
    },
    select: { source_subject_key: true, is_active: true },
  });
  if (holder) {
    // PROVISIONAL (BM-143): an archived subject's row keeps its code, because
    // history points at the row; the code is not released.
    const archived = holder.source_subject_key && !holder.is_active;
    throw new LocalePolicyRefusalException(
      'SUBJECT_CODE_TAKEN',
      archived
        ? `The subject code ${version.code} belonged to an archived subject and cannot be used again in your organisation.`
        : `The subject code ${version.code} is already used in your organisation.`,
    );
  }
  await asDerivedRowWriter(tx, async () => {
    const data = { code: version.code, name: version.name, is_active: true };
    if (own) {
      await tx.subjects.updateMany({
        where: {
          id: own.id,
          tenant_id: scope.tenantId,
          source_organization_id: scope.organizationId,
        },
        data,
      });
      return;
    }
    await tx.subjects.create({
      data: {
        ...data,
        tenant_id: scope.tenantId,
        source_organization_id: scope.organizationId,
        source_subject_key: version.subject_key,
      },
    });
  });
}

/** Archive: the derived row stays, inactive. */
export async function retireDerivedSubject(
  tx: Tx,
  scope: Scope,
  subjectKey: string,
): Promise<void> {
  await asDerivedRowWriter(tx, async () => {
    await tx.subjects.updateMany({
      where: {
        tenant_id: scope.tenantId,
        source_organization_id: scope.organizationId,
        source_subject_key: subjectKey,
      },
      data: { is_active: false },
    });
  });
}
