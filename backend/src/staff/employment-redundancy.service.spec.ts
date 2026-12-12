import {
  BadRequestException,
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { EmploymentRedundancyService } from './employment-redundancy.service';
import { RecordRedundancyProposalDto } from './dto/employment-redundancy.dto';
import {
  REDUNDANCY_POLICY_KIND,
  REDUNDANCY_PROPOSAL_EFFECT,
} from './employment-redundancy.rules';
import { ActorOrganizationScope } from '../common/organization-scope.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const STAFF = '33333333-3333-4333-8333-333333333333';
const POLICY = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const INTENT = '77777777-7777-4777-8777-777777777777';
const SCOPE: ActorOrganizationScope = { tenantWide: true, organizationIds: [] };

function dto(over: Record<string, unknown> = {}) {
  return Object.assign(new RecordRedundancyProposalDto(), {
    intent_id: INTENT,
    jurisdiction: 'ZA',
    consultation_ref: 'consult-2026-01',
    evidence_version_ref: 'evidence-v4',
    employee_response_ref: 'response-3',
    reasons_ref: 'reasons-5',
    appeal_window_ref: 'appeal-window-14d',
    ...over,
  });
}

function build(opts: { policy?: unknown; replay?: unknown } = {}) {
  // Only the staff lookup, the policy read, the proposal and audit writes exist. Any
  // staff, transition, payroll or custody write would call a missing method and fail.
  const tx = {
    staff: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: STAFF, organization_id: ORG }),
    },
    employment_redundancy_proposals: {
      findFirst: jest.fn().mockResolvedValue(opts.replay ?? null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'proposal-1', ...data }),
        ),
    },
    employment_policy_versions: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.policy === undefined ? { id: POLICY } : opts.policy,
        ),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma: any = {
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  return { service: new EmploymentRedundancyService(prisma), tx };
}

