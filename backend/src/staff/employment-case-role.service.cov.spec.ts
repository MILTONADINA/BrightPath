import { Prisma } from '@prisma/client';
import { EmploymentCaseRoleService } from './employment-case-role.service';
import { deciderAuthorityCurrent } from './employment-decision-gates.helper';
import { ErrorCode } from '../common/errors/error-codes';

jest.mock('./employment-decision-gates.helper', () => ({
  deciderAuthorityCurrent: jest.fn().mockResolvedValue(true),
}));
jest.mock('./employment-case-role.guard', () => ({
  ...jest.requireActual('./employment-case-role.guard'),
  loadCaseConflictFacts: jest.fn().mockResolvedValue({
    isSubject: false,
    isComplainant: false,
    isDecider: false,
  }),
}));
jest.mock('./employment-case-role.rules', () => ({
  ...jest.requireActual('./employment-case-role.rules'),
  caseRoleConflict: jest.fn().mockReturnValue(null),
}));

const TENANT = 'tenant-1';
const ORG = 'org-1';
const SCOPE = { tenantWide: true, organizationIds: [] } as never;
const dto = {
  principal_id: 'assignee-1',
  role: 'investigator',
  reason: 'independent investigator',
  intent_id: 'idem-test-1',
} as never;

function build() {
  const tx: any = {
    employment_complaints: {
      findFirst: jest
        .fn()
        .mockResolvedValue({
          id: 'case-1',
          organization_id: ORG,
          complainant_staff_id: 's-c',
        }),
    },
    employment_case_roles: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockResolvedValue({ id: 'role-1', role: 'investigator' }),
    },
    staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-a' }) },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma: any = {
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  return { service: new EmploymentCaseRoleService(prisma), tx, prisma };
}

describe('EmploymentCaseRoleService coverage', () => {
  beforeEach(() =>
    (deciderAuthorityCurrent as jest.Mock).mockResolvedValue(true),
  );

  it('refuses an assignee who is not a staff member of the case school', async () => {
    const { service, tx } = build();
    tx.staff.findFirst.mockResolvedValue(null);
    await expect(
      service.assign('case-1', TENANT, SCOPE, dto, 'assigner-1'),
    ).rejects.toMatchObject({
      response: {
        code: ErrorCode.EMPLOYMENT_RECORD_NOT_FOUND,
        message: 'The assignee is not a staff member of this school',
      },
    });
    expect(tx.employment_case_roles.create).not.toHaveBeenCalled();
    expect(tx.staff.findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      user_id: 'assignee-1',
      deleted_at: null,
    });
  });

  it('assigns the role and audits only the role name, never the reason', async () => {
    const { service, tx } = build();
    await service.assign('case-1', TENANT, SCOPE, dto, 'assigner-1');
    const audit = tx.audit_logs.create.mock.calls[0][0].data;
    expect(audit).toMatchObject({
      action: 'employment_case_role.assigned',
      changes: { role: 'investigator', version: '1' },
    });
    expect(JSON.stringify(audit)).not.toContain('independent investigator');
  });

  it('maps a unique-constraint race to an intent conflict', async () => {
    const { service, prisma } = build();
    prisma.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    await expect(
      service.assign('case-1', TENANT, SCOPE, dto, 'assigner-1'),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.EMPLOYMENT_INTENT_CONFLICT },
    });
  });

  it('rethrows an unrelated transaction error unchanged', async () => {
    const { service, prisma } = build();
    const boom = new Error('boom');
    prisma.$transaction.mockRejectedValueOnce(boom);
    await expect(
      service.assign('case-1', TENANT, SCOPE, dto, 'assigner-1'),
    ).rejects.toBe(boom);
  });
});
