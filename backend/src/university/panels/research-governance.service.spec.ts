import { Test } from '@nestjs/testing';
import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';
import { ResearchGovernanceService } from './research-governance.service';
import { ResearchGovernanceEndingService } from './research-governance-ending.service';
import { governanceResource } from './research-governance-write.helper';
import {
  governanceContent,
  type ResearchGovernanceCommand,
} from './research-governance-command';
import type { UniversityAuthorizationContext } from '../university-authorization-context.helper';

jest.mock('../../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn().mockResolvedValue({ id: 'audit-1' }),
}));

const context: UniversityAuthorizationContext = {
  tenantId: 'tenant-1',
  userId: 'appointer-1',
  roleRows: [{ role: 'admin', organization_id: 'school-1' }],
  organizationScope: { tenantWide: false, organizationIds: ['school-1'] },
};
const now = new Date('2026-12-22T12:00:00Z');
function command(
  action: ResearchGovernanceCommand['action'] = 'appoint',
): ResearchGovernanceCommand {
  const panel = action === 'appoint' || action === 'end';
  return {
    action,
    organizationId: 'school-1',
    subjectUserId: 'subject-1',
    intentId: 'intent-1',
    reason: 'Institution recorded its decision',
    evidence: 'Independent review record',
    provenance: 'Institution register, item 1',
    validFrom: new Date('2026-12-23T12:00:00Z'),
    validTo: new Date('2027-01-23T12:00:00Z'),
    ...(panel
      ? { projectId: 'project-1' }
      : { capability: 'research.ethics.approve' }),
    ...(action === 'end' || action === 'revoke'
      ? { supersedesId: 'decision-0' }
      : {}),
  };
}

function fixture() {
  const db = {
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest
      .fn()
      .mockResolvedValue([
        { epoch_ms: now.getTime(), isolation: 'read committed' },
      ]),
    access_grants: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'approver-1',
          tenant_id: 'tenant-1',
          organization_id: 'school-1',
          principal_id: 'appointer-1',
          granted_by: 'issuer-1',
          scope_kind: 'SCHOOL',
          mfa_condition: 'NONE',
          status: 'ACTIVE',
        },
      ]),
    },
    access_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
    organizations: {
      findFirst: jest.fn().mockResolvedValue({ id: 'school-1' }),
    },
    profiles: { findFirst: jest.fn().mockResolvedValue({ id: 'appointer-1' }) },
    user_roles: {
      findFirst: jest.fn().mockResolvedValue({ id: 'membership-1' }),
    },
    research_projects: {
      findFirst: jest.fn().mockResolvedValue({ id: 'project-1' }),
    },
    staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
    research_panel_members: {
      create: jest.fn().mockResolvedValue({ id: 'panel-1' }),
    },
    research_capability_grants: {
      create: jest.fn().mockResolvedValue({ id: 'capability-1' }),
    },
    research_governance_decisions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'decision-1' }),
    },
  };
  const root = {
    ...db,
    $transaction: jest.fn(async (fn: (tx: typeof db) => Promise<object>) =>
      fn(db),
    ),
  };
  return { db, root };
}

