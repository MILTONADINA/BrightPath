/**
 * US-17.4 (BP-EMPLOYMENT-IDENTITY-LINK-AC-001): two people sharing email, name,
 * phone and national id produce a possible-duplicate SIGNAL for a reviewer and
 * nothing else: no merge, account, payee, bank destination or hr_linkages row.
 * Signal payloads carry the opaque staff ids and attribute CLASS names only.
 */
import { NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  DUPLICATE_SCAN_MAX,
  EmploymentRelationshipsDuplicatesService,
} from './employment-relationships-duplicates.service';
import { EmploymentRelationshipsLinkageController } from './employment-relationships-linkage.controller';
import {
  EmploymentAdmissionGuard,
  EMPLOYMENT_OPERATION_KEY,
} from './employment-relationships-capability.guard';
import {
  EMPLOYMENT_CAPABILITIES,
  EMPLOYMENT_CAPABILITY_GRANTS,
  employmentCapabilityGranted,
} from '../common/capabilities/employment-relationships.capabilities';

const TENANT = '00000000-0000-4000-8000-000000000001';
const LEAF = '00000000-0000-4000-8000-0000000000aa';
const SIBLING_LEAF = '00000000-0000-4000-8000-0000000000bb';
const STAFF_A = '00000000-0000-4000-8000-00000000000a';
const STAFF_B = '00000000-0000-4000-8000-00000000000b';
const STAFF_C = '00000000-0000-4000-8000-00000000000c';
const leafScope = { tenantWide: false, organizationIds: [LEAF] };

// Values that must never appear in any response.
const EMAIL = 'Akua.Mensah@Example.org';
const NATIONAL_ID = 'GHA-7123-4567-0';
const PHONE = '+233 24 123 4567';

const twin = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  national_id: NATIONAL_ID,
  phone: PHONE,
  users: { email: EMAIL, first_name: 'Akua', last_name: 'Mensah', phone: null },
  ...over,
});

const WRITE_METHODS = [
  'create',
  'createMany',
  'update',
  'updateMany',
  'upsert',
  'delete',
  'deleteMany',
];

/** Prisma double that records every model access; any write call is captured. */
function makePrisma(staffRows: unknown[]) {
  const writes: string[] = [];
  const staffFindMany = jest
    .fn()
    .mockImplementation(({ take }: { take: number }) =>
      Promise.resolve(staffRows.slice(0, take)),
    );
  const linkageFindMany = jest.fn().mockResolvedValue([]);
  const model = (name: string, reads: Record<string, unknown>) =>
    new Proxy(reads, {
      get(target, prop: string) {
        if (prop in target) return target[prop];
        if (WRITE_METHODS.includes(prop)) {
          return jest.fn(() => {
            writes.push(`${name}.${prop}`);
            return Promise.resolve({});
          });
        }
        return undefined;
      },
    });
  const prisma = new Proxy(
    {
      staff: model('staff', { findMany: staffFindMany }),
      hr_linkages: model('hr_linkages', { findMany: linkageFindMany }),
    } as Record<string, unknown>,
    {
      get(target, prop: string) {
        if (prop in target) return target[prop];
        if (prop === '$transaction') {
          return jest.fn(() => {
            writes.push('$transaction');
            return Promise.resolve();
          });
        }
        // Any other model (public_users, payees, bank destinations, merges...).
        return model(prop, {});
      },
    },
  );
  return { prisma, writes, staffFindMany, linkageFindMany };
}

