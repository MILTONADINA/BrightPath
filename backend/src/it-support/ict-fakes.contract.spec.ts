import { Prisma } from '@prisma/client';
import { createIctAdminFakePrisma } from './services/ict-admin.fake-prisma';
import {
  createFakeAudit,
  createFakeIctPrisma,
} from './devices/ict-devices.fake-prisma';

/**
 * The in-memory doubles stand in for database constraints in the ICT behaviour
 * specs; these checks pin the constraints they claim to enforce so a spec that
 * relies on them cannot pass against a silently weaker fake.
 */
describe('ICT admin fake prisma contract', () => {
  it('lists newest-id first with take/select and counts with in/not filters', async () => {
    const { prisma, seed } = createIctAdminFakePrisma();
    seed('ict_service_records', { id: 'a', tenant_id: 't', name: 'A' });
    seed('ict_service_records', { id: 'b', tenant_id: 't', name: 'B' });
    seed('ict_service_records', { id: 'c', tenant_id: 'u', name: 'C' });
    const page = await prisma.ict_service_records.findMany({
      where: { tenant_id: 't' },
      take: 1,
      select: { id: true },
    });
    expect(page).toEqual([{ id: 'b' }]);
    expect(await prisma.ict_service_records.findMany()).toHaveLength(3);
    expect(
      await prisma.ict_service_records.count({
        where: { id: { in: ['a', 'c'] } },
      }),
    ).toBe(2);
    expect(
      await prisma.ict_service_records.count({
        where: { tenant_id: { not: 't' } },
      }),
    ).toBe(1);
    expect(await prisma.ict_service_records.count()).toBe(3);
  });

  it('refuses a duplicate (tenant_id, intent_id) intent with P2002', async () => {
    const { prisma } = createIctAdminFakePrisma();
    await prisma.ict_admin_intents.create({
      data: { tenant_id: 't', intent_id: 'i1' },
    });
    await prisma.ict_admin_intents.create({
      data: { tenant_id: 'u', intent_id: 'i1' },
    });
    const err = await prisma.ict_admin_intents
      .create({ data: { tenant_id: 't', intent_id: 'i1' } })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    expect((err as Prisma.PrismaClientKnownRequestError).code).toBe('P2002');
  });

  it('enforces reviewer separation and rolls a failed transaction back', async () => {
    const { prisma, rowsOf } = createIctAdminFakePrisma();
    await expect(
      prisma.$transaction(async (tx) => {
        const t = tx as typeof prisma;
        await t.profiles.create({ data: { id: 'p1' } });
        await t.ict_integration_changes.create({
          data: { proposed_by: 'x', reviewed_by: 'x' },
        });
      }),
    ).rejects.toThrow('ict_integration_changes_reviewer_separation');
    expect(rowsOf('profiles')).toEqual([]);
    expect(rowsOf('ict_integration_changes')).toEqual([]);
    await expect(
      prisma.audit_logs.update({ where: { id: 'none' }, data: {} }),
    ).rejects.toThrow('audit_logs not found');
  });
});

describe('ICT device fake prisma contract', () => {
  it('honours OR/AND/in/notIn/gt filters, ordering and cursor paging', async () => {
    const { prisma } = createFakeIctPrisma();
    for (const [id, n] of [
      ['a', 1],
      ['b', 2],
      ['c', 3],
    ] as const) {
      await prisma.organizations.create({ data: { id, n } });
    }
    const m = prisma.organizations;
    expect(await m.count({ where: { OR: [{ id: 'a' }, { id: 'c' }] } })).toBe(
      2,
    );
    expect(
      await m.count({
        where: { AND: [{ n: { gt: 1 } }, { id: { notIn: ['b'] } }] },
      }),
    ).toBe(1);
    expect(await m.count({ where: { n: { lte: 2 } } })).toBe(0);
    const desc = await m.findMany({
      orderBy: { n: 'desc' },
      select: { id: true },
    });
    expect(desc).toEqual([{ id: 'c' }, { id: 'b' }, { id: 'a' }]);
    const after = await m.findMany({
      orderBy: [{ n: 'asc' }],
      cursor: { id: 'a' },
      skip: 1,
    });
    expect(after.map((r: { id: string }) => r.id)).toEqual(['b', 'c']);
    expect(await m.findMany({ cursor: { id: 'zz' } })).toEqual([]);
    await expect(m.findFirstOrThrow({ where: { id: 'zz' } })).rejects.toThrow(
      'NotFound',
    );
    await prisma.user_roles.create({ data: { user_id: 'u' } });
    expect(await prisma.user_roles.count({ where: {} })).toBe(1);
  });

  it('keeps custody events append-only and requires transactional audit', async () => {
    const { prisma } = createFakeIctPrisma();
    await expect(
      prisma.ict_device_custody_events.updateMany({ where: {}, data: {} }),
    ).rejects.toThrow('ict.device_custody_append_only');
    await expect(createFakeAudit().logAwait({})).rejects.toThrow(
      'device audit must be transactional',
    );
  });
});

describe('ICT spec helper codeOf', () => {
  it('reads the code from a DomainException, an HttpException body, or falls back to the message', async () => {
    const { ForbiddenException } = await import('@nestjs/common');
    const { codeOf, httpContext } =
      await import('./services/ict-admin.test-support');
    expect(await codeOf(Promise.resolve())).toBe('no-error');
    expect(
      await codeOf(Promise.reject(new ForbiddenException({ code: 'X.Y' }))),
    ).toBe('X.Y');
    expect(await codeOf(Promise.reject(new Error('boom')))).toBe('Error: boom');
    class C {
      h() {
        return 1;
      }
    }
    expect(httpContext(C, 'h', {}).getClass()).toBe(C);
  });
});