describe('J016/J017 independent research governance under A2/A3', () => {
  const warning = jest
    .spyOn(Logger.prototype, 'warn')
    .mockImplementation(() => undefined);
  let service: ResearchGovernanceService;
  let ending: ResearchGovernanceEndingService;
  let prisma: PrismaService;
  let f: ReturnType<typeof fixture>;

  beforeEach(async () => {
    jest.useFakeTimers().setSystemTime(now);
    jest.mocked(writeAuditWithFact).mockClear();
    warning.mockClear();
    f = fixture();
    const module = await Test.createTestingModule({
      providers: [
        ResearchGovernanceService,
        ResearchGovernanceEndingService,
        { provide: PrismaService, useValue: f.root },
      ],
    }).compile();
    service = module.get(ResearchGovernanceService);
    ending = module.get(ResearchGovernanceEndingService);
    prisma = module.get(PrismaService);
  });
  afterEach(() => jest.useRealTimers());

  it.each(['tenantId', 'userId'] as const)(
    'missing authenticated %s cannot broaden a query',
    async (field) => {
      const invalid = { ...context, [field]: '' };
      await expect(service.decide(invalid, command())).rejects.toMatchObject({
        response: { code: 'RESEARCH_GOVERNANCE_APPROVER_REQUIRED' },
      });
      await expect(
        ending.isEnded(invalid, 'school-1', 'panel-1'),
      ).rejects.toMatchObject({
        response: { code: 'RESEARCH_GOVERNANCE_SCOPE_REQUIRED' },
      });
      expect(f.db.access_grants.findMany).not.toHaveBeenCalled();
      expect(
        f.db.research_governance_decisions.findFirst,
      ).not.toHaveBeenCalled();
    },
  );

  it('the internal writer cannot create an appointment without scoped staff', async () => {
    await expect(
      governanceResource(
        prisma,
        context.tenantId,
        context.userId,
        command(),
        null,
      ),
    ).rejects.toMatchObject({
      response: { code: 'RESEARCH_GOVERNANCE_BASE_CONFLICT' },
    });
    expect(f.db.research_panel_members.create).not.toHaveBeenCalled();
  });

  it('the internal writer cannot create an issue without a capability', async () => {
    await expect(
      governanceResource(
        prisma,
        context.tenantId,
        context.userId,
        {
          ...command('issue'),
          capability: undefined,
        },
        null,
      ),
    ).rejects.toMatchObject({
      response: { code: 'RESEARCH_GOVERNANCE_BASE_CONFLICT' },
    });
    expect(f.db.research_capability_grants.create).not.toHaveBeenCalled();
  });

  it.each(['appoint', 'issue'] as const)(
    '%s writes its scoped resource, provenance and chained audit atomically',
    async (action) => {
      const c = command(action);
      await expect(service.decide(context, c)).resolves.toEqual({
        id: 'decision-1',
      });
      expect(f.root.$transaction).toHaveBeenCalledWith(expect.any(Function), {
        isolationLevel: 'ReadCommitted',
      });
      expect(f.db.research_governance_decisions.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          organization_id: 'school-1',
          subject_user_id: 'subject-1',
          actor_id: 'appointer-1',
          approver_grant_id: 'approver-1',
          reason: c.reason,
          evidence: c.evidence,
          provenance: c.provenance,
          valid_from: c.validFrom,
          valid_to: c.validTo,
          request_content: governanceContent(c),
          resource_id: action === 'appoint' ? 'panel-1' : 'capability-1',
        }),
      });
      expect(writeAuditWithFact).toHaveBeenCalledWith(f.db, {
        data: expect.objectContaining({
          action: `research.governance.${action}`,
          resource_id: 'decision-1',
          school_id: 'school-1',
        }),
      });
      expect(f.db.access_grants.findMany).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          organization_id: 'school-1',
          scope_kind: 'SCHOOL',
          role: null,
          delegable: false,
          operations: {
            equals: [
              `school.named_approver.university.research_${action === 'appoint' ? 'panels' : 'capabilities'}`,
            ],
          },
          status: 'ACTIVE',
          effective_from: { lte: now },
          OR: [{ effective_to: null }, { effective_to: { gt: now } }],
        },
        orderBy: { id: 'asc' },
        take: 201,
      });
      expect(f.db.access_grant_revocations.findMany).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          organization_id: 'school-1',
          // Any committed revocation counts, whatever its date (feature-30 FR-026).
          grant_id: { in: ['approver-1'] },
        },
        select: { grant_id: true },
        take: 201,
      });
      expect(f.db.user_roles.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          organization_id: 'school-1',
          user_id: 'subject-1',
        },
        select: { id: true },
      });
      if (action === 'appoint') {
        expect(f.db.research_projects.findFirst).toHaveBeenCalledWith({
          where: {
            id: 'project-1',
            tenant_id: 'tenant-1',
            student_program_enrollments: {
              is: {
                tenant_id: 'tenant-1',
                programs: {
                  is: { tenant_id: 'tenant-1', organization_id: 'school-1' },
                },
              },
            },
          },
          select: { id: true },
        });
        expect(f.db.research_panel_members.create).toHaveBeenCalledWith({
          data: {
            tenant_id: 'tenant-1',
            organization_id: 'school-1',
            project_id: 'project-1',
            staff_id: 'staff-1',
            valid_from: c.validFrom,
            valid_to: c.validTo,
          },
        });
      } else {
        expect(f.db.research_capability_grants.create).toHaveBeenCalledWith({
          data: {
            tenant_id: 'tenant-1',
            organization_id: 'school-1',
            user_id: 'subject-1',
            capability: 'research.ethics.approve',
            valid_from: c.validFrom,
            valid_to: c.validTo,
            recorded_by: 'appointer-1',
          },
        });
      }
    },
  );

  it.each(['end', 'revoke'] as const)(
    '%s appends a linked ending without changing the original resource',
    async (action) => {
      const c = command(action);
      f.db.research_governance_decisions.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          resource_id: 'original-1',
          valid_from: now,
          valid_to: c.validTo,
        });
      await service.decide(context, c);
      expect(f.db.research_governance_decisions.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action,
          supersedes_id: 'decision-0',
          resource_id: 'original-1',
        }),
      });
      expect(f.db.research_panel_members.create).not.toHaveBeenCalled();
      expect(f.db.research_capability_grants.create).not.toHaveBeenCalled();
      expect(
        f.db.research_governance_decisions.findFirst,
      ).toHaveBeenLastCalledWith({
        where: {
          id: 'decision-0',
          tenant_id: 'tenant-1',
          organization_id: 'school-1',
          subject_user_id: 'subject-1',
          project_id: c.projectId ?? null,
          capability: c.capability ?? null,
          action: action === 'end' ? 'appoint' : 'issue',
        },
      });
    },
  );

  it('refuses self appointment before consulting a grant', async () => {
    await expect(
      service.decide(context, { ...command(), subjectUserId: context.userId }),
    ).rejects.toMatchObject({
      response: { code: 'RESEARCH_GOVERNANCE_SELF_DECISION' },
    });
    expect(warning).toHaveBeenCalledWith(
      'Research governance authorization denied',
    );
    expect(f.db.access_grants.findMany).not.toHaveBeenCalled();
  });

  it('refuses self appointment under an upper-case spelling of the own id', async () => {
    await expect(
      service.decide(context, {
        ...command(),
        subjectUserId: context.userId.toUpperCase(),
      }),
    ).rejects.toMatchObject({
      response: { code: 'RESEARCH_GOVERNANCE_SELF_DECISION' },
    });
    expect(f.db.access_grants.findMany).not.toHaveBeenCalled();
  });

  it('decides self from the stored id, not the spelling the caller sent', async () => {
    // PostgreSQL also reads a uuid without hyphens or in braces.
    f.db.user_roles.findFirst.mockResolvedValue({
      id: 'membership-1',
      user_id: context.userId,
    });
    await expect(
      service.decide(context, { ...command(), subjectUserId: 'appointer1' }),
    ).rejects.toMatchObject({
      response: { code: 'RESEARCH_GOVERNANCE_SELF_DECISION' },
    });
    expect(f.db.research_governance_decisions.create).not.toHaveBeenCalled();
  });

  it.each(['appoint', 'issue'] as const)(
    'a platform or admin role cannot %s without a school-named grant',
    async (action) => {
      f.db.access_grants.findMany.mockResolvedValue([]);
      await expect(
        service.decide(context, command(action)),
      ).rejects.toMatchObject({
        response: {
          code: 'APPROVER_NOT_NAMED_YET',
          next_action: 'invite_and_name_approver',
        },
      });
      expect(f.db.research_panel_members.create).not.toHaveBeenCalled();
    },
  );

  it('revoked approver grants never authorize a decision', async () => {
    f.db.access_grant_revocations.findMany.mockResolvedValue([
      { grant_id: 'approver-1' },
    ]);
    await expect(service.decide(context, command())).rejects.toMatchObject({
      response: { code: 'APPROVER_NOT_NAMED_YET' },
    });
  });

  it('a sibling school is refused before any database read', async () => {
    await expect(
      service.decide(context, { ...command(), organizationId: 'school-2' }),
    ).rejects.toThrow('Your role is not scoped');
    expect(f.db.access_grants.findMany).not.toHaveBeenCalled();
  });

  it.each(['member', 'project', 'staff'])(
    'unknown or out-of-scope %s uses the same non-disclosing refusal',
    async (missing) => {
      // Only the subject is missing: the approver stays a member (FR-022).
      if (missing === 'member')
        f.db.user_roles.findFirst.mockImplementation(
          ({ where }: { where: { user_id: string } }) =>
            Promise.resolve(
              where.user_id === 'subject-1' ? null : { id: 'membership-1' },
            ),
        );
      if (missing === 'project')
        f.db.research_projects.findFirst.mockResolvedValue(null);
      if (missing === 'staff') f.db.staff.findFirst.mockResolvedValue(null);
      await expect(service.decide(context, command())).rejects.toMatchObject({
        response: { code: 'RESEARCH_GOVERNANCE_SUBJECT_NOT_FOUND' },
      });
      expect(f.db.research_panel_members.create).not.toHaveBeenCalled();
    },
  );

  it('exact replay returns the old receipt after rechecking current authority', async () => {
    const c = command();
    const prior = {
      id: 'old-decision',
      actor_id: context.userId,
      request_content: governanceContent(c),
    };
    f.db.research_governance_decisions.findFirst.mockResolvedValue(prior);
    await expect(service.decide(context, c)).resolves.toEqual(prior);
    expect(f.db.access_grants.findMany).toHaveBeenCalledTimes(1);
    expect(f.db.research_governance_decisions.create).not.toHaveBeenCalled();
  });

  it.each(['content', 'actor'])(
    'a replay with different %s conflicts without any write',
    async (difference) => {
      const c = command();
      f.db.research_governance_decisions.findFirst.mockResolvedValue({
        actor_id: difference === 'actor' ? 'another' : context.userId,
        request_content:
          difference === 'content' ? 'other' : governanceContent(c),
      });
      await expect(service.decide(context, c)).rejects.toMatchObject({
        response: { code: 'RESEARCH_GOVERNANCE_INTENT_CONFLICT' },
      });
      expect(f.db.research_governance_decisions.create).not.toHaveBeenCalled();
    },
  );

  it('refuses backdated decisions without rewriting history', async () => {
    await expect(
      service.decide(context, {
        ...command(),
        validFrom: new Date('2020-01-01T00:00:00Z'),
      }),
    ).rejects.toMatchObject({
      response: { code: 'RESEARCH_GOVERNANCE_BACKDATE_REFUSED' },
    });
  });

  it.each([null, 'before', 'after', 'window'])(
    'refuses missing or mismatched ending base %s',
    async (variant) => {
      const c = command('end');
      f.db.research_governance_decisions.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(
          variant === null
            ? null
            : {
                resource_id: 'original-1',
                valid_from: variant === 'before' ? c.validTo : now,
                valid_to:
                  variant === 'after'
                    ? c.validFrom
                    : variant === 'window'
                      ? new Date('2028-01-01T00:00:00Z')
                      : c.validTo,
              },
        );
      await expect(service.decide(context, c)).rejects.toMatchObject({
        response: { code: 'RESEARCH_GOVERNANCE_BASE_CONFLICT' },
      });
    },
  );

  it.each(['P2002', 'P2034'])(
    '%s concurrency refuses with a stable retry instead of fake success',
    async (code) => {
      f.root.$transaction.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('concurrent change', {
          code,
          clientVersion: 'test',
        }),
      );
      await expect(service.decide(context, command())).rejects.toMatchObject({
        response: { code: 'RESEARCH_GOVERNANCE_RETRY' },
      });
    },
  );

  it('a failed audit propagates out of the transaction', async () => {
    jest
      .mocked(writeAuditWithFact)
      .mockRejectedValueOnce(new Error('audit refused'));
    await expect(service.decide(context, command())).rejects.toThrow(
      'audit refused',
    );
  });

  it('the ending reader has exact tenant, school, resource and effective boundary', async () => {
    await expect(ending.isEnded(context, 'school-1', 'panel-1')).resolves.toBe(
      false,
    );
    f.db.research_governance_decisions.findFirst.mockResolvedValue({
      id: 'end-1',
    });
    await expect(
      ending.isEnded(context, 'school-1', 'panel-1', now),
    ).resolves.toBe(true);
    expect(
      f.db.research_governance_decisions.findFirst,
    ).toHaveBeenLastCalledWith({
      where: {
        tenant_id: 'tenant-1',
        organization_id: 'school-1',
        resource_id: 'panel-1',
        action: { in: ['end', 'revoke'] },
        valid_from: { lte: now },
      },
      select: { id: true },
    });
  });

  it.each([
    { action: 'wrong' },
    { organizationId: '' },
    { subjectUserId: '' },
    { intentId: '' },
    { reason: ' ' },
    { evidence: '' },
    { provenance: '' },
    { validFrom: new Date('invalid') },
    { validTo: new Date('invalid') },
    { validTo: now },
    { projectId: '' },
    { capability: 'research.grant.issue' },
    { supersedesId: 'unexpected' },
  ])(
    'invalid appointment input %p is refused before a transaction',
    async (change) => {
      await expect(
        service.decide(context, Object.assign(command(), change)),
      ).rejects.toMatchObject({
        response: { code: 'RESEARCH_GOVERNANCE_INPUT_INVALID' },
      });
      expect(f.root.$transaction).not.toHaveBeenCalled();
    },
  );

  it.each([{ projectId: 'not-allowed' }, { capability: 'unknown' }])(
    'invalid capability input %p is refused',
    async (change) => {
      await expect(
        service.decide(context, { ...command('issue'), ...change }),
      ).rejects.toMatchObject({
        response: { code: 'RESEARCH_GOVERNANCE_INPUT_INVALID' },
      });
    },
  );
});
