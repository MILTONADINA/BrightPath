import { DomainException, ErrorCode } from '../common/errors';
import { claimTenantSlug } from './platform-tenant-slug.helper';

/** The catalogue as loaded from platform_reserved_slugs; the claim is given it. */
const RESERVED: ReadonlySet<string> = new Set(['platform', 'admin']);
const NO_RESERVED: ReadonlySet<string> = new Set();

/**
 * feature-36 FR-024 (BP-TENANT-SLUG-CLAIM-001): a slug is bound by the unique
 * namespace constraint, so concurrent identical claims yield one owner.
 */
describe('FR-024 claimTenantSlug', () => {
  // A stand-in for the tenants.slug @unique constraint: the first insert of a
  // slug wins; a later insert of the same slug raises P2002.
  const uniqueNamespace = () => {
    const bound = new Map<string, string>();
    const create = jest.fn(async (slug: string) => {
      // Yield once so concurrent claims interleave before either binds.
      await Promise.resolve();
      if (bound.has(slug)) {
        throw Object.assign(new Error('Unique constraint failed'), {
          code: 'P2002',
        });
      }
      bound.set(slug, `owner-${bound.size + 1}`);
      return { slug, owner: bound.get(slug) };
    });
    return { bound, create };
  };

  it('FR-024: two concurrent identical explicit claims bind exactly one owner', async () => {
    const { bound, create } = uniqueNamespace();
    const results = await Promise.allSettled([
      claimTenantSlug(
        { slug: 'bright-academy', name: 'Bright' },
        NO_RESERVED,
        create,
      ),
      claimTenantSlug(
        { slug: 'bright-academy', name: 'Bright' },
        NO_RESERVED,
        create,
      ),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter(
      (r): r is PromiseRejectedResult => r.status === 'rejected',
    );
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason).toBeInstanceOf(DomainException);
    expect(rejected[0].reason.code).toBe(ErrorCode.TENANT_SLUG_CONFLICT);
    expect(bound.size).toBe(1);
  });

  it('FR-024: a conflicting explicit slug is refused and never suffixed', async () => {
    const { create } = uniqueNamespace();
    await claimTenantSlug({ slug: 'acme', name: 'Acme' }, NO_RESERVED, create);

    await expect(
      claimTenantSlug({ slug: 'acme', name: 'Acme' }, NO_RESERVED, create),
    ).rejects.toMatchObject({ code: ErrorCode.TENANT_SLUG_CONFLICT });
    // One attempt for the explicit slug: no acme-1 is invented.
    expect(create).toHaveBeenCalledTimes(2);
    expect(create.mock.calls.map((c) => c[0])).toEqual(['acme', 'acme']);
  });

  it('FR-024: a name-derived slug takes the first free numeric suffix after the database refuses the base', async () => {
    const { bound, create } = uniqueNamespace();
    await claimTenantSlug({ name: 'Acme' }, NO_RESERVED, create);
    const second = await claimTenantSlug({ name: 'Acme' }, NO_RESERVED, create);

    expect(second.slug).toBe('acme-1');
    expect(bound.has('acme-1')).toBe(true);
  });

  it('FR-024: reports the typed conflict without naming the holder', async () => {
    const create = jest.fn(async () => {
      throw Object.assign(new Error('Unique constraint failed on slug'), {
        code: 'P2002',
      });
    });
    const err = await claimTenantSlug(
      { slug: 'taken-school', name: 'x' },
      NO_RESERVED,
      create,
    ).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(DomainException);
    expect((err as DomainException).message).not.toMatch(/taken-school|slug/i);
  });

  it('FR-024: a reserved word cannot be claimed, explicitly or by derivation', async () => {
    const create = jest.fn(async (slug: string) => ({ slug }));

    await expect(
      claimTenantSlug({ slug: 'platform', name: 'x' }, RESERVED, create),
    ).rejects.toMatchObject({ code: ErrorCode.TENANT_SLUG_CONFLICT });
    await expect(
      claimTenantSlug({ name: 'Admin' }, RESERVED, create),
    ).rejects.toMatchObject({ code: ErrorCode.TENANT_SLUG_CONFLICT });
    expect(create).not.toHaveBeenCalled();
  });

  it('FR-024: a non-uniqueness failure is not swallowed as a slug conflict', async () => {
    const create = jest.fn(async () => {
      throw new Error('connection lost');
    });
    await expect(
      claimTenantSlug({ slug: 'acme', name: 'Acme' }, NO_RESERVED, create),
    ).rejects.toThrow('connection lost');
  });

  it('BP-TENANT-SLUG-CLAIM-001 FR-024: a country code and a route segment are refused as slugs', async () => {
    const create = jest.fn(async (slug: string) => ({ slug }));
    // Words as the catalogue seeds them (ISO alpha-2 and route segments).
    const catalogue: ReadonlySet<string> = new Set(['ke', 'ng', 'students']);

    await expect(
      claimTenantSlug({ slug: 'KE', name: 'x' }, catalogue, create),
    ).rejects.toMatchObject({ code: ErrorCode.TENANT_SLUG_CONFLICT });
    await expect(
      claimTenantSlug({ name: 'Students' }, catalogue, create),
    ).rejects.toMatchObject({ code: ErrorCode.TENANT_SLUG_CONFLICT });
    expect(create).not.toHaveBeenCalled();
  });

  it('BP-TENANT-SLUG-CLAIM-001 FR-024: an accented country name derives its folded catalogue slug', async () => {
    const create = jest.fn(async (slug: string) => ({ slug }));
    const catalogue: ReadonlySet<string> = new Set([
      'cote-d-ivoire',
      'sao-tome-and-principe',
    ]);

    await expect(
      claimTenantSlug({ name: "Côte d'Ivoire" }, catalogue, create),
    ).rejects.toMatchObject({ code: ErrorCode.TENANT_SLUG_CONFLICT });
    await expect(
      claimTenantSlug({ name: 'São Tomé and Príncipe' }, catalogue, create),
    ).rejects.toMatchObject({ code: ErrorCode.TENANT_SLUG_CONFLICT });
    expect(create).not.toHaveBeenCalled();
  });
});
