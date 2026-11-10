import { DomainException, ErrorCode } from '../common/errors';

/**
 * feature-36 FR-024 / O-36-3: platform-reserved slugs can never be bound to a
 * tenant. The set is PLATFORM_CATALOGUE data (table platform_reserved_slugs);
 * the caller loads it and passes it in, so no list is hard-coded here.
 */
const MAX_DERIVED_ATTEMPTS = 50;

function slugifyTenantValue(value: string): string {
  // Fold diacritics first, so "Côte d'Ivoire" derives "cote-d-ivoire", the same
  // slug the reserved catalogue (O-36-3 country names) is seeded with.
  return value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** A taken slug is reported without naming the tenant that holds it. */
function slugConflict(): DomainException {
  return new DomainException(
    ErrorCode.TENANT_SLUG_CONFLICT,
    'That organisation identifier is not available',
  );
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    (err as { code?: unknown }).code === 'P2002'
  );
}

const TAKEN = Symbol('slug-taken');

/**
 * One attempt to bind `slug`. The database unique constraint on
 * tenants.slug arbitrates concurrent claims; a P2002 means another claim won.
 */
async function tryClaim<T>(
  slug: string,
  create: (slug: string) => Promise<T>,
): Promise<T | typeof TAKEN> {
  try {
    return await create(slug);
  } catch (err) {
    if (isUniqueViolation(err)) return TAKEN;
    throw err;
  }
}

/**
 * Bind a tenant slug through the unique constraint, never through a
 * find-then-suffix pre-check (which races: two identical claims both see the
 * slug free). A caller-chosen slug gets exactly one attempt and a collision is
 * a typed conflict; a slug derived from the name may take a numeric suffix.
 */
export async function claimTenantSlug<T>(
  input: { slug?: string; name: string },
  reserved: ReadonlySet<string>,
  create: (slug: string) => Promise<T>,
): Promise<T> {
  const requested = slugifyTenantValue(input.slug ?? '');
  if (requested) {
    if (reserved.has(requested)) throw slugConflict();
    const bound = await tryClaim(requested, create);
    if (bound === TAKEN) throw slugConflict();
    return bound;
  }

  const base = slugifyTenantValue(input.name) || 'tenant';
  if (reserved.has(base)) throw slugConflict();
  for (let n = 0; n < MAX_DERIVED_ATTEMPTS; n++) {
    const candidate = n === 0 ? base : `${base}-${n}`;
    const bound = await tryClaim(candidate, create);
    if (bound !== TAKEN) return bound;
  }
  throw slugConflict();
}