describe('US-17.4 possible-duplicate signals never merge or create records', () => {
  it('signals two staff matching on email, name, phone and national id by class only', async () => {
    const { prisma, writes } = makePrisma([
      twin(STAFF_A),
      // Same person data, different order of name parts and formatting.
      twin(STAFF_B, {
        national_id: 'gha 7123 4567 0',
        phone: '233241234567',
        users: {
          email: ' akua.mensah@example.org ',
          first_name: 'MENSAH',
          last_name: 'akua',
          phone: null,
        },
      }),
    ]);
    const service = new EmploymentRelationshipsDuplicatesService(
      prisma as never,
    );
    const page = await service.possibleDuplicates(TENANT, leafScope, {
      organization_id: LEAF,
    });

    expect(page.data).toEqual([
      {
        left_name: expect.any(String),
        right_name: expect.any(String),
        left_staff_id: STAFF_A,
        right_staff_id: STAFF_B,
        matching_classes: ['email', 'name', 'phone', 'national_id'],
      },
    ]);
    // Feature 17, ruled 2027-01-01: each side is named for the reviewer. No
    // other matched value is sent.
    const body = JSON.stringify(page, (key, value: unknown) =>
      key === 'left_name' || key === 'right_name' ? undefined : value,
    ).toLowerCase();
    for (const value of [
      EMAIL,
      NATIONAL_ID,
      PHONE,
      'akua',
      'mensah',
      '7123',
      '4567',
    ]) {
      expect(body).not.toContain(value.toLowerCase());
    }
    // No merge, account, payee, bank destination or link was written anywhere.
    expect(writes).toEqual([]);
  });

  it('creates zero hr_linkages rows: the linkage list stays empty after a signal', async () => {
    const { prisma, writes, linkageFindMany } = makePrisma([
      twin(STAFF_A),
      twin(STAFF_B),
    ]);
    const service = new EmploymentRelationshipsDuplicatesService(
      prisma as never,
    );
    await service.possibleDuplicates(TENANT, leafScope, {
      organization_id: LEAF,
    });
    const links = await service.listLinkages(TENANT, leafScope, {
      organization_id: LEAF,
    });
    expect(links.data).toEqual([]);
    expect(linkageFindMany).toHaveBeenCalledTimes(1);
    expect(writes).toEqual([]);
  });

  it('emits no signal for records that share nothing', async () => {
    const { prisma } = makePrisma([
      twin(STAFF_A),
      twin(STAFF_C, {
        national_id: null,
        phone: '+254 700 000 111',
        users: {
          email: 'other@example.org',
          first_name: 'Wanjiru',
          last_name: 'Kamau',
          phone: null,
        },
      }),
    ]);
    const service = new EmploymentRelationshipsDuplicatesService(
      prisma as never,
    );
    const page = await service.possibleDuplicates(TENANT, leafScope, {
      organization_id: LEAF,
    });
    expect(page.data).toEqual([]);
    expect(page.meta).toMatchObject({
      hasMore: false,
      nextCursor: null,
      truncated: false,
    });
  });

  it('predicates tenant_id, the requested leaf and the caller scope on the staff scan', async () => {
    const { prisma, staffFindMany } = makePrisma([
      twin(STAFF_A),
      twin(STAFF_B),
    ]);
    const service = new EmploymentRelationshipsDuplicatesService(
      prisma as never,
    );
    await service.possibleDuplicates(TENANT, leafScope, {
      organization_id: LEAF,
    });
    const where = staffFindMany.mock.calls[0][0].where;
    expect(where).toMatchObject({
      tenant_id: TENANT,
      deleted_at: null,
      users: { is: { tenant_id: TENANT } },
    });
    expect(JSON.stringify(where.AND)).toContain(LEAF);
    expect(JSON.stringify(where.AND)).toContain('"in"');
    expect(staffFindMany.mock.calls[0][0].take).toBeLessThanOrEqual(
      DUPLICATE_SCAN_MAX + 1,
    );
  });

  it('refuses a sibling-leaf request with the uniform not-found and reads nothing', async () => {
    const { prisma, staffFindMany, linkageFindMany } = makePrisma([
      twin(STAFF_A),
      twin(STAFF_B),
    ]);
    const service = new EmploymentRelationshipsDuplicatesService(
      prisma as never,
    );
    await expect(
      service.possibleDuplicates(TENANT, leafScope, {
        organization_id: SIBLING_LEAF,
      }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      service.listLinkages(TENANT, leafScope, {
        organization_id: SIBLING_LEAF,
      }),
    ).rejects.toMatchObject({ status: 404 });
    expect(staffFindMany).not.toHaveBeenCalled();
    expect(linkageFindMany).not.toHaveBeenCalled();
  });

  it('pages signals by an opaque id-pair cursor, at most the requested limit', async () => {
    const ids = [STAFF_A, STAFF_B, STAFF_C];
    const { prisma } = makePrisma(ids.map((id) => twin(id)));
    const service = new EmploymentRelationshipsDuplicatesService(
      prisma as never,
    );
    const first = await service.possibleDuplicates(TENANT, leafScope, {
      organization_id: LEAF,
      limit: 2,
    });
    expect(first.data).toHaveLength(2);
    expect(first.meta).toMatchObject({
      limit: 2,
      hasMore: true,
      nextCursor: `${STAFF_A}:${STAFF_C}`,
    });
    const second = await service.possibleDuplicates(TENANT, leafScope, {
      organization_id: LEAF,
      limit: 2,
      cursor: first.meta.nextCursor ?? undefined,
    });
    expect(second.data).toEqual([
      expect.objectContaining({
        left_staff_id: STAFF_B,
        right_staff_id: STAFF_C,
      }),
    ]);
    expect(second.meta.hasMore).toBe(false);
  });

  it('is disabled in a restricted runtime and no role holds the read capability', () => {
    expect(EMPLOYMENT_CAPABILITY_GRANTS.size).toBe(0);
    expect(
      employmentCapabilityGranted(EMPLOYMENT_CAPABILITIES.LINKAGE_READ, [
        'admin',
        'super_admin',
        'principal',
      ]),
    ).toBe(false);

    const reflector = new Reflector();
    const guard = new EmploymentAdmissionGuard(reflector);
    guard.restricted = () => true;
    for (const handler of [
      EmploymentRelationshipsLinkageController.prototype.possibleDuplicates,
      EmploymentRelationshipsLinkageController.prototype.listLinkages,
    ]) {
      expect(reflector.get(EMPLOYMENT_OPERATION_KEY, handler)).toBeDefined();
      const context = { getHandler: () => handler } as never;
      let thrown: unknown;
      try {
        guard.canActivate(context);
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toBeInstanceOf(NotFoundException);
      expect((thrown as NotFoundException).getResponse()).toMatchObject({
        code: 'RELEASE.OPERATION.DISABLED',
      });
    }
  });
});
