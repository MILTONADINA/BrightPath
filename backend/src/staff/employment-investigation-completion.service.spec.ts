import { HttpException, UnprocessableEntityException } from '@nestjs/common';
import { EmploymentInvestigationCompletionService } from './employment-investigation-completion.service';
import { EmploymentFindingService } from './employment-finding.service';
import { CompleteEmploymentInvestigationDto } from './dto/employment-investigation.dto';
import { CreateEmploymentFindingDto } from './dto/employment-finding.dto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const SUBJECT = '33333333-3333-4333-8333-333333333333';
const INVESTIGATOR = '44444444-4444-4444-8444-444444444444';
const COMPLAINANT = '55555555-5555-4555-8555-555555555555';
const OFFICER_STAFF = '56565656-5656-4565-8565-565656565656';
const INVESTIGATOR_USER = 'a4444444-4444-4444-8444-444444444444';
const OFFICER_USER = 'a5656565-6565-4656-8656-565656565656';
const OTHER_USER = 'a7777777-7777-4777-8777-777777777777';
const COMPLAINT = '66666666-6666-4666-8666-666666666666';
const INVESTIGATION = '77777777-7777-4777-8777-777777777777';
const INTENT = '88888888-8888-4888-8888-888888888888';
const SCOPE: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [ORG],
};

const STAFF_BY_USER: Record<string, string> = {
  [INVESTIGATOR_USER]: INVESTIGATOR,
  [OFFICER_USER]: OFFICER_STAFF,
};

function build(opts: { complainant?: string; completion?: unknown } = {}) {
  const tx = {
    employment_investigations: {
      findFirst: jest.fn().mockImplementation(({ where }) =>
        Promise.resolve(
          where.staff_id && !where.id
            ? null
            : {
                id: INVESTIGATION,
                tenant_id: TENANT,
                organization_id: ORG,
                complaint_id: COMPLAINT,
                staff_id: SUBJECT,
                investigator_staff_id: INVESTIGATOR,
              },
        ),
      ),
    },
    employment_case_roles: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'role-1',
        complaint_id: COMPLAINT,
        principal_id: OFFICER_USER,
        role: 'finding_officer',
        created_at: new Date(),
        revoked_at: null,
      }),
    },
    employment_decisions: { findFirst: jest.fn().mockResolvedValue(null) },
    employment_investigation_completions: {
      findFirst: jest.fn().mockResolvedValue(opts.completion ?? null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({
            id: 'completion-1',
            completed_at: new Date(),
            ...data,
          }),
        ),
    },
    employment_complaints: {
      findFirst: jest.fn().mockResolvedValue({
        id: COMPLAINT,
        complainant_staff_id: opts.complainant ?? COMPLAINANT,
      }),
    },
    employment_evidence_items: {
      groupBy: jest.fn().mockResolvedValue([
        { item_kind: 'evidence', _count: { _all: 2 } },
        { item_kind: 'employee_response', _count: { _all: 1 } },
      ]),
    },
    staff: {
      findFirst: jest.fn().mockImplementation(({ where }) => {
        if (where.user_id) {
          const id = STAFF_BY_USER[where.user_id as string];
          return Promise.resolve(id ? { id } : null);
        }
        return Promise.resolve({ id: where.id, organization_id: ORG });
      }),
    },
    employment_findings: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'finding-1', ...data }),
        ),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma: any = {
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  return {
    tx,
    completions: new EmploymentInvestigationCompletionService(prisma),
    findings: new EmploymentFindingService(prisma),
  };
}

const completeDto = () =>
  Object.assign(new CompleteEmploymentInvestigationDto(), {
    intent_id: INTENT,
  });

describe('US-16.2 complete an investigation; no finding exists until a finding officer records one', () => {
  it('completes the investigation in one audited transaction and creates no finding', async () => {
    const { tx, completions } = build();
    const result = await completions.complete(
      INVESTIGATION,
      TENANT,
      SCOPE,
      completeDto(),
      INVESTIGATOR_USER,
    );
    expect(result).toMatchObject({
      investigation_id: INVESTIGATION,
      status: 'completed',
      investigator_staff_id: INVESTIGATOR,
      evidence_item_count: 2,
      employee_response_count: 1,
      accommodation_count: 0,
    });
    expect(tx.employment_investigations.findFirst).toHaveBeenCalledWith({
      where: {
        id: INVESTIGATION,
        tenant_id: TENANT,
        organization_id: { in: [ORG] },
      },
    });
    expect(tx.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'employment.investigation.completed',
          school_id: ORG,
          changes: {
            evidence_item_count: 2,
            employee_response_count: 1,
            accommodation_count: 0,
          },
        }),
      }),
    );
    expect(tx.employment_findings.create).not.toHaveBeenCalled();
    expect(tx.employment_findings.findFirst).not.toHaveBeenCalled();
  });

  it('replays the same intent without a second completion or audit row', async () => {
    const stored = {
      id: 'completion-1',
      investigation_id: INVESTIGATION,
      status: 'completed',
    };
    const { tx, completions } = build({ completion: stored });
    await expect(
      completions.complete(
        INVESTIGATION,
        TENANT,
        SCOPE,
        completeDto(),
        INVESTIGATOR_USER,
      ),
    ).resolves.toBe(stored);
    expect(
      tx.employment_investigation_completions.create,
    ).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('refuses a conflicted investigator at effect time and writes nothing', async () => {
    const { tx, completions } = build({ complainant: INVESTIGATOR });
    await expect(
      completions.complete(
        INVESTIGATION,
        TENANT,
        SCOPE,
        completeDto(),
        INVESTIGATOR_USER,
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(
      tx.employment_investigation_completions.create,
    ).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('answers 404 to anyone who is not the assigned investigator', async () => {
    const { tx, completions } = build();
    for (const actor of [OFFICER_USER, OTHER_USER]) {
      const error = await completions
        .complete(INVESTIGATION, TENANT, SCOPE, completeDto(), actor)
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(404);
    }
    expect(
      tx.employment_investigation_completions.create,
    ).not.toHaveBeenCalled();
  });

  it('records a finding only through the separate act of a finding officer', async () => {
    const { tx, completions, findings } = build();
    await completions.complete(
      INVESTIGATION,
      TENANT,
      SCOPE,
      completeDto(),
      INVESTIGATOR_USER,
    );
    expect(tx.employment_findings.create).not.toHaveBeenCalled();

    const findingDto = Object.assign(new CreateEmploymentFindingDto(), {
      intent_id: '99999999-9999-4999-8999-999999999999',
      outcome: 'upheld',
      evidence_version_ref: 'evidence-v2',
      notice_ref: 'notice-1',
      complaint_id: COMPLAINT,
    });
    await findings.record(SUBJECT, TENANT, SCOPE, findingDto, OFFICER_USER);
    expect(tx.employment_findings.create).toHaveBeenCalledTimes(1);
    expect(tx.employment_findings.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        staff_id: SUBJECT,
        evidence_version_ref: 'evidence-v2',
        notice_ref: 'notice-1',
        finding_officer_id: OFFICER_USER,
      }),
    });
  });
});
