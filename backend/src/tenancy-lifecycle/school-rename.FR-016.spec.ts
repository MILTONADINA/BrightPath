/**
 * Feature 36 FR-016 (BP-SCHOOL-RENAME-001, BP-SCHOOL-RENAME-AC-001): a rename
 * appends a display-name version without changing tenant, group or school
 * identity or any reference; a duplicate replay returns the same version; a
 * label grants no access.
 */
import { ForbiddenException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { SchoolRenameService } from './school-rename.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const LEAF = '55555555-5555-4555-8555-555555555555';
const SIBLING = '66666666-6666-4666-8666-666666666666';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const leafScope = { tenantWide: false, organizationIds: [LEAF] };

function makeDb() {
  const versions: any[] = [];
  const orgWrites: any[] = [];
  const schoolWrites: any[] = [];
  const audits: any[] = [];
  const tx: any = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'owner' }]),
    organizations: {
      findFirst: jest.fn(({ where }) =>
        Promise.resolve(
          where.tenant_id === TENANT && [LEAF, SIBLING].includes(where.id)
            ? { id: where.id, name: 'Old Name' }
            : null,
        ),
      ),
      updateMany: jest.fn((args) => {
        orgWrites.push(args);
        return Promise.resolve({ count: 1 });
      }),
    },
    schools: {
      count: jest.fn().mockResolvedValue(1),
      updateMany: jest.fn((args) => {
        schoolWrites.push(args);
        return Promise.resolve({ count: 1 });
      }),
    },
    school_name_versions: {
      findUnique: jest.fn(({ where }) =>
        Promise.resolve(
          versions.find(
            (v) => v.intent_id === where.tenant_id_intent_id.intent_id,
          ) ?? null,
        ),
      ),
      findFirst: jest.fn(({ where }) => {
        const rows = versions
          .filter((v) => v.organization_id === where.organization_id)
          .sort((a, b) => b.version - a.version);
        return Promise.resolve(rows[0] ?? null);
      }),
      create: jest.fn(({ data }) => {
        const row = { id: `v${versions.length + 1}`, ...data };
        versions.push(row);
        return Promise.resolve(row);
      }),
    },
    audit_logs: {
      create: jest.fn(({ data }) => {
        audits.push(data);
        return Promise.resolve(data);
      }),
    },
  };
  return {
    tx,
    prisma: { $transaction: (fn: any) => fn(tx) } as any,
    versions,
    orgWrites,
    schoolWrites,
    audits,
  };
}

const dto = (over: Record<string, unknown> = {}) => ({
  display_name: 'New Name',
  base_version: 0,
  intent_id: 'rename-1',
  ...over,
});

