import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  approvalExistsInScope,
  approvalAuthorityFromRequest,
  createApprovalInScope,
  reviewApprovalInScope,
  type ApprovalRouteAuthority,
} from './communication-approval-scope.helper';
import { ApprovalDecision } from './dto/comm-approval.dto';

const TENANT = '00000000-0000-4000-8000-000000000001';
const SCHOOL_A = '00000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '00000000-0000-4000-8000-00000000000b';
const APPROVAL = '00000000-0000-4000-8000-000000000101';
const TEMPLATE = '00000000-0000-4000-8000-000000000201';
const REQUESTER = '00000000-0000-4000-8000-000000000301';
const REVIEWER = '00000000-0000-4000-8000-000000000302';

const row = (over: Record<string, unknown> = {}) => ({
  id: APPROVAL,
  tenant_id: TENANT,
  message_id: TEMPLATE,
  requested_by: REQUESTER,
  reviewer_role: 'principal',
  reviewer_id: REVIEWER,
  status: 'approved',
  rejection_reason: null,
  expires_at: null,
  reviewed_at: new Date(),
  reviewed_by: REVIEWER,
  created_at: new Date(),
  updated_at: new Date(),
  ...over,
});

function sqlText(sql: Prisma.Sql): string {
  return sql.strings.join('?').replace(/\s+/g, ' ').trim();
}

