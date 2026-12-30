import { NotFoundException } from '@nestjs/common';
import {
  createAuthorityPrisma,
  matches,
  serializationFailure,
  statusOf,
} from './organization-authority.spec-fixture';

describe('organization authority fixture predicates', () => {
  it('matches null, dates, comparisons, OR and AND', () => {
    const day = new Date('2026-01-01T00:00:00Z');
    expect(matches({ a: null }, { a: null })).toBe(true);
    expect(matches({ a: 1 }, { a: null })).toBe(false);
    expect(matches({ a: day }, { a: new Date('2026-01-01T00:00:00Z') })).toBe(
      true,
    );
    expect(matches({ a: day }, { a: new Date('2026-01-02T00:00:00Z') })).toBe(
      false,
    );
    expect(matches({ a: 1 }, { a: { not: null } })).toBe(true);
    expect(matches({ a: null }, { a: { not: null } })).toBe(false);
    expect(matches({ a: 1 }, { a: { not: 2 } })).toBe(true);
    expect(matches({ a: 1 }, { a: { not: 1 } })).toBe(false);
    expect(matches({ a: 1 }, { a: { in: [1, 2] } })).toBe(true);
    expect(matches({ a: 3 }, { a: { in: [1] } })).toBe(false);
    expect(matches({ a: 5 }, { a: { gt: 3 } })).toBe(true);
    expect(matches({ a: null }, { a: { gt: 3 } })).toBe(false);
    expect(matches({ a: 1 }, { a: { lt: 3 } })).toBe(true);
    expect(matches({ a: 1 }, { a: { lte: 1 } })).toBe(true);
    expect(matches({ a: 2 }, { a: { lte: 1 } })).toBe(false);
    expect(matches({ a: 1 }, { OR: [{ a: 2 }, { a: 1 }] })).toBe(true);
    expect(matches({ a: 1 }, { AND: [{ a: 1 }] })).toBe(true);
    expect(matches({ a: 1 }, { a: undefined })).toBe(true);
  });

  it('orders, distincts, creates and updates rows', async () => {
    const prisma = createAuthorityPrisma();
    const page = await prisma.organizations.findMany({
      orderBy: { id: 'asc' },
      distinct: ['type'],
      take: 2,
      select: { id: true, missing: true },
    });
    expect(page.length).toBeLessThanOrEqual(2);
    const created = await prisma.audit_logs.createMany({
      data: [{ action: 'a' }, { action: 'b' }],
    });
    expect(created.count).toBe(2);
    const updated = await prisma.audit_logs.updateMany({
      where: { action: 'a' },
      data: { action: 'c' },
    });
    expect(updated.count).toBe(1);
    const one = await prisma.organizations.findFirst({
      where: { type: 'school' },
      select: { id: true },
    });
    expect(one.id).toEqual(expect.any(String));
  });

  it('reports thrown and resolved statuses', async () => {
    expect(serializationFailure().code).toBe('P2034');
    await expect(statusOf(Promise.resolve(1))).resolves.toEqual({
      status: 200,
    });
    const missing = await statusOf(
      Promise.reject(new NotFoundException({ code: 'NO_SUCH' })),
    );
    expect(missing).toEqual({ status: 404, code: 'NO_SUCH' });
    await expect(
      statusOf(Promise.reject(new Error('x'))),
    ).resolves.toMatchObject({ status: 500 });
  });
});