describe('FR-016 school rename appends a display-name version', () => {
  it('BP-SCHOOL-RENAME-001 FR-016: appends version 1 and mirrors only the label, never identity or references', async () => {
    const db = makeDb();
    const v = await new SchoolRenameService(db.prisma).rename(
      TENANT,
      LEAF,
      ACTOR,
      leafScope,
      dto(),
    );
    expect(v).toMatchObject({
      version: 1,
      display_name: 'New Name',
      previous_name: 'Old Name',
      organization_id: LEAF,
    });
    expect(db.orgWrites[0]).toEqual({
      where: { id: LEAF, tenant_id: TENANT, type: 'school' },
      data: { name: 'New Name', updated_at: expect.any(Date) },
    });
    expect(Object.keys(db.schoolWrites[0].data).sort()).toEqual([
      'name',
      'updated_at',
    ]);
    expect(db.schoolWrites[0].where).toEqual({
      organization_id: LEAF,
      tenant_id: TENANT,
    });
    expect(db.audits[0]).toMatchObject({
      action: 'SCHOOL_RENAME',
      resource_id: LEAF,
    });
  });

  it('BP-SCHOOL-RENAME-001 FR-016: a duplicate replay returns the same version and writes nothing new', async () => {
    const db = makeDb();
    const svc = new SchoolRenameService(db.prisma);
    const first = await svc.rename(TENANT, LEAF, ACTOR, leafScope, dto());
    const again = await svc.rename(TENANT, LEAF, ACTOR, leafScope, dto());
    expect(again.id).toBe(first.id);
    expect(db.versions).toHaveLength(1);
    expect(db.orgWrites).toHaveLength(1);
  });

  it('BP-SCHOOL-RENAME-001 FR-016: the same intent with a different name is refused', async () => {
    const db = makeDb();
    const svc = new SchoolRenameService(db.prisma);
    await svc.rename(TENANT, LEAF, ACTOR, leafScope, dto());
    await expect(
      svc.rename(
        TENANT,
        LEAF,
        ACTOR,
        leafScope,
        dto({ display_name: 'Other' }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.LIFECYCLE_INTENT_CONFLICT });
  });

  it('BP-SCHOOL-RENAME-001 FR-016: a stale base_version is refused with the current version', async () => {
    const db = makeDb();
    const svc = new SchoolRenameService(db.prisma);
    await svc.rename(TENANT, LEAF, ACTOR, leafScope, dto());
    await expect(
      svc.rename(
        TENANT,
        LEAF,
        ACTOR,
        leafScope,
        dto({ intent_id: 'rename-2', display_name: 'X' }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.SCHOOL_NAME_VERSION_CONFLICT,
      details: { current_version: 1 },
    });
    const v2 = await svc.rename(
      TENANT,
      LEAF,
      ACTOR,
      leafScope,
      dto({ intent_id: 'rename-3', display_name: 'X', base_version: 1 }),
    );
    expect(v2.version).toBe(2);
  });

  it('BP-SCHOOL-RENAME-001 FR-016: a sibling leaf outside the actor scope is refused; a label grants no access', async () => {
    const db = makeDb();
    await expect(
      new SchoolRenameService(db.prisma).rename(
        TENANT,
        SIBLING,
        ACTOR,
        leafScope,
        dto({ display_name: LEAF }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(db.versions).toHaveLength(0);
  });

  it('BP-SCHOOL-RENAME-001 FR-016: a school in another tenant is not found', async () => {
    const db = makeDb();
    await expect(
      new SchoolRenameService(db.prisma).rename(
        '99999999-9999-4999-8999-999999999999',
        LEAF,
        ACTOR,
        leafScope,
        dto(),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
  });
});
it('J033 refuses a lost owner after waiting without consuming the intent', async () => {
  const db = makeDb();
  db.tx.$queryRaw
    .mockResolvedValueOnce([{ id: ACTOR }])
    .mockResolvedValueOnce([{ id: 'record' }])
    .mockResolvedValueOnce([]);
  await expect(
    new SchoolRenameService(db.prisma).rename(
      TENANT,
      LEAF,
      ACTOR,
      leafScope,
      dto(),
    ),
  ).rejects.toMatchObject({
    provenNoEffect: true,
    code: ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED,
  });
  expect(db.tx.$queryRaw.mock.calls[1][0].sql).toContain('FOR UPDATE');
  expect(db.tx.$queryRaw.mock.calls[2][0].sql).toContain('clock_timestamp()');
  expect(db.versions).toHaveLength(0);
});

it('J033 rejects missing profiles before write and does not release uncertain writes', async () => {
  const db = makeDb();
  const send = () =>
    new SchoolRenameService(db.prisma).rename(
      TENANT,
      LEAF,
      ACTOR,
      leafScope,
      dto(),
    );
  db.tx.schools.count.mockResolvedValueOnce(0);
  await expect(send()).rejects.toMatchObject({
    provenNoEffect: true,
    code: ErrorCode.RESOURCE_NOT_FOUND,
  });
  expect(db.versions).toHaveLength(0);
  db.tx.schools.updateMany.mockResolvedValueOnce({ count: 0 });
  const failure = await send().catch((error: Error) => error);
  expect(failure).toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
  expect(failure).not.toHaveProperty('provenNoEffect');
  expect(db.audits).toHaveLength(0);
});
