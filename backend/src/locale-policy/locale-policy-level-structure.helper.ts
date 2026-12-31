import { Prisma } from '@prisma/client';
import {
  admitVariantForInstitution,
  parseEffectiveDate,
  validateLevels,
  type LevelInput,
  type SchemaVariant,
  type VariantKind,
} from '../common/graph-locale-policy-policy-helper';
import type { LocalePolicyLevelStructureDto } from './dto/locale-policy-level-structure.dto';
import { toPage } from './dto/locale-policy-common.dto';
import {
  localePolicyNotFound,
  LocalePolicyRefusalException,
  throwIfRefused,
} from './locale-policy-request';
import { variantWithheld } from './locale-policy-variant-lifecycle.helper';
import { isWithheldVariant } from './provisional-schema-variants';

type Tx = Prisma.TransactionClient;

export const STRUCTURE_INCLUDE = {
  academic_levels: { orderBy: { ordinal: 'asc' as const } },
} satisfies Prisma.academic_level_structuresInclude;

export type StructureRow = Prisma.academic_level_structuresGetPayload<{
  include: typeof STRUCTURE_INCLUDE;
}>;

export const isoDate = (d: Date | null): string | null =>
  d ? d.toISOString().slice(0, 10) : null;

/** A school-calendar date `YYYY-MM-DD` as the UTC midnight a `@db.Date` column stores. */
export const calendarDayUtc = (value: string): Date =>
  new Date(`${value}T00:00:00.000Z`);

export function toStructureDto(
  row: StructureRow,
): LocalePolicyLevelStructureDto {
  return {
    id: row.id,
    organization_id: row.organization_id,
    institution_type: row.institution_type,
    schema_variant_id: row.schema_variant_id,
    version_no: row.version_no,
    status: row.status,
    effective_from: isoDate(row.effective_from) as string,
    effective_to: isoDate(row.effective_to),
    prior_version_id: row.prior_version_id,
    levels: row.academic_levels.map((l) => ({
      id: l.id,
      code: l.code,
      name: l.name,
      ordinal: l.ordinal,
    })),
  };
}

/**
 * FR-001/FR-009: the institution type is read from the school record under both
 * the tenant and school predicates, never from the request. A school outside the
 * tenant answers the uniform not-found.
 */
export async function schoolInstitutionType(
  tx: Pick<Tx, 'organizations'>,
  tenantId: string,
  organizationId: string,
): Promise<string> {
  const school = await tx.organizations.findFirst({
    where: { id: organizationId, tenant_id: tenantId },
    select: { type: true },
  });
  if (!school) throw localePolicyNotFound();
  return school.type;
}

/** The latest feature-62 taxonomy type of the leaf, tenant and school predicated. */
export async function latestTaxonomyType(
  tx: Pick<Tx, 'institution_taxonomy_versions'>,
  tenantId: string,
  organizationId: string,
): Promise<string | null> {
  const taxonomy = await tx.institution_taxonomy_versions.findFirst({
    where: { tenant_id: tenantId, organization_id: organizationId },
    orderBy: { version_no: 'desc' },
    select: { institution_type: true },
  });
  return taxonomy?.institution_type ?? null;
}

/**
 * Feature 24 SV-7: a level-structure write compares variants with the taxonomy,
 * not with `organizations.type` (the leaf marker). A school with none is refused:
 * nothing is guessed. A school outside the tenant answers the uniform not-found.
 */
export async function levelInstitutionType(
  tx: Pick<Tx, 'organizations' | 'institution_taxonomy_versions'>,
  tenantId: string,
  organizationId: string,
): Promise<string> {
  await schoolInstitutionType(tx, tenantId, organizationId);
  const type = await latestTaxonomyType(tx, tenantId, organizationId);
  if (!type)
    throw new LocalePolicyRefusalException('INSTITUTION_TYPE_MISMATCH');
  return type;
}

