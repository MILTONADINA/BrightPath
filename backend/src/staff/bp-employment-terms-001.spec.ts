import { EmploymentRelationshipsTermsService } from './employment-relationships-terms.service';
import type { EmploymentRelationshipsCreateDto } from './dto/employment-relationships.dto';

const TENANT = '00000000-0000-4000-8000-000000000001';
const LEAF_A = '00000000-0000-4000-8000-0000000000aa';
const LEAF_B = '00000000-0000-4000-8000-0000000000bb';
const STAFF = '00000000-0000-4000-8000-000000000010';
const ACTOR = '00000000-0000-4000-8000-000000000020';
const EMP = '00000000-0000-4000-8000-000000000030';

function makeTx() {
  return {
    staff: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: STAFF, organization_id: LEAF_A }),
    },
    hr_employments: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: EMP, current_version_id: null, ...data }),
        ),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    hr_employment_versions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: `v${data.version}`, ...data }),
        ),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    user_roles: {
      create: jest.fn(),
      createMany: jest.fn(),
      deleteMany: jest.fn(),
    },
  };
}

function makeService(tx: ReturnType<typeof makeTx>) {
  const prisma = {
    $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
  };
  return new EmploymentRelationshipsTermsService(prisma as never);
}

const scopeA = { tenantWide: false, organizationIds: [LEAF_A] };

const dto = (
  over: Partial<EmploymentRelationshipsCreateDto> = {},
): EmploymentRelationshipsCreateDto => ({
  intent_id: '00000000-0000-4000-8000-000000000099',
  staff_id: STAFF,
  organization_id: LEAF_A,
  effective_from: '2027-01-01',
  proof_class: 'paper_held_by_school',
  proof_issuer: 'School office',
  proof_date: '2026-12-01',
  ...over,
});

describe('BP-EMPLOYMENT-TERMS-001 employment relationships retain scoped effective terms', () => {
  it('creates the relationship, version 1 and an audit fact at the exact tenant and leaf', async () => {
    const tx = makeTx();
    const result = await makeService(tx).create(TENANT, scopeA, dto(), ACTOR);
    expect(tx.staff.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: STAFF,
          tenant_id: TENANT,
          organization_id: LEAF_A,
        }),
      }),
    );
    expect(tx.hr_employments.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      organization_id: LEAF_A,
      staff_id: STAFF,
      current_version: 1,
    });
    expect(
      tx.hr_employment_versions.create.mock.calls[0][0].data,
    ).toMatchObject({
      version: 1,
      proof_class: 'paper_held_by_school',
      prior_version_id: null,
      actor_id: ACTOR,
    });
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ access_granted: false });
  });

  it('refuses a wrong-school reference with the uniform not-found and writes nothing', async () => {
    const tx = makeTx();
    await expect(
      makeService(tx).create(
        TENANT,
        scopeA,
        dto({ organization_id: LEAF_B }),
        ACTOR,
      ),
    ).rejects.toMatchObject({ status: 404 });
    expect(tx.hr_employments.create).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('refuses an overlapping active employment and leaves the prior one unchanged', async () => {
    const tx = makeTx();
    tx.hr_employments.findMany.mockResolvedValue([
      { effective_from: new Date('2026-01-01T00:00:00Z'), effective_to: null },
    ]);
    await expect(
      makeService(tx).create(TENANT, scopeA, dto(), ACTOR),
    ).rejects.toMatchObject({ status: 409 });
    expect(tx.hr_employments.create).not.toHaveBeenCalled();
    expect(tx.hr_employments.updateMany).not.toHaveBeenCalled();
  });

  it('appends a version with compare-and-set and refuses a stale expected version', async () => {
    const tx = makeTx();
    tx.hr_employments.findFirst.mockResolvedValue({
      id: EMP,
      tenant_id: TENANT,
      organization_id: LEAF_A,
      staff_id: STAFF,
      current_version: 2,
      current_version_id: 'v2',
    });
    const service = makeService(tx);
    const base = {
      intent_id: '00000000-0000-4000-8000-000000000098',
      effective_from: '2027-06-01',
      reason: 'Contract renewed',
      proof_class: 'paper_held_by_school' as const,
      proof_issuer: 'School office',
      proof_date: '2027-05-01',
    };
    await expect(
      service.addVersion(
        TENANT,
        scopeA,
        EMP,
        { ...base, expected_version: 1 },
        ACTOR,
      ),
    ).rejects.toMatchObject({ status: 409 });
    expect(tx.hr_employment_versions.create).not.toHaveBeenCalled();

    const version = await service.addVersion(
      TENANT,
      scopeA,
      EMP,
      { ...base, expected_version: 2 },
      ACTOR,
    );
    expect(version).toMatchObject({
      version: 3,
      prior_version_id: 'v2',
      reason: 'Contract renewed',
    });
    expect(tx.hr_employments.updateMany.mock.calls[0][0].where).toMatchObject({
      id: EMP,
      tenant_id: TENANT,
      organization_id: LEAF_A,
      current_version: 2,
    });
  });

  it('replays the same intent and refuses its reuse for a different request', async () => {
    const tx = makeTx();
    tx.hr_employments.findFirst.mockResolvedValue({
      id: EMP,
      staff_id: STAFF,
      organization_id: LEAF_A,
    });
    const service = makeService(tx);
    await expect(
      service.create(TENANT, scopeA, dto(), ACTOR),
    ).resolves.toMatchObject({ employment: { id: EMP } });
    await expect(
      service.create(
        TENANT,
        scopeA,
        dto({ staff_id: '00000000-0000-4000-8000-000000000011' }),
        ACTOR,
      ),
    ).rejects.toMatchObject({ status: 409 });
    expect(tx.hr_employments.create).not.toHaveBeenCalled();
  });
});
