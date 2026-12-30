import { EmploymentRelationshipsLinkageService } from './employment-relationships-linkage.service';
import type { EmploymentRelationshipsLinkageDto } from './dto/employment-relationships.dto';

const TENANT = '00000000-0000-4000-8000-000000000001';
const LEAF = '00000000-0000-4000-8000-0000000000aa';
const OTHER_LEAF = '00000000-0000-4000-8000-0000000000bb';
const STAFF = '00000000-0000-4000-8000-000000000010';
const ACTOR = '00000000-0000-4000-8000-000000000020';
const VERIFIER = '00000000-0000-4000-8000-000000000021';
const EMP = '00000000-0000-4000-8000-000000000030';
const scope = { tenantWide: false, organizationIds: [LEAF] };

function makeTx() {
  return {
    staff: { findFirst: jest.fn().mockResolvedValue({ id: STAFF }) },
    public_users: {
      findFirst: jest.fn().mockResolvedValue({ id: VERIFIER }),
      create: jest.fn(),
    },
    hr_employments: { findFirst: jest.fn().mockResolvedValue({ id: EMP }) },
    hr_linkages: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'l1', ...data }),
        ),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
}

function makeService(tx: ReturnType<typeof makeTx>) {
  const prisma = {
    $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
  };
  return new EmploymentRelationshipsLinkageService(prisma as never);
}

const dto = (
  over: Partial<EmploymentRelationshipsLinkageDto> = {},
): EmploymentRelationshipsLinkageDto => ({
  intent_id: '00000000-0000-4000-8000-000000000099',
  kind: 'person_employment',
  scope_kind: 'LEAF',
  organization_id: LEAF,
  left_ref: STAFF,
  right_ref: EMP,
  proof_ref: 'signed-offer-letter-ref',
  verified_by: VERIFIER,
  ...over,
});

describe('BP-EMPLOYMENT-IDENTITY-LINK-001 people, employment and accounts link only by explicit proof', () => {
  it('records a link only with its own proof and a verifier distinct from the requester', async () => {
    const tx = makeTx();
    const linkage = await makeService(tx).record(TENANT, scope, dto(), ACTOR);
    expect(linkage).toMatchObject({
      tenant_id: TENANT,
      organization_id: LEAF,
      proof_ref: 'signed-offer-letter-ref',
      requested_by: ACTOR,
      verified_by: VERIFIER,
    });
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
    // No account is ever created by linking.
    expect(tx.public_users.create).not.toHaveBeenCalled();
  });

  it('refuses a self-verified link with 422 and writes nothing', async () => {
    const tx = makeTx();
    await expect(
      makeService(tx).record(TENANT, scope, dto({ verified_by: ACTOR }), ACTOR),
    ).rejects.toMatchObject({ status: 422 });
    expect(tx.hr_linkages.create).not.toHaveBeenCalled();
  });

  it('refuses a payee link because no payroll family or payee record exists', async () => {
    const tx = makeTx();
    await expect(
      makeService(tx).record(
        TENANT,
        scope,
        dto({ kind: 'employment_payee' }),
        ACTOR,
      ),
    ).rejects.toMatchObject({ status: 422 });
    expect(tx.hr_linkages.create).not.toHaveBeenCalled();
  });

  it('refuses ends outside the tenant or leaf with the uniform not-found', async () => {
    const tx = makeTx();
    tx.hr_employments.findFirst.mockResolvedValue(null);
    await expect(
      makeService(tx).record(TENANT, scope, dto(), ACTOR),
    ).rejects.toMatchObject({ status: 404 });
    expect(tx.hr_employments.findFirst.mock.calls[0][0].where).toMatchObject({
      id: EMP,
      tenant_id: TENANT,
      organization_id: LEAF,
    });

    const tx2 = makeTx();
    await expect(
      makeService(tx2).record(
        TENANT,
        scope,
        dto({ organization_id: OTHER_LEAF }),
        ACTOR,
      ),
    ).rejects.toMatchObject({ status: 404 });
    expect(tx2.hr_linkages.create).not.toHaveBeenCalled();
  });

  it('requires tenant-wide authority for a tenant-scope link', async () => {
    const tx = makeTx();
    await expect(
      makeService(tx).record(
        TENANT,
        scope,
        dto({ scope_kind: 'TENANT', kind: 'person_account' }),
        ACTOR,
      ),
    ).rejects.toMatchObject({ status: 404 });
    expect(tx.hr_linkages.create).not.toHaveBeenCalled();
  });
});
