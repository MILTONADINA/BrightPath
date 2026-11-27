import { HttpException } from '@nestjs/common';
import { EmploymentCaseRoleService } from './employment-case-role.service';
import { EmploymentCaseWorkspaceService } from './employment-case-workspace.service';
import { requireCurrentCaseRole } from './employment-case-role.guard';
import { caseRoleConflict } from './employment-case-role.rules';
import { EmploymentCaseRoleAssignDto } from './dto/employment-case-role.dto';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

jest.mock('./employment-decision-gates.helper', () => ({
  deciderAuthorityCurrent: jest.fn().mockResolvedValue(true),
}));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const gates = require('./employment-decision-gates.helper') as {
  deciderAuthorityCurrent: jest.Mock;
};

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const CASE = '88888888-8888-4888-8888-888888888888';
const ASSIGNER = '44444444-4444-4444-8444-444444444444';
const ASSIGNEE = '55555555-5555-4555-8555-555555555555';
const SUBJECT_USER = '66666666-6666-4666-8666-666666666666';
const COMPLAINANT_USER = '67676767-6767-4676-8676-676767676767';
const DECIDER_USER = '68686868-6868-4686-8686-686868686868';
const ADMIN_USER = '69696969-6969-4696-8696-696969696969';
const INTENT = '77777777-7777-4777-8777-777777777777';
const STAFF: Record<string, string> = {
  [ASSIGNER]: 'staff-assigner',
  [ASSIGNEE]: 'staff-assignee',
  [SUBJECT_USER]: 'staff-subject',
  [COMPLAINANT_USER]: 'staff-complainant',
  [DECIDER_USER]: 'staff-decider',
  [ADMIN_USER]: 'staff-admin',
};
const SCOPE: ActorOrganizationScope = { tenantWide: true, organizationIds: [] };

interface World {
  roles: Array<Record<string, unknown>>;
  replay?: Record<string, unknown> | null;
}

/** A transaction mock whose reads answer from `world`, so state can change between requests. */
function buildTx(world: World) {
  const where = (args: { where?: Record<string, unknown> }) => args.where ?? {};
  const tx = {
    employment_complaints: {
      findFirst: jest.fn().mockResolvedValue({
        id: CASE,
        organization_id: ORG,
        complainant_staff_id: STAFF[COMPLAINANT_USER],
        category: 'workplace_grievance',
        received_on: new Date('2026-11-01'),
        allegation_ref: 'ref-1',
      }),
    },
    employment_case_roles: {
      findFirst: jest.fn((args) => {
        const w = where(args);
        if (w.intent_id) return Promise.resolve(world.replay ?? null);
        const hit = world.roles.find(
          (row) =>
            row.principal_id === w.principal_id &&
            (w.revoked_at !== null || row.revoked_at === null) &&
            (!w.role ||
              (w.role as { in: string[] }).in.includes(row.role as string)),
        );
        return Promise.resolve(hit ?? null);
      }),
      create: jest.fn(({ data }) =>
        Promise.resolve({
          id: 'role-new',
          created_at: new Date(),
          revoked_at: null,
          ...data,
        }),
      ),
    },
    staff: {
      findFirst: jest.fn((args) =>
        Promise.resolve(
          STAFF[where(args).user_id as string]
            ? { id: STAFF[where(args).user_id as string] }
            : null,
        ),
      ),
      findMany: jest.fn((args) => {
        const id = STAFF[where(args).user_id as string];
        return Promise.resolve(id ? [{ id, organization_id: ORG }] : []);
      }),
    },
    employment_investigations: {
      findFirst: jest.fn((args) => {
        const staffId = where(args).staff_id;
        const subjectIds = (staffId as { in?: string[] })?.in ?? [staffId];
        return Promise.resolve(
          staffId === undefined || subjectIds.includes(STAFF[SUBJECT_USER])
            ? {
                id: 'inv-1',
                organization_id: ORG,
                staff_id: STAFF[SUBJECT_USER],
                investigator_staff_id: 'x',
                created_at: new Date(),
              }
            : null,
        );
      }),
    },
    employment_findings: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
    },
    employment_decisions: {
      findFirst: jest.fn((args) =>
        Promise.resolve(
          where(args).decided_by === DECIDER_USER ? { id: 'decision-1' } : null,
        ),
      ),
      findMany: jest.fn().mockResolvedValue([]),
    },
    employment_complaint_events: { findMany: jest.fn().mockResolvedValue([]) },
    employment_evidence_items: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma: any = {
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  return { tx, prisma };
}

function dto(over: Partial<EmploymentCaseRoleAssignDto> = {}) {
  return Object.assign(new EmploymentCaseRoleAssignDto(), {
    principal_id: ASSIGNEE,
    role: 'investigator',
    reason: 'independent investigator under policy',
    intent_id: INTENT,
    ...over,
  });
}

function currentRole(principal: string, role = 'investigator') {
  return {
    id: `role-${principal}`,
    complaint_id: CASE,
    principal_id: principal,
    role,
    created_at: new Date(),
    revoked_at: null,
  };
}

async function codeOf(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
  } catch (error) {
    return ((error as HttpException).getResponse() as { code?: string }).code;
  }
  throw new Error('expected a refusal');
}

