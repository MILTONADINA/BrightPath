import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CommunicationApprovalsService } from './communication-approvals.service';
import { PrismaService } from '../prisma/prisma.service';
import { ApprovalDecision } from './dto/comm-approval.dto';
import type { ApprovalRouteAuthority } from './communication-approval-scope.helper';

const TENANT = '00000000-0000-4000-8000-000000000001';
const SCHOOL_A = '00000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '00000000-0000-4000-8000-00000000000b';
const APPROVAL = '00000000-0000-4000-8000-000000000101';
const TEMPLATE = '00000000-0000-4000-8000-000000000201';
const REQUESTER = '00000000-0000-4000-8000-000000000301';
const REVIEWER = '00000000-0000-4000-8000-000000000302';
const SCHOOL_SCOPE = { tenantWide: false, organizationIds: [SCHOOL_A] };
const TENANT_WIDE = { tenantWide: true, organizationIds: [] };
const AUTHORITY: ApprovalRouteAuthority = {
  userId: REVIEWER,
  organizationScope: SCHOOL_SCOPE,
  authorizedRoleRows: [{ role: 'principal', organization_id: SCHOOL_A }],
  authorizedRoles: ['principal'],
};
const CREATE_AUTHORITY: ApprovalRouteAuthority = {
  ...AUTHORITY,
  userId: REQUESTER,
};

const approval = (over: Record<string, unknown> = {}) => ({
  id: APPROVAL,
  tenant_id: TENANT,
  message_id: TEMPLATE,
  requested_by: REQUESTER,
  reviewer_role: 'principal',
  reviewer_id: null,
  status: 'pending',
  rejection_reason: null,
  expires_at: null,
  reviewed_at: null,
  reviewed_by: null,
  created_at: new Date('2026-06-05T10:00:00.000Z'),
  updated_at: new Date('2026-06-05T10:00:00.000Z'),
  ...over,
});

function sqlText(sql: Prisma.Sql): string {
  return sql.strings.join('?').replace(/\s+/g, ' ').trim();
}