describe('communication approval scope helper', () => {
  it('derives authority only from RolesGuard-published fields', () => {
    const request = {
      user: { sub: REVIEWER, tenant_id: TENANT },
      organizationScope: {
        tenantWide: false,
        organizationIds: [SCHOOL_A],
      },
      authorizedRoleRows: [{ role: 'principal', organization_id: SCHOOL_A }],
      authorizedRoles: ['principal'],
    } as never;

    expect(approvalAuthorityFromRequest(request)).toEqual({
      userId: REVIEWER,
      organizationScope: request.organizationScope,
      authorizedRoleRows: request.authorizedRoleRows,
      authorizedRoles: request.authorizedRoles,
    });
  });

  it.each([
    { user: { sub: REVIEWER }, authorizedRoleRows: [], authorizedRoles: [] },
    {
      user: { sub: REVIEWER },
      organizationScope: { tenantWide: false, organizationIds: [SCHOOL_A] },
      authorizedRoles: ['principal'],
    },
    {
      user: { sub: REVIEWER },
      organizationScope: { tenantWide: false, organizationIds: [SCHOOL_A] },
      authorizedRoleRows: [{ role: 'principal', organization_id: SCHOOL_A }],
    },
  ])('fails closed when route authority is incomplete', (request) => {
    expect(() => approvalAuthorityFromRequest(request as never)).toThrow(
      ForbiddenException,
    );
  });

  it('creates with tenant and school checks inside one INSERT SELECT', async () => {
    const $queryRaw = jest.fn().mockResolvedValue([row({ status: 'pending' })]);
    const expiresAt = new Date('2026-09-01T00:00:00.000Z');

    await expect(
      createApprovalInScope({ $queryRaw } as never, {
        tenantId: TENANT,
        messageId: TEMPLATE,
        reviewerRole: 'headmaster',
        expiresAt,
        authority: {
          userId: REQUESTER,
          organizationScope: {
            tenantWide: false,
            organizationIds: [SCHOOL_A],
          },
          authorizedRoleRows: [
            { role: 'principal', organization_id: SCHOOL_A },
          ],
          authorizedRoles: ['principal'],
        },
      }),
    ).resolves.toMatchObject({ status: 'pending' });

    expect($queryRaw).toHaveBeenCalledTimes(1);
    const sql = $queryRaw.mock.calls[0][0] as Prisma.Sql;
    const text = sqlText(sql);
    expect(text).toContain('INSERT INTO public.message_approvals AS approval');
    expect(text).toContain('template.id = ?::uuid');
    expect(text).toContain('template.tenant_id = ?::uuid');
    expect(text).toContain('template.organization_id IN (?)');
    expect(text).toContain('FOR SHARE OF template');
    expect(sql.values).toEqual(
      expect.arrayContaining([
        TENANT,
        REQUESTER,
        'principal',
        expiresAt,
        TEMPLATE,
        SCHOOL_A,
      ]),
    );
  });

  it('rejects an unrecognized designated role before touching the database', async () => {
    const $queryRaw = jest.fn();
    await expect(
      createApprovalInScope({ $queryRaw } as never, {
        tenantId: TENANT,
        messageId: TEMPLATE,
        reviewerRole: 'client-invented-super-role',
        authority: {
          userId: REQUESTER,
          organizationScope: { tenantWide: true, organizationIds: [] },
          authorizedRoleRows: [{ role: 'principal', organization_id: null }],
          authorizedRoles: ['principal'],
        },
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect($queryRaw).not.toHaveBeenCalled();
  });

  it('retains the legitimate tenant-wide create path without a school filter', async () => {
    const $queryRaw = jest.fn().mockResolvedValue([row({ status: 'pending' })]);
    await expect(
      createApprovalInScope({ $queryRaw } as never, {
        tenantId: TENANT,
        messageId: TEMPLATE,
        reviewerRole: 'principal',
        authority: {
          userId: REQUESTER,
          organizationScope: { tenantWide: true, organizationIds: [] },
          authorizedRoleRows: [{ role: 'teacher', organization_id: null }],
          authorizedRoles: ['teacher'],
        },
      }),
    ).resolves.toMatchObject({ status: 'pending' });

    expect(sqlText($queryRaw.mock.calls[0][0])).not.toContain(
      'template.organization_id IN',
    );
  });

  it('turns an empty school scope into an explicit false SQL predicate', async () => {
    const $queryRaw = jest.fn().mockResolvedValue([]);

    await expect(
      approvalExistsInScope({ $queryRaw } as never, TENANT, APPROVAL, {
        tenantWide: false,
        organizationIds: [],
      }),
    ).resolves.toBe(false);

    expect(sqlText($queryRaw.mock.calls[0][0])).toContain('AND FALSE');
  });

  it('ignores malformed and non-authorizing role rows in the review predicate', async () => {
    const $queryRaw = jest.fn().mockResolvedValue([]);
    const authority = {
      userId: REVIEWER,
      organizationScope: {
        tenantWide: false,
        organizationIds: [SCHOOL_A],
      },
      authorizedRoleRows: [
        { role: 'client-invented-role', organization_id: SCHOOL_A },
        { role: 'teacher', organization_id: SCHOOL_A },
      ],
      authorizedRoles: ['principal'],
    } as unknown as ApprovalRouteAuthority;

    await expect(
      reviewApprovalInScope({ $queryRaw } as never, {
        tenantId: TENANT,
        approvalId: APPROVAL,
        decision: ApprovalDecision.APPROVED,
        authority,
      }),
    ).resolves.toBeNull();

    expect(sqlText($queryRaw.mock.calls[0][0])).toContain('AND FALSE');
  });

  it('binds pending, identity, effective role, expiry, tenant, and school in the terminal CAS', async () => {
    const $queryRaw = jest.fn().mockResolvedValue([row()]);
    const authority: ApprovalRouteAuthority = {
      userId: REVIEWER,
      organizationScope: {
        tenantWide: false,
        organizationIds: [SCHOOL_A],
      },
      authorizedRoleRows: [{ role: 'principal', organization_id: SCHOOL_A }],
      authorizedRoles: ['principal'],
    };

    await expect(
      reviewApprovalInScope({ $queryRaw } as never, {
        tenantId: TENANT,
        approvalId: APPROVAL,
        decision: ApprovalDecision.APPROVED,
        authority,
      }),
    ).resolves.toMatchObject({ status: 'approved' });

    expect($queryRaw).toHaveBeenCalledTimes(1);
    const sql = $queryRaw.mock.calls[0][0] as Prisma.Sql;
    const text = sqlText(sql);
    expect(text).toContain("approval.status = 'pending'");
    expect(text).toContain(
      'approval.reviewer_id IS NULL OR approval.reviewer_id = ?::uuid',
    );
    expect(text).toContain(
      'approval.expires_at IS NULL OR approval.expires_at > clock_timestamp()',
    );
    expect(text).toContain('template.organization_id IN (?)');
    expect(text).toContain('LOWER(BTRIM(approval.reviewer_role)) IN (');
    expect(text).toContain('FOR SHARE OF template');
    expect(text).toContain('RETURNING approval.*');
    expect(sql.values.filter((value) => value === TENANT)).toHaveLength(2);
    expect(sql.values.filter((value) => value === REVIEWER)).toHaveLength(2);
    expect(sql.values).toEqual(
      expect.arrayContaining([APPROVAL, SCHOOL_A, 'principal']),
    );
  });

  it('keeps a reviewer role paired to the school row that grants it', async () => {
    const $queryRaw = jest.fn().mockResolvedValue([row()]);
    const authority: ApprovalRouteAuthority = {
      userId: REVIEWER,
      organizationScope: {
        tenantWide: false,
        organizationIds: [SCHOOL_A, SCHOOL_B],
      },
      authorizedRoleRows: [
        { role: 'principal', organization_id: SCHOOL_A },
        { role: 'owner', organization_id: SCHOOL_B },
      ],
      authorizedRoles: ['principal', 'owner'],
    };

    await reviewApprovalInScope({ $queryRaw } as never, {
      tenantId: TENANT,
      approvalId: APPROVAL,
      decision: ApprovalDecision.APPROVED,
      authority,
    });

    const values = ($queryRaw.mock.calls[0][0] as Prisma.Sql).values;
    const schoolABranch = values.lastIndexOf(SCHOOL_A);
    const schoolBBranch = values.lastIndexOf(SCHOOL_B);
    expect(values[schoolABranch + 1]).toBe('principal');
    expect(values[schoolBBranch + 1]).toBe('owner');
    expect(schoolABranch).toBeLessThan(schoolBBranch);
  });

  it('retains the legitimate tenant-wide review path without a school filter', async () => {
    const $queryRaw = jest.fn().mockImplementation((sql: Prisma.Sql) => {
      const text = sqlText(sql);
      return text.includes('AND FALSE') ? [] : [row()];
    });
    const authority: ApprovalRouteAuthority = {
      userId: REVIEWER,
      organizationScope: { tenantWide: true, organizationIds: [] },
      authorizedRoleRows: [{ role: 'principal', organization_id: null }],
      authorizedRoles: ['principal'],
    };

    await expect(
      reviewApprovalInScope({ $queryRaw } as never, {
        tenantId: TENANT,
        approvalId: APPROVAL,
        decision: ApprovalDecision.APPROVED,
        authority,
      }),
    ).resolves.toMatchObject({ id: APPROVAL });

    const text = sqlText($queryRaw.mock.calls[0][0]);
    expect(text).not.toContain('template.organization_id IN');
    expect(text).not.toContain('AND FALSE');
    expect(text).toContain('AND (( TRUE AND');
  });
});
