import {
  BadRequestException,
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { EmploymentFindingService } from './employment-finding.service';
import { CreateEmploymentFindingDto } from './dto/employment-finding.dto';
import { EmploymentFindingController } from './employment-finding.controller';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { ActorOrganizationScope } from '../common/organization-scope.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const SUBJECT = '33333333-3333-4333-8333-333333333333';
const OFFICER_STAFF = '34343434-3434-4343-8343-343434343434';
const COMPLAINANT_ORG_STAFF = '35353535-3535-4353-8353-353535353535';
const USER = '44444444-4444-4444-8444-444444444444';
const INTENT = '77777777-7777-4777-8777-777777777777';
const FINDING = '66666666-6666-4666-8666-666666666666';
const COMPLAINT = '88888888-8888-4888-8888-888888888888';
const TENANT_SCOPE: ActorOrganizationScope = {
  tenantWide: true,
  organizationIds: [],
};

function dto(over: Record<string, unknown> = {}) {
  return Object.assign(new CreateEmploymentFindingDto(), {
    intent_id: INTENT,
    outcome: 'upheld',
    evidence_version_ref: 'evidence-v3',
    notice_ref: 'notice-7',
    ...over,
  });
}

interface BuildOpts {
  actorStaffId?: string | null;
  existingFinding?: Record<string, unknown> | null;
  complaint?: Record<string, unknown> | null;
  earlierFinding?: Record<string, unknown> | null;
}

function build(opts: BuildOpts = {}) {
  // Only the tables this path may touch exist. A staff, salary or payroll write would
  // reach for a missing method and fail the test.
  const tx = {
    staff: {
      findFirst: jest.fn().mockImplementation(({ where }) => {
        if (where.user_id !== undefined) {
          const id =
            opts.actorStaffId === undefined ? OFFICER_STAFF : opts.actorStaffId;
          return Promise.resolve(id === null ? null : { id });
        }
        return Promise.resolve({ id: SUBJECT, organization_id: ORG });
      }),
    },
    employment_complaints: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.complaint === undefined
            ? { id: COMPLAINT, complainant_staff_id: COMPLAINANT_ORG_STAFF }
            : opts.complaint,
        ),
    },
    employment_case_roles: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'role-1',
        complaint_id: COMPLAINT,
        principal_id: USER,
        role: 'finding_officer',
        created_at: new Date(),
        revoked_at: null,
      }),
    },
    employment_investigations: { findFirst: jest.fn().mockResolvedValue(null) },
    employment_decisions: { findFirst: jest.fn().mockResolvedValue(null) },
    employment_findings: {
      findFirst: jest
        .fn()
        .mockImplementation(({ where }) =>
          Promise.resolve(
            where.intent_id !== undefined
              ? (opts.existingFinding ?? null)
              : (opts.earlierFinding ?? null),
          ),
        ),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: FINDING, ...data }),
        ),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma: any = {
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  return { service: new EmploymentFindingService(prisma), tx };
}

async function codeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof UnprocessableEntityException) {
      return (error.getResponse() as { code: string }).code;
    }
    if (error instanceof ConflictException) return 'CONFLICT';
    if (error instanceof BadRequestException) return 'BAD_REQUEST';
    throw error;
  }
  return 'ALLOWED';
}