describe('CommunicationApprovalsService', () => {
  let service: CommunicationApprovalsService;
  let prisma: {
    $queryRaw: jest.Mock;
    profiles: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      $queryRaw: jest.fn().mockImplementation((sql: Prisma.Sql) => {
        const text = sqlText(sql);
        if (text.includes('COUNT(*)')) return [{ total: 1n }];
        if (text.startsWith('INSERT')) return [approval()];
        if (text.startsWith('UPDATE')) {
          return [approval({ status: 'approved', reviewed_by: REVIEWER })];
        }
        if (text.startsWith('SELECT approval.id')) return [{ id: APPROVAL }];
        return [
          approval({
            _template_body: 'Hello',
            _template_subject: 'Welcome',
          }),
        ];
      }),
      profiles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: REQUESTER, full_name: 'Jane Doe' }]),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommunicationApprovalsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(CommunicationApprovalsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns an empty scoped page without issuing requester joins', async () => {
    prisma.$queryRaw.mockImplementation((sql: Prisma.Sql) =>
      sqlText(sql).includes('COUNT(*)') ? [{ total: 0n }] : [],
    );

    await expect(service.list(TENANT, SCHOOL_SCOPE)).resolves.toEqual({
      data: [],
      meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
    });
    expect(prisma.profiles.findMany).not.toHaveBeenCalled();
  });

  it('filters before pagination by the template school and tenant', async () => {
    await service.list(TENANT, SCHOOL_SCOPE);

    const listSql = prisma.$queryRaw.mock.calls[0][0] as Prisma.Sql;
    expect(sqlText(listSql)).toContain(
      'template.organization_id IN (?) ORDER BY approval.created_at',
    );
    expect(listSql.values).toEqual(
      expect.arrayContaining([TENANT, 'pending', SCHOOL_A, 101]),
    );
    expect(listSql.values).not.toContain(SCHOOL_B);
    const countSql = prisma.$queryRaw.mock.calls[1][0] as Prisma.Sql;
    expect(sqlText(countSql)).toContain('template.organization_id IN (?)');
    expect(countSql.values).toEqual(
      expect.arrayContaining([TENANT, 'pending', SCHOOL_A]),
    );
  });

  it('requires a cursor row to belong to the same tenant, status, and school scope', async () => {
    const after = Buffer.from(
      JSON.stringify({ version: 3, id: APPROVAL, position: 'at' }),
    ).toString('base64url');

    await service.list(TENANT, SCHOOL_SCOPE, { after, limit: 20 });

    const sql = prisma.$queryRaw.mock.calls[0][0] as Prisma.Sql;
    const text = sqlText(sql);
    expect(text).toContain('cursor_row.tenant_id = ?::uuid');
    expect(text).toContain('cursor_row.status = ?');
    expect(text).toContain('cursor_template.organization_id IN (?)');
    expect(sql.values.filter((value) => value === SCHOOL_A)).toHaveLength(2);
    expect(sql.values.filter((value) => value === TENANT)).toHaveLength(4);
  });

  it('retains tenant-wide access and honours explicit status + page limits', async () => {
    await service.list(TENANT, TENANT_WIDE, {
      status: 'approved',
      page: 2,
      limit: 7,
    });

    const listSql = prisma.$queryRaw.mock.calls[0][0] as Prisma.Sql;
    expect(sqlText(listSql)).not.toContain('template.organization_id IN');
    expect(sqlText(listSql)).toContain('OFFSET ? LIMIT ?');
    expect(listSql.values).toEqual(
      expect.arrayContaining([TENANT, 'approved', 7, 7]),
    );
  });

  it('composes the joined template preview and tenant-scoped requester', async () => {
    const [item] = (await service.list(TENANT, SCHOOL_SCOPE)).data;

    expect(item.communication).toEqual({
      body: 'Hello',
      subject: 'Welcome',
      recipients: [{ count: 0 }],
    });
    expect(item.requested_by_profile.full_name).toBe('Jane Doe');
    expect(item.created_at).toBe('2026-06-05T10:00:00.000Z');
    expect(item).not.toHaveProperty('_template_body');
    expect(prisma.profiles.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: [REQUESTER] }, tenant_id: TENANT },
      }),
    );
  });

  it('atomically reviews and returns the winning terminal verdict', async () => {
    const result = await service.review(TENANT, APPROVAL, AUTHORITY, {
      status: ApprovalDecision.APPROVED,
    });

    expect(result.status).toBe('approved');
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    expect(sqlText(prisma.$queryRaw.mock.calls[0][0])).toContain(
      'UPDATE public.message_approvals AS approval SET status = ?',
    );
  });

  it('allows exactly one winner when two reviewers race the same pending row', async () => {
    let claimed = false;
    prisma.$queryRaw.mockImplementation((sql: Prisma.Sql) => {
      const text = sqlText(sql);
      if (text.startsWith('UPDATE')) {
        if (claimed) return [];
        claimed = true;
        return [approval({ status: 'approved', reviewed_by: REVIEWER })];
      }
      if (text.startsWith('SELECT approval.id')) return [{ id: APPROVAL }];
      return [];
    });

    const decisions = await Promise.allSettled([
      service.review(TENANT, APPROVAL, AUTHORITY, {
        status: ApprovalDecision.APPROVED,
      }),
      service.review(TENANT, APPROVAL, AUTHORITY, {
        status: ApprovalDecision.REJECTED,
        rejectionReason: 'late',
      }),
    ]);

    expect(
      decisions.filter(({ status }) => status === 'fulfilled'),
    ).toHaveLength(1);
    const rejected = decisions.find(({ status }) => status === 'rejected');
    expect(rejected).toMatchObject({ reason: expect.any(ConflictException) });
  });

  it('404s when the approval is absent from the route-authorized school', async () => {
    prisma.$queryRaw.mockResolvedValue([]);

    await expect(
      service.review(TENANT, APPROVAL, AUTHORITY, {
        status: ApprovalDecision.REJECTED,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('creates from a template in the caller school in one INSERT SELECT', async () => {
    const expiresAt = '2026-07-01T00:00:00.000Z';
    const result = await service.create(TENANT, CREATE_AUTHORITY, {
      messageId: TEMPLATE,
      reviewerRole: 'principal',
      expiresAt,
    });

    expect(result.created_at).toBe('2026-06-05T10:00:00.000Z');
    const sql = prisma.$queryRaw.mock.calls[0][0] as Prisma.Sql;
    expect(sqlText(sql)).toContain(
      'INSERT INTO public.message_approvals AS approval',
    );
    expect(sqlText(sql)).toContain('template.organization_id IN (?)');
    expect(sql.values).toEqual(
      expect.arrayContaining([
        TENANT,
        REQUESTER,
        'principal',
        new Date(expiresAt),
        TEMPLATE,
        SCHOOL_A,
      ]),
    );
  });

  it('rejects a missing or out-of-school template without inserting', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([]);

    await expect(
      service.create(TENANT, CREATE_AUTHORITY, {
        messageId: TEMPLATE,
        reviewerRole: 'principal',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
