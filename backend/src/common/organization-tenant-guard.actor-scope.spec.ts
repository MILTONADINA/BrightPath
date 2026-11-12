import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  assertOrganizationAccessibleToActor,
  assertOrganizationInTenant,
  resolveActorCapabilityOrganizationId,
} from './organization-tenant-guard';
import {
  decideHandoffCreate,
  decideReconcile,
  unreconciledAgeSeconds,
} from './graph-ux-journeys-policy-helper';

/**
 * INV-TENANCY-002 — the repo's canonical organization-FK guard compared
 * `tenant_id` only, so a client-supplied `organization_id` was accepted on the
 * authority of a role row from a DIFFERENT school: a school-A librarian created
 * catalogue rows inside school B, a school-A admin read school B's programmes.
 */
describe('organization tenant guard — actor scope', () => {
  const makePrisma = (
    roleRows: { role: string; organization_id?: string | null }[],
    organizations: { id: string }[] = [{ id: 'school-a' }],
  ) =>
    ({
      organizations: {
        findFirst: jest.fn(
          async ({ where }: { where: { id?: string } }) =>
            organizations.find((org) => !where.id || org.id === where.id) ??
            null,
        ),
        findMany: jest.fn().mockResolvedValue(organizations),
      },
      user_roles: { findMany: jest.fn().mockResolvedValue(roleRows) },
    }) as never;

  it('refuses an in-tenant organization the caller has no role row for', async () => {
    const prisma = makePrisma(
      [{ role: 'admin', organization_id: 'school-a' }],
      [{ id: 'school-a' }, { id: 'school-b' }],
    );

    await expect(
      assertOrganizationInTenant(prisma, 't1', 'school-b', 'admin-a', [
        'admin',
      ]),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      assertOrganizationInTenant(prisma, 't1', 'school-a', 'admin-a', [
        'admin',
      ]),
    ).resolves.toBeUndefined();
  });

  it('still 404s an organization belonging to another tenant', async () => {
    const prisma = makePrisma([{ role: 'admin' }], []);

    await expect(
      assertOrganizationInTenant(prisma, 't1', 'school-x', 'admin-1', [
        'admin',
      ]),
    ).rejects.toThrow(NotFoundException);
  });

  it('leaves a tenant-wide caller unaffected', async () => {
    const prisma = makePrisma([{ role: 'admin' }], [{ id: 'school-b' }]);

    await expect(
      assertOrganizationInTenant(prisma, 't1', 'school-b', 'admin-1', [
        'admin',
      ]),
    ).resolves.toBeUndefined();
  });

  it('the strict form requires the caller to be named', async () => {
    const prisma = makePrisma([{ role: 'admin' }]);

    await expect(
      assertOrganizationAccessibleToActor(prisma, 't1', '', 'school-a', [
        'admin',
      ]),
    ).rejects.toThrow(ForbiddenException);
  });

  it('resolves the caller own school instead of any school in the tenant', async () => {
    const prisma = makePrisma(
      [{ role: 'admin', organization_id: 'school-b' }],
      [{ id: 'school-a' }, { id: 'school-b' }],
    );

    await expect(
      resolveActorCapabilityOrganizationId(prisma, 't1', 'admin-b', ['admin']),
    ).resolves.toBe('school-b');
  });

  it('refuses to invent a school for a multi-school tenant', async () => {
    const prisma = makePrisma(
      [{ role: 'owner' }],
      [{ id: 'school-a' }, { id: 'school-b' }],
    );

    await expect(
      resolveActorCapabilityOrganizationId(prisma, 't1', 'owner-1', ['owner']),
    ).rejects.toThrow(ForbiddenException);
  });

  it('keeps the single-organization tenant working', async () => {
    const prisma = makePrisma([{ role: 'owner' }], [{ id: 'school-a' }]);

    await expect(
      resolveActorCapabilityOrganizationId(prisma, 't1', 'owner-1', ['owner']),
    ).resolves.toBe('school-a');
  });

  it('does not let an unrelated school-B role widen admin@school-A', async () => {
    const prisma = makePrisma(
      [
        { role: 'admin', organization_id: 'school-a' },
        { role: 'student', organization_id: 'school-b' },
      ],
      [{ id: 'school-a' }, { id: 'school-b' }],
    );

    await expect(
      assertOrganizationInTenant(prisma, 't1', 'school-b', 'mixed-user', [
        'admin',
      ]),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      assertOrganizationInTenant(prisma, 't1', 'school-b', 'mixed-user', [
        'student',
      ]),
    ).resolves.toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// Feature 41 Test Coverage Map anchor (graph-ux-journeys D3).
// ---------------------------------------------------------------------------
describe('graph-ux-journeys D3 contract', () => {
  it('BP-MANUAL-SUPPORT-HANDOFF-AC-001 Manual support cannot bypass tenant, money or custody', async () => {
    const prisma = {
      organizations: {
        findFirst: jest.fn(
          async ({ where }: { where: { id?: string; tenant_id?: string } }) =>
            where.tenant_id === 't1' &&
            ['school-a', 'school-b'].includes(where.id ?? '')
              ? { id: where.id }
              : null,
        ),
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'school-a' }, { id: 'school-b' }]),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: 'school-a' }]),
      },
    } as never;

    // The support actor's leaf is server-derived, never caller-selected.
    const actorLeaf = await resolveActorCapabilityOrganizationId(
      prisma,
      't1',
      'support-a',
      ['admin'],
    );
    expect(actorLeaf).toBe('school-a');
    // A sibling school in the same tenant is refused ...
    await expect(
      assertOrganizationInTenant(prisma, 't1', 'school-b', 'support-a', [
        'admin',
      ]),
    ).rejects.toThrow(ForbiddenException);
    // ... and another tenant's school is non-disclosing not-found.
    await expect(
      assertOrganizationInTenant(prisma, 't1', 'school-x', 'support-a', [
        'admin',
      ]),
    ).rejects.toThrow(NotFoundException);

    expect(
      decideHandoffCreate({
        actorGrantedOrganizationId: actorLeaf,
        requestedOrganizationId: 'school-b',
        requestedEffects: [],
      }),
    ).toEqual({ ok: false, refusal: 'cross_scope' });
    expect(
      decideHandoffCreate({
        actorGrantedOrganizationId: null,
        requestedOrganizationId: 'school-a',
        requestedEffects: [],
      }),
    ).toEqual({ ok: false, refusal: 'actor_not_verified' });
    for (const effect of ['post_money', 'create_approval', 'write_custody']) {
      expect(
        decideHandoffCreate({
          actorGrantedOrganizationId: actorLeaf,
          requestedOrganizationId: actorLeaf,
          requestedEffects: [effect],
        }),
      ).toEqual({ ok: false, refusal: 'forbidden_effect' });
    }
    expect(
      decideHandoffCreate({
        actorGrantedOrganizationId: actorLeaf,
        requestedOrganizationId: actorLeaf,
        requestedEffects: [],
      }),
    ).toEqual({ ok: true });
    expect(decideReconcile('IN_PROGRESS', 3, 2)).toEqual({
      ok: false,
      refusal: 'version_conflict',
    });
    expect(decideReconcile('IN_PROGRESS', 3, 3)).toEqual({ ok: true });
    expect(unreconciledAgeSeconds('OPEN', 0, 120_000)).toBe(120);
    expect(unreconciledAgeSeconds('RECONCILED', 0, 120_000)).toBe(0);
  });
});