describe('FR-009 finding: recorded only by a human officer, citing evidence and notice', () => {
  it('records one finding and a value-free audit row, and writes no staff or payroll field', async () => {
    const { service, tx } = build();
    const created = await service.record(
      SUBJECT,
      TENANT,
      TENANT_SCOPE,
      dto(),
      USER,
    );
    expect(created).toMatchObject({
      id: FINDING,
      outcome: 'upheld',
      evidence_version_ref: 'evidence-v3',
      notice_ref: 'notice-7',
      finding_officer_id: USER,
    });
    expect(tx.employment_findings.create).toHaveBeenCalledTimes(1);
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'employment_finding.recorded',
        changes: { outcome: 'upheld', corrects_earlier_finding: false },
      }),
    });
    const audit = JSON.stringify(tx.audit_logs.create.mock.calls);
    expect(audit).not.toContain('evidence-v3');
    expect(audit).not.toContain('notice-7');
  });

  it('refuses a finding body without a bounded evidence version or notice, or with an undeclared outcome', async () => {
    const missingEvidence = await validate(
      plainToInstance(CreateEmploymentFindingDto, {
        intent_id: INTENT,
        outcome: 'upheld',
        notice_ref: 'notice-7',
      }),
    );
    expect(missingEvidence.map((e) => e.property)).toContain(
      'evidence_version_ref',
    );

    const missingNotice = await validate(
      plainToInstance(CreateEmploymentFindingDto, {
        intent_id: INTENT,
        outcome: 'upheld',
        evidence_version_ref: 'evidence-v3',
      }),
    );
    expect(missingNotice.map((e) => e.property)).toContain('notice_ref');

    const sanction = await validate(
      plainToInstance(CreateEmploymentFindingDto, {
        intent_id: INTENT,
        outcome: 'dismiss',
        evidence_version_ref: 'evidence-v3',
        notice_ref: 'notice-7',
      }),
    );
    expect(sanction.map((e) => e.property)).toContain('outcome');
  });

  it('refuses a finding officer who is the subject of the finding', async () => {
    const { service, tx } = build({ actorStaffId: SUBJECT });
    expect(
      await codeOf(service.record(SUBJECT, TENANT, TENANT_SCOPE, dto(), USER)),
    ).toBe('FINDING_OFFICER_CONFLICTED');
    expect(tx.employment_findings.create).not.toHaveBeenCalled();
  });

  it('refuses a finding officer who filed the complaint behind the finding', async () => {
    const { service, tx } = build({
      actorStaffId: COMPLAINANT_ORG_STAFF,
      complaint: { id: COMPLAINT, complainant_staff_id: COMPLAINANT_ORG_STAFF },
    });
    expect(
      await codeOf(
        service.record(
          SUBJECT,
          TENANT,
          TENANT_SCOPE,
          dto({ complaint_id: COMPLAINT }),
          USER,
        ),
      ),
    ).toBe('FINDING_OFFICER_CONFLICTED');
    expect(tx.employment_findings.create).not.toHaveBeenCalled();
  });

  it('replays the same intent with the stored finding and refuses reuse for a different finding', async () => {
    const stored = {
      id: FINDING,
      staff_id: SUBJECT,
      outcome: 'upheld',
      evidence_version_ref: 'evidence-v3',
      notice_ref: 'notice-7',
    };
    const { service, tx } = build({ existingFinding: stored });
    await expect(
      service.record(SUBJECT, TENANT, TENANT_SCOPE, dto(), USER),
    ).resolves.toBe(stored);
    expect(tx.employment_findings.create).not.toHaveBeenCalled();

    const other = build({ existingFinding: stored });
    expect(
      await codeOf(
        other.service.record(
          SUBJECT,
          TENANT,
          TENANT_SCOPE,
          dto({ outcome: 'not_upheld' }),
          USER,
        ),
      ),
    ).toBe('CONFLICT');
  });

  it('keeps correction lineage only against an earlier finding of the same staff member', async () => {
    const earlierMissing = build({ earlierFinding: null });
    expect(
      await codeOf(
        earlierMissing.service.record(
          SUBJECT,
          TENANT,
          TENANT_SCOPE,
          dto({ supersedes_finding_id: FINDING }),
          USER,
        ),
      ),
    ).toBe('FINDING_LINEAGE_NOT_FOUND');

    const earlierFound = build({ earlierFinding: { id: FINDING } });
    const corrected = await earlierFound.service.record(
      SUBJECT,
      TENANT,
      TENANT_SCOPE,
      dto({
        supersedes_finding_id: FINDING,
        intent_id: '99999999-9999-4999-8999-999999999999',
      }),
      USER,
    );
    expect(corrected).toMatchObject({ supersedes_finding_id: FINDING });
    expect(earlierFound.tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        changes: { outcome: 'upheld', corrects_earlier_finding: true },
      }),
    });
  });

  it('is reachable only to the admin role on the controller route', () => {
    const roles = Reflect.getMetadata(
      ROLES_KEY,
      EmploymentFindingController.prototype.record,
    );
    expect(roles).toEqual([UserRole.ADMIN]);
  });
});