/** FR-009: the variant must be explicitly admitted for this institution type. */
export async function admittedVariant(
  tx: Pick<
    Tx,
    'institution_schema_variants' | 'institution_schema_variant_publications'
  >,
  variantId: string,
  institutionType: string,
): Promise<SchemaVariant> {
  // LC-004: only the version in force at the transaction time may be selected.
  const row = (await variantWithheld(tx, variantId, new Date()))
    ? null
    : await tx.institution_schema_variants.findUnique({
        where: { id: variantId },
      });
  // VR-1: a withheld provisional variant is refused as if it were not there.
  const variant: SchemaVariant | null =
    row && !isWithheldVariant(row)
      ? {
          id: row.id,
          kind: row.kind as VariantKind,
          institution_types: row.institution_types,
          admitted_by_decision: row.admitted_by_decision,
          status: row.status === 'admitted' ? 'admitted' : 'unavailable',
        }
      : null;
  return throwIfRefused(admitVariantForInstitution(variant, institutionType));
}

/** Validated levels and effective date of a create or supersede body. */
export function validatedStructureInput(
  levels: LevelInput[],
  effectiveFrom: string,
): { levels: LevelInput[]; effectiveFrom: string } {
  return {
    levels: throwIfRefused(validateLevels(levels)),
    effectiveFrom: throwIfRefused(parseEffectiveDate(effectiveFrom)),
  };
}

export async function insertStructureVersion(
  tx: Pick<Tx, 'academic_level_structures'>,
  data: {
    tenantId: string;
    organizationId: string;
    institutionType: string;
    variantId: string;
    versionNo: number;
    effectiveFrom: string;
    priorVersionId: string | null;
    actorId: string;
    levels: LevelInput[];
  },
): Promise<StructureRow> {
  return tx.academic_level_structures.create({
    data: {
      tenant_id: data.tenantId,
      organization_id: data.organizationId,
      institution_type: data.institutionType,
      schema_variant_id: data.variantId,
      version_no: data.versionNo,
      status: 'current',
      effective_from: new Date(`${data.effectiveFrom}T00:00:00.000Z`),
      prior_version_id: data.priorVersionId,
      created_by: data.actorId,
      // tenant_id, organization_id and structure_id come from the composite
      // relation to this row; Prisma refuses them in the nested input.
      academic_levels: {
        create: data.levels.map((l) => ({
          code: l.code,
          name: l.name.normalize('NFC'),
          ordinal: l.ordinal,
        })),
      },
    },
    include: STRUCTURE_INCLUDE,
  });
}

/** Keyset list of one school's versions (FR-002): tenant AND school predicates, max 100. */
export async function listStructures(
  db: Pick<Tx, 'academic_level_structures'>,
  tenantId: string,
  organizationId: string,
  limit: number,
  after?: string,
): Promise<{
  pagination: 'LIVE_KEYSET';
  data: LocalePolicyLevelStructureDto[];
  meta: { nextCursor: string | null; complete: boolean };
}> {
  const rows = await db.academic_level_structures.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      ...(after ? { id: { gt: after } } : {}),
    },
    orderBy: { id: 'asc' },
    take: Math.min(limit, 100) + 1,
    include: STRUCTURE_INCLUDE,
  });
  const page = toPage(rows, Math.min(limit, 100));
  return {
    pagination: 'LIVE_KEYSET',
    data: page.data.map(toStructureDto),
    meta: page.meta,
  };
}

export async function getStructure(
  db: Pick<Tx, 'academic_level_structures'>,
  tenantId: string,
  organizationId: string,
  id: string,
): Promise<LocalePolicyLevelStructureDto> {
  const row = await db.academic_level_structures.findFirst({
    where: { id, tenant_id: tenantId, organization_id: organizationId },
    include: STRUCTURE_INCLUDE,
  });
  if (!row) throw localePolicyNotFound();
  return toStructureDto(row);
}
