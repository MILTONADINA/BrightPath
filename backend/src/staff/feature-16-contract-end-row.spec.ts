import { UnprocessableEntityException } from '@nestjs/common';
import { EmploymentTransitionService } from './employment-transition.service';
import { CreateEmploymentTransitionDto } from './dto/employment-transition.dto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const STAFF = '33333333-3333-4333-8333-333333333333';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const EMPLOYMENT = '88888888-8888-4888-8888-888888888888';
const SCOPE: ActorOrganizationScope = { tenantWide: true, organizationIds: [] };
const END = '2026-12-31';

function dto() {
  return Object.assign(new CreateEmploymentTransitionDto(), {
    transition_type: 'contract_end',
    intent_id: '66666666-6666-4666-8666-666666666666',
    effective_date: END,
    jurisdiction: 'KE',
    evidence_ref: 'hr-file-ref-1',
    verified_intent: true,
  });
}

function build(terms: { employment: boolean; versionEnd?: string | null }) {
  const tx = {
    staff: {
      findFirst: jest.fn().mockResolvedValue({
        id: STAFF,
        organization_id: ORG,
        contract_end_date: new Date(`${END}T00:00:00.000Z`),
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    hr_employments: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          terms.employment
            ? { id: EMPLOYMENT, current_version: 2, effective_to: null }
            : null,
        ),
    },
    hr_employment_versions: {
      findFirst: jest.fn().mockResolvedValue({
        effective_to:
          terms.versionEnd == null
            ? null
            : new Date(`${terms.versionEnd}T00:00:00.000Z`),
      }),
    },
    employment_transitions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'fact-1', ...data }),
        ),
    },
    employment_policy_versions: {
      findFirst: jest.fn().mockResolvedValue({ id: 'policy-1', rules: {} }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma: any = {
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  const fence = { fromTransition: jest.fn().mockResolvedValue(null) };
  return {
    service: new EmploymentTransitionService(prisma, fence as any),
    tx,
    fence,
  };
}

async function refusalCode(p: Promise<unknown>): Promise<string> {
  const error = await p.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(UnprocessableEntityException);
  return (
    (error as UnprocessableEntityException).getResponse() as { code: string }
  ).code;
}

describe('feature 16 contract end row', () => {
  it('feature 16 BP-EMPLOYMENT-CONTRACT-END-001 FR-004 NOT_PROVEN (dispute and required notice have no bound record to check against): a renewal or open-ended current version of the bound employment terms refuses the contract end before any write, terms ending on the date record it, and a staff row with no active employment keeps the contract end date gate', async () => {
    const renewed = build({ employment: true, versionEnd: '2027-12-31' });
    expect(
      await refusalCode(
        renewed.service.record(STAFF, TENANT, SCOPE, dto(), ACTOR),
      ),
    ).toBe('CONTRACT_RENEWED_OR_TERMS_DIFFER');
    expect(renewed.tx.employment_transitions.create).not.toHaveBeenCalled();
    expect(renewed.tx.staff.updateMany).not.toHaveBeenCalled();
    expect(renewed.fence.fromTransition).not.toHaveBeenCalled();
    // The bound terms are read in scope, from the current version.
    expect(renewed.tx.hr_employments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: ORG,
          staff_id: STAFF,
          status: 'active',
        },
      }),
    );
    expect(renewed.tx.hr_employment_versions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: ORG,
          employment_id: EMPLOYMENT,
          version: 2,
        },
      }),
    );

    const openEnded = build({ employment: true, versionEnd: null });
    expect(
      await refusalCode(
        openEnded.service.record(STAFF, TENANT, SCOPE, dto(), ACTOR),
      ),
    ).toBe('CONTRACT_RENEWED_OR_TERMS_DIFFER');

    const ending = build({ employment: true, versionEnd: END });
    await ending.service.record(STAFF, TENANT, SCOPE, dto(), ACTOR);
    expect(ending.tx.employment_transitions.create).toHaveBeenCalledTimes(1);
    expect(ending.tx.staff.updateMany.mock.calls[0][0].data).toMatchObject({
      termination_reason: 'contract_end',
    });

    const unbound = build({ employment: false });
    await unbound.service.record(STAFF, TENANT, SCOPE, dto(), ACTOR);
    expect(unbound.tx.employment_transitions.create).toHaveBeenCalledTimes(1);
    expect(unbound.tx.hr_employment_versions.findFirst).not.toHaveBeenCalled();
  });

  it('feature 16 FR-004 reads no employment terms for other exit types', async () => {
    const other = build({ employment: true, versionEnd: '2027-12-31' });
    await other.service.record(
      STAFF,
      TENANT,
      SCOPE,
      Object.assign(dto(), { transition_type: 'resignation' }),
      ACTOR,
    );
    expect(other.tx.hr_employments.findFirst).not.toHaveBeenCalled();
    expect(other.tx.employment_transitions.create).toHaveBeenCalledTimes(1);
  });
});
