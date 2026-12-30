/**
 * C12 / AZ-036 (H1) and AZ-050 (H2, household part): linking a learner into a
 * fee household is decided by the real Prisma `where` the service builds,
 * evaluated here against in-memory rows. A school-B learner and a withdrawn
 * learner must answer exactly like a missing one, and no link is written.
 */
import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { MiscHouseholdStudentsService } from './misc-household-students.service';
import { asPrisma, matches, type Row } from '../common/testing/in-memory-where';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL_A = '22222222-2222-4222-8222-22222222222a';
const SCHOOL_B = '22222222-2222-4222-8222-22222222222b';
const HOUSEHOLD = '44444444-4444-4444-8444-444444444444';
const LEARNER_A = '33333333-3333-4333-8333-33333333333a';
const LEARNER_B = '33333333-3333-4333-8333-33333333333b';
const WITHDRAWN = '33333333-3333-4333-8333-33333333333d';
const MISSING = '33333333-3333-4333-8333-333333333399';
const ACTOR = '55555555-5555-4555-8555-555555555555';

const SCHOOL_A_FINANCE: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [SCHOOL_A],
};
const TENANT_FINANCE: ActorOrganizationScope = {
  tenantWide: true,
  organizationIds: [],
};

function fixture() {
  const students: Row[] = [
    { id: LEARNER_A, tenant_id: TENANT, organization_id: SCHOOL_A },
    { id: LEARNER_B, tenant_id: TENANT, organization_id: SCHOOL_B },
    {
      id: WITHDRAWN,
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      deleted_at: new Date('2026-06-01T00:00:00.000Z'),
    },
  ];
  const links: Row[] = [];
  const tx = {
    students: {
      findFirst: ({ where }: { where: Row }) =>
        Promise.resolve(students.find((row) => matches(row, where)) ?? null),
    },
    household_students: {
      findFirst: ({ where }: { where: Row }) =>
        Promise.resolve(links.find((row) => matches(row, where)) ?? null),
      create: ({ data }: { data: Row }) => {
        const row = { id: `link-${links.length + 1}`, ...data };
        links.push(row);
        return Promise.resolve(row);
      },
    },
    // The household lock and the participating-school read are raw SQL; the
    // household exists in the tenant and starts with no members.
    $queryRaw: (query: Prisma.Sql) =>
      Promise.resolve(
        query.sql.includes('FOR UPDATE') ? [{ id: HOUSEHOLD }] : [],
      ),
  };
  const prisma = {
    ...tx,
    profiles: {
      findUnique: () => Promise.resolve({ tenant_id: TENANT }),
    },
    $transaction: (operation: (client: unknown) => Promise<unknown>) =>
      operation(tx),
  };
  return {
    links,
    service: new MiscHouseholdStudentsService(asPrisma(prisma)),
  };
}

async function refusal(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => {
      throw new Error('expected a refusal');
    },
    (error: unknown) => error,
  );
}

describe('MiscHouseholdStudentsService cross-school boundary (C12)', () => {
  it('AZ-036: school-A finance links its own learner', async () => {
    const { service, links } = fixture();
    await service.linkStudent(ACTOR, HOUSEHOLD, LEARNER_A, SCHOOL_A_FINANCE);
    expect(links).toHaveLength(1);
  });

  it('AZ-036: school-A finance cannot link a school-B learner, and the refusal equals a missing learner', async () => {
    const { service, links } = fixture();
    const foreign = await refusal(
      service.linkStudent(ACTOR, HOUSEHOLD, LEARNER_B, SCHOOL_A_FINANCE),
    );
    const missing = await refusal(
      service.linkStudent(ACTOR, HOUSEHOLD, MISSING, SCHOOL_A_FINANCE),
    );
    expect(missing).toBeInstanceOf(NotFoundException);
    expect(foreign).toBeInstanceOf(NotFoundException);
    expect((foreign as NotFoundException).getResponse()).toEqual(
      (missing as NotFoundException).getResponse(),
    );
    expect(links).toHaveLength(0);
  });

  it('AZ-036: tenant-wide finance still links a learner of any school', async () => {
    const { service, links } = fixture();
    await service.linkStudent(ACTOR, HOUSEHOLD, LEARNER_B, TENANT_FINANCE);
    expect(links).toHaveLength(1);
  });

  it('AZ-050: a withdrawn learner cannot be linked into a household', async () => {
    const { service, links } = fixture();
    const error = await refusal(
      service.linkStudent(ACTOR, HOUSEHOLD, WITHDRAWN, TENANT_FINANCE),
    );
    expect(error).toBeInstanceOf(NotFoundException);
    expect(links).toHaveLength(0);
  });
});
