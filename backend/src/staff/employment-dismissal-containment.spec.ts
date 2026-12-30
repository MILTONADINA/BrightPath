import { UnprocessableEntityException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  assertEmploymentTransitionAllowed,
  type EmploymentTransitionGateInput,
  type EmploymentTransitionType,
} from './employment-transition.rules';
import { EmploymentTransitionService } from './employment-transition.service';
import { CreateEmploymentTransitionDto } from './dto/employment-transition.dto';
import { ActorOrganizationScope } from '../common/organization-scope.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const STAFF = '33333333-3333-4333-8333-333333333333';
const INTENT = '77777777-7777-4777-8777-777777777777';
const POLICY_ID = '00000000-0000-4000-8000-000000000001';
const TENANT_SCOPE: ActorOrganizationScope = {
  tenantWide: true,
  organizationIds: [],
};

// A dismissal request is refused even when every gate that could be satisfied is
// satisfied: a policy exists, a verified intent and a verifying second person are
// present, and the staff row carries a contract date. The string-typed variable keeps
// the non-admitted kind out of the union without a type assertion to a wider type.
const DISMISSAL: string = 'dismissal';
const DISMISSAL_TYPE = DISMISSAL as EmploymentTransitionType;

function gateInput(
  over: Partial<EmploymentTransitionGateInput> = {},
): EmploymentTransitionGateInput {
  return {
    transitionType: DISMISSAL_TYPE,
    effectiveDate: '2026-12-31',
    verifiedIntent: true,
    recordedBy: 'actor-1',
    verifiedBy: 'actor-2',
    staff: { contract_end_date: new Date('2026-12-31T00:00:00.000Z') },
    policy: { id: POLICY_ID, rules: {} },
    ...over,
  };
}

function codeOf(fn: () => void): string {
  try {
    fn();
  } catch (error) {
    if (error instanceof UnprocessableEntityException) {
      return (error.getResponse() as { code: string }).code;
    }
    throw error;
  }
  return 'ALLOWED';
}

function dismissalDto(over: Record<string, unknown> = {}) {
  return plainToInstance(CreateEmploymentTransitionDto, {
    transition_type: DISMISSAL,
    intent_id: INTENT,
    effective_date: '2026-12-31',
    jurisdiction: 'ZA',
    verified_intent: true,
    evidence_ref: 'evidence-ref-1',
    ...over,
  });
}

describe('FR-007 dismissal is not an exit this build admits', () => {
  it('refuses a dismissal in the rules layer even with every other gate satisfied', () => {
    expect(codeOf(() => assertEmploymentTransitionAllowed(gateInput()))).toBe(
      'EMPLOYMENT_TRANSITION_NOT_ADMITTED',
    );
  });

  it('refuses a dismissal with a conduct-style basis: a verified intent flag is not a decision', () => {
    // A verified intent is the resignation/retirement gate only; it cannot stand in for
    // a finding, decision, response or appeal (FR-007, FR-006).
    expect(
      codeOf(() =>
        assertEmploymentTransitionAllowed(
          gateInput({ verifiedIntent: true, verifiedBy: null }),
        ),
      ),
    ).toBe('EMPLOYMENT_TRANSITION_NOT_ADMITTED');
  });

  it('rejects a dismissal transition_type at the request validation boundary', async () => {
    const errors = await validate(dismissalDto());
    const fields = errors.map((error) => error.property);
    expect(fields).toContain('transition_type');
  });

  it('never reaches a write when a dismissal is submitted to the service', async () => {
    const tx = {
      staff: {
        findFirst: jest.fn().mockResolvedValue({
          id: STAFF,
          organization_id: ORG,
          contract_end_date: new Date('2026-12-31T00:00:00.000Z'),
        }),
        updateMany: jest.fn(),
      },
      employment_transitions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      employment_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({ id: POLICY_ID, rules: {} }),
      },
      audit_logs: { create: jest.fn() },
    };
    const prisma: any = {
      $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
    };
    const fence = { fromTransition: jest.fn().mockResolvedValue(null) };
    const service = new EmploymentTransitionService(prisma, fence);

    await expect(
      service.record(STAFF, TENANT, TENANT_SCOPE, dismissalDto(), 'actor-1'),
    ).rejects.toMatchObject({
      response: { code: 'EMPLOYMENT_TRANSITION_NOT_ADMITTED' },
    });
    expect(tx.employment_transitions.create).not.toHaveBeenCalled();
    expect(tx.staff.updateMany).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
    // A refused exit never reaches the access fence (FR-008).
    expect(fence.fromTransition).not.toHaveBeenCalled();
  });
});
