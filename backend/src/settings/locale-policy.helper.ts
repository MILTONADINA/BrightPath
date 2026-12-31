import type { Prisma } from '@prisma/client';
import type {
  LocalePolicyJurisdictionDto,
  LocalePolicyVariantDto,
} from './dto/locale-policy.dto';
import { withheldProfileIds } from '../locale-policy/locale-policy-jurisdiction-lifecycle.helper';
import { withheldVariantIds } from '../locale-policy/locale-policy-variant-lifecycle.helper';
import { isWithheldVariant } from '../locale-policy/provisional-schema-variants';

type Db = Pick<
  Prisma.TransactionClient,
  | 'jurisdiction_profiles'
  | 'jurisdiction_profile_publications'
  | 'institution_schema_variants'
  | 'institution_schema_variant_publications'
>;

/**
 * FR-010 (BP-LEGAL-001): the jurisdiction is selected by the server-derived
 * tenant, never by a request field. Deadlines, retention and lawful bases are
 * REFERENCES into the counsel-approved matrix; this module defines no number of
 * days and no default. A tenant without an approved profile is reported as
 * `not_configured`, and every operation that needs a legal value refuses.
 */
export interface JurisdictionProfile {
  country_code: string;
  matrix_version: string;
  rights_deadline_policy_ref: string;
  retention_policy_ref: string;
}

export async function resolveJurisdiction(
  db: Pick<Db, 'jurisdiction_profiles' | 'jurisdiction_profile_publications'>,
  tenantId: string,
): Promise<JurisdictionProfile | null> {
  // LC-004: a profile published ahead of its date, or already superseded, is not
  // in force. A tenant with no publication record is read as before.
  const withheld = await withheldProfileIds(db, tenantId, new Date());
  const row = await db.jurisdiction_profiles.findFirst({
    where: {
      tenant_id: tenantId,
      approved_by_decision: { not: null },
      ...(withheld.length ? { id: { notIn: withheld } } : {}),
    },
    orderBy: { created_at: 'desc' },
    select: {
      country_code: true,
      matrix_version: true,
      rights_deadline_policy_ref: true,
      retention_policy_ref: true,
    },
  });
  return row ?? null;
}

export function toJurisdictionDto(
  profile: JurisdictionProfile | null,
): LocalePolicyJurisdictionDto {
  if (!profile) {
    return {
      status: 'not_configured',
      country_code: null,
      matrix_version: null,
      rights_deadline_policy_ref: null,
      retention_policy_ref: null,
    };
  }
  return { status: 'configured', ...profile };
}

export const VARIANT_VIEW_LIMIT = 100;

/**
 * FR-009: every catalogued variant for this institution type is listed with its
 * availability. Only an admitted variant with a recorded decision is
 * `available`; a fixture such as CBC, KCSE or WAEC that was never admitted shows
 * as unavailable pending its own schema, and a variant for another institution
 * type is not listed at all.
 */
export async function variantsForInstitution(
  db: Pick<
    Db,
    'institution_schema_variants' | 'institution_schema_variant_publications'
  >,
  institutionType: string,
): Promise<{ variants: LocalePolicyVariantDto[]; truncated: boolean }> {
  // LC-004: superseded and not-yet-effective publications are not offered.
  const withheld = await withheldVariantIds(db, new Date());
  const rows = await db.institution_schema_variants.findMany({
    where: {
      institution_types: { has: institutionType },
      ...(withheld.length ? { id: { notIn: withheld } } : {}),
    },
    orderBy: { id: 'asc' },
    take: VARIANT_VIEW_LIMIT + 1,
  });
  // VR-1: a withheld provisional variant is not offered.
  const shown = rows
    .slice(0, VARIANT_VIEW_LIMIT)
    .filter((r) => !isWithheldVariant(r));
  const variants = shown.map((r) => ({
    id: r.id,
    kind: r.kind,
    code: r.code,
    name: r.name,
    version: r.version,
    availability:
      r.status === 'admitted' && r.admitted_by_decision
        ? ('available' as const)
        : ('unavailable_pending_schema' as const),
  }));
  return { variants, truncated: rows.length > VARIANT_VIEW_LIMIT };
}