describe('FR-012 redundancy is proposed only through a configured selection path', () => {
  it('refuses a proposal when no redundancy selection policy is configured (FR-022)', async () => {
    const { service, tx } = build({ policy: null });
    await expect(
      service.propose(STAFF, TENANT, SCOPE, dto(), ACTOR),
    ).rejects.toMatchObject({
      response: { code: 'EMPLOYMENT_POLICY_NOT_CONFIGURED' },
    });
    expect(tx.employment_redundancy_proposals.create).not.toHaveBeenCalled();
  });

  it('looks up the selection policy for this school and jurisdiction, not a transition kind', async () => {
    const { service, tx } = build();
    await service.propose(STAFF, TENANT, SCOPE, dto(), ACTOR);
    expect(
      tx.employment_policy_versions.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      jurisdiction: 'ZA',
      policy_kind: REDUNDANCY_POLICY_KIND,
    });
  });

  it('records a proposal bound to the policy version and all gates, with no decision or employment effect', async () => {
    const { service, tx } = build();
    const result = await service.propose(STAFF, TENANT, SCOPE, dto(), ACTOR);

    expect(
      tx.employment_redundancy_proposals.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      staff_id: STAFF,
      policy_version_id: POLICY,
      consultation_ref: 'consult-2026-01',
      evidence_version_ref: 'evidence-v4',
      employee_response_ref: 'response-3',
      reasons_ref: 'reasons-5',
      appeal_window_ref: 'appeal-window-14d',
      proposed_by: ACTOR,
    });
    expect(result.effect).toEqual(REDUNDANCY_PROPOSAL_EFFECT);
    expect(result.effect).toEqual({
      decisionCommitted: false,
      employmentEnded: false,
      payrollWrite: false,
    });
  });

  it('refuses a role label, cost estimate or model score as a basis for redundancy', async () => {
    const body = {
      intent_id: INTENT,
      jurisdiction: 'ZA',
      consultation_ref: 'c',
      evidence_version_ref: 'e',
      employee_response_ref: 'r',
      reasons_ref: 'rs',
      appeal_window_ref: 'a',
      role_label: 'deputy',
      cost_estimate: '120000.00',
      model_score: 0.91,
    };
    const errors = await validate(
      plainToInstance(RecordRedundancyProposalDto, body),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    const rejected = errors
      .filter((e) => e.constraints?.whitelistValidation !== undefined)
      .map((e) => e.property);
    expect(rejected.sort()).toEqual([
      'cost_estimate',
      'model_score',
      'role_label',
    ]);
  });

  it('requires every gate reference before a proposal can be recorded', async () => {
    for (const field of [
      'consultation_ref',
      'evidence_version_ref',
      'employee_response_ref',
      'reasons_ref',
      'appeal_window_ref',
    ]) {
      const errors = await validate(
        plainToInstance(RecordRedundancyProposalDto, {
          ...dto(),
          [field]: '',
        }),
      );
      expect(errors.map((e) => e.property)).toContain(field);
    }
  });

  it('replays the same intent to the same proposal and refuses reuse for different gates', async () => {
    const stored = {
      id: 'proposal-1',
      staff_id: STAFF,
      consultation_ref: 'consult-2026-01',
      evidence_version_ref: 'evidence-v4',
      employee_response_ref: 'response-3',
      reasons_ref: 'reasons-5',
      appeal_window_ref: 'appeal-window-14d',
    };
    const replay = build({ replay: stored });
    const same = await replay.service.propose(
      STAFF,
      TENANT,
      SCOPE,
      dto(),
      ACTOR,
    );
    expect(same.proposal).toBe(stored);
    expect(
      replay.tx.employment_redundancy_proposals.create,
    ).not.toHaveBeenCalled();

    const reuse = build({ replay: stored });
    await expect(
      reuse.service.propose(
        STAFF,
        TENANT,
        SCOPE,
        dto({ reasons_ref: 'reasons-other' }),
        ACTOR,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuses an unknown or out-of-scope staff member before reading any policy', async () => {
    const { service, tx } = build();
    tx.staff.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.propose(STAFF, TENANT, SCOPE, dto(), ACTOR),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.employment_policy_versions.findFirst).not.toHaveBeenCalled();
  });

  it('keeps the unconfigured refusal a 422 with no write', async () => {
    const { service } = build({ policy: null });
    await expect(
      service.propose(STAFF, TENANT, SCOPE, dto(), ACTOR),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });
});

describe('feature 16 redundancy row (US-16.3)', () => {
  it('feature 16 BP-EMPLOYMENT-REDUNDANCY-001 FR-012: redundancy is proposed only under a published selection policy with consultation, evidence, response, reasons and appeal references; a role label, cost estimate or model score is refused; and a proposal decides nothing, so a redundancy decision still needs its own gated human commit', async () => {
    // No selection policy: the path is disabled and writes nothing.
    const off = build({ policy: null });
    await expect(
      off.service.propose(STAFF, TENANT, SCOPE, dto(), ACTOR),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(
      off.tx.employment_redundancy_proposals.create,
    ).not.toHaveBeenCalled();

    // A label, cost or score is not a basis, and every gate reference is required.
    const basis = await validate(
      plainToInstance(RecordRedundancyProposalDto, {
        ...dto(),
        role_label: 'deputy',
        cost_estimate: '120000.00',
        model_score: 0.91,
        appeal_window_ref: '',
      }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(basis.map((e) => e.property).sort()).toEqual([
      'appeal_window_ref',
      'cost_estimate',
      'model_score',
      'role_label',
    ]);

    // Under the policy, the proposal binds every gate and decides nothing.
    const { service, tx } = build();
    const result = await service.propose(STAFF, TENANT, SCOPE, dto(), ACTOR);
    expect(
      tx.employment_redundancy_proposals.create.mock.calls[0][0].data,
    ).toMatchObject({
      policy_version_id: POLICY,
      consultation_ref: 'consult-2026-01',
      evidence_version_ref: 'evidence-v4',
      employee_response_ref: 'response-3',
      reasons_ref: 'reasons-5',
      appeal_window_ref: 'appeal-window-14d',
    });
    expect(result.effect).toEqual({
      decisionCommitted: false,
      employmentEnded: false,
      payrollWrite: false,
    });
    expect(tx.employment_policy_versions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ policy_kind: REDUNDANCY_POLICY_KIND }),
      }),
    );
  });
});