describe('FR-020 case access needs capability plus a current, conflict-checked case role', () => {
  beforeEach(() => gates.deciderAuthorityCurrent.mockResolvedValue(true));

  it('a role label alone (ADMIN with no case role) gives no case access: workspace and evidence answer 404', async () => {
    const { prisma } = buildTx({ roles: [] });
    const reads = new EmploymentCaseWorkspaceService(prisma);
    expect(await codeOf(reads.workspace(CASE, TENANT, ADMIN_USER))).toBe(
      ErrorCode.EMPLOYMENT_RECORD_NOT_FOUND,
    );
    expect(await codeOf(reads.evidence(CASE, TENANT, ADMIN_USER, {}))).toBe(
      ErrorCode.EMPLOYMENT_RECORD_NOT_FOUND,
    );
  });

  it('a current case role grants the workspace filtered to that role', async () => {
    const { prisma } = buildTx({
      roles: [currentRole(ASSIGNEE, 'decision_maker')],
    });
    const view = await new EmploymentCaseWorkspaceService(prisma).workspace(
      CASE,
      TENANT,
      ASSIGNEE,
    );
    expect(view.my_role).toBe('decision_maker');
    expect(view.allegation_ref).toBeNull();
    expect(view.complainant_staff_id).toBeNull();
  });

  it('refuses at effect time an assignee who is the subject, the complainant, or the decider as appeal reviewer', async () => {
    for (const [principal, role] of [
      [SUBJECT_USER, 'investigator'],
      [COMPLAINANT_USER, 'finding_officer'],
      [DECIDER_USER, 'appeal_reviewer'],
    ] as const) {
      const { prisma, tx } = buildTx({ roles: [] });
      const service = new EmploymentCaseRoleService(prisma);
      expect(
        await codeOf(
          service.assign(
            CASE,
            TENANT,
            SCOPE,
            dto({ principal_id: principal, role }),
            ASSIGNER,
          ),
        ),
      ).toBe(ErrorCode.EMPLOYMENT_CASE_CONFLICTED_ACTOR);
      expect(tx.employment_case_roles.create).not.toHaveBeenCalled();
      expect(tx.audit_logs.create).not.toHaveBeenCalled();
    }
  });

  it('refuses self-assignment and a second current role for the same principal', async () => {
    const self = buildTx({ roles: [] });
    expect(
      await codeOf(
        new EmploymentCaseRoleService(self.prisma).assign(
          CASE,
          TENANT,
          SCOPE,
          dto({ principal_id: ASSIGNER }),
          ASSIGNER,
        ),
      ),
    ).toBe(ErrorCode.EMPLOYMENT_CASE_CONFLICTED_ACTOR);
    const twice = buildTx({ roles: [currentRole(ASSIGNEE)] });
    expect(
      await codeOf(
        new EmploymentCaseRoleService(twice.prisma).assign(
          CASE,
          TENANT,
          SCOPE,
          dto({ role: 'decision_maker' }),
          ASSIGNER,
        ),
      ),
    ).toBe(ErrorCode.EMPLOYMENT_CASE_CONFLICTED_ACTOR);
  });

  it('refuses when the assigner authority is no longer current for the school', async () => {
    gates.deciderAuthorityCurrent.mockResolvedValueOnce(false);
    const { prisma, tx } = buildTx({ roles: [] });
    expect(
      await codeOf(
        new EmploymentCaseRoleService(prisma).assign(
          CASE,
          TENANT,
          SCOPE,
          dto(),
          ASSIGNER,
        ),
      ),
    ).toBe(ErrorCode.OPERATION_NOT_PERMITTED);
    expect(tx.employment_case_roles.create).not.toHaveBeenCalled();
  });

  it('assigns with a value-free audit fact in the same transaction, and never returns the reason', async () => {
    const { prisma, tx } = buildTx({ roles: [] });
    const result = await new EmploymentCaseRoleService(prisma).assign(
      CASE,
      TENANT,
      SCOPE,
      dto(),
      ASSIGNER,
    );
    expect(result).toMatchObject({
      complaint_id: CASE,
      principal_id: ASSIGNEE,
      role: 'investigator',
    });
    expect(result).not.toHaveProperty('reason');
    const audit = tx.audit_logs.create.mock.calls[0][0].data;
    expect(audit).toMatchObject({
      tenant_id: TENANT,
      school_id: ORG,
      action: 'employment_case_role.assigned',
    });
    expect(JSON.stringify(audit)).not.toContain('independent investigator');
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('replays the same intent and refuses its reuse for a different request', async () => {
    const stored = { ...currentRole(ASSIGNEE), reason: dto().reason };
    const same = buildTx({ roles: [], replay: stored });
    await expect(
      new EmploymentCaseRoleService(same.prisma).assign(
        CASE,
        TENANT,
        SCOPE,
        dto(),
        ASSIGNER,
      ),
    ).resolves.toMatchObject({
      id: stored.id,
    });
    expect(same.tx.employment_case_roles.create).not.toHaveBeenCalled();
    const different = buildTx({ roles: [], replay: stored });
    expect(
      await codeOf(
        new EmploymentCaseRoleService(different.prisma).assign(
          CASE,
          TENANT,
          SCOPE,
          dto({ role: 'finding_officer' }),
          ASSIGNER,
        ),
      ),
    ).toBe(ErrorCode.EMPLOYMENT_IDEMPOTENCY_KEY_REUSED);
  });

  it('a role holder who later becomes conflicted is refused at effect time (409) and hidden at read (404)', async () => {
    const { tx } = buildTx({ roles: [currentRole(SUBJECT_USER)] });
    const scope = { tenantId: TENANT, organizationId: ORG };
    expect(
      await codeOf(
        requireCurrentCaseRole(
          tx as never,
          scope,
          CASE,
          SUBJECT_USER,
          'investigator',
        ),
      ),
    ).toBe(ErrorCode.EMPLOYMENT_CASE_CONFLICTED_ACTOR);
    expect(
      await codeOf(
        requireCurrentCaseRole(
          tx as never,
          scope,
          CASE,
          SUBJECT_USER,
          'investigator',
          'not_found',
        ),
      ),
    ).toBe(ErrorCode.EMPLOYMENT_RECORD_NOT_FOUND);
  });

  it('a revoked role loses access on the next request', async () => {
    const role = currentRole(ASSIGNEE);
    const world: World = { roles: [role] };
    const { tx, prisma } = buildTx(world);
    const scope = { tenantId: TENANT, organizationId: ORG };
    await expect(
      requireCurrentCaseRole(
        tx as never,
        scope,
        CASE,
        ASSIGNEE,
        'investigator',
      ),
    ).resolves.toMatchObject({
      role: { id: role.id },
    });
    await expect(
      new EmploymentCaseWorkspaceService(prisma).workspace(
        CASE,
        TENANT,
        ASSIGNEE,
      ),
    ).resolves.toMatchObject({
      my_role: 'investigator',
    });
    world.roles = [{ ...role, revoked_at: new Date() }];
    expect(
      await codeOf(
        requireCurrentCaseRole(
          tx as never,
          scope,
          CASE,
          ASSIGNEE,
          'investigator',
        ),
      ),
    ).toBe(ErrorCode.EMPLOYMENT_RECORD_NOT_FOUND);
    expect(
      await codeOf(
        new EmploymentCaseWorkspaceService(prisma).workspace(
          CASE,
          TENANT,
          ASSIGNEE,
        ),
      ),
    ).toBe(ErrorCode.EMPLOYMENT_RECORD_NOT_FOUND);
  });

  it('a role outside the operation never satisfies it (investigator cannot act as decision-maker)', async () => {
    const { tx } = buildTx({ roles: [currentRole(ASSIGNEE, 'investigator')] });
    expect(
      await codeOf(
        requireCurrentCaseRole(
          tx as never,
          { tenantId: TENANT, organizationId: ORG },
          CASE,
          ASSIGNEE,
          'decision_maker',
        ),
      ),
    ).toBe(ErrorCode.EMPLOYMENT_RECORD_NOT_FOUND);
  });

  it('the subject reads only evidence items flagged disclosable_to_subject, without the recorder', async () => {
    const { prisma, tx } = buildTx({ roles: [] });
    tx.employment_evidence_items.findMany.mockResolvedValue([
      {
        id: 'e1',
        item_kind: 'evidence',
        evidence_version_ref: 'v1',
        provenance_ref: 'p1',
        disclosable_to_subject: true,
        recorded_by: ASSIGNEE,
        created_at: new Date(),
      },
    ]);
    tx.employment_evidence_items.count.mockResolvedValue(1);
    const page = await new EmploymentCaseWorkspaceService(prisma).evidence(
      CASE,
      TENANT,
      SUBJECT_USER,
      { limit: 10 },
    );
    expect(
      tx.employment_evidence_items.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      disclosable_to_subject: true,
    });
    expect(page.data[0].recorded_by).toBeNull();
  });

  it('the pure conflict rule only refuses the decider for appeal review', () => {
    const decider = { isSubject: false, isComplainant: false, isDecider: true };
    expect(caseRoleConflict('appeal_reviewer', decider)).toBe(
      'decider_as_appeal_reviewer',
    );
    expect(caseRoleConflict('investigator', decider)).toBeNull();
  });
});
