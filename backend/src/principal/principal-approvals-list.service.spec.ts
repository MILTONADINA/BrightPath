import { Test, TestingModule } from '@nestjs/testing';
import { PrincipalApprovalsListService } from './principal-approvals-list.service';
import { PrismaService } from '../prisma/prisma.service';
import { FeatureFlagsService } from '../feature-flags/feature-flags.service';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PrincipalApprovalsPageQueryDto } from './dto/principal-approvals-page.dto';
import { WL_CODES } from '../common/graph-work-and-leave-policy-helper';
import type { WorkLeaveException } from '../staff/dto/work-and-leave.dto';

describe('PrincipalApprovalsListService', () => {
  let service: PrincipalApprovalsListService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn(), findFirst: jest.fn() },
    assessments: { findMany: jest.fn(), count: jest.fn() },
    staff_leave_requests: { findMany: jest.fn(), count: jest.fn() },
    communications: { findMany: jest.fn() },
  };
  const mockFlags = { isEnabled: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PrincipalApprovalsListService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: FeatureFlagsService, useValue: mockFlags },
      ],
    }).compile();
    service = module.get<PrincipalApprovalsListService>(
      PrincipalApprovalsListService,
    );
  });

  afterEach(() => jest.resetAllMocks());

  const withTenant = () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({
      tenant_id: 't-1',
      organization_id: 'school-a-tag',
      school_id: 'legacy-school-a-tag',
    });
    mockPrisma.user_roles.findFirst.mockResolvedValue(null);
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: 'school-a-tag' },
    ]);
  };
  const noTenant = () => mockPrisma.profiles.findUnique.mockResolvedValue(null);

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('pendingAssessments', () => {
    it('fails closed and does not query when the caller has no tenant', async () => {
      noTenant();
      await expect(service.pendingAssessments('u-1', {})).rejects.toThrow(
        'Principal approval scope is unavailable',
      );
      expect(mockPrisma.assessments.findMany).not.toHaveBeenCalled();
    });

    it('scopes to the tenant and normalises a null terms relation', async () => {
      withTenant();
      mockPrisma.assessments.findMany.mockResolvedValue([
        { id: 'a1', name: 'Mid', terms: { name: 'T1' } },
        { id: 'a2', name: 'End', terms: null },
      ]);
      const res = await service.pendingAssessments('u-1', {});
      expect(res.data).toEqual([
        { id: 'a1', name: 'Mid', terms: { name: 'T1' } },
        { id: 'a2', name: 'End', terms: null },
      ]);
      const arg = mockPrisma.assessments.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({
        tenant_id: 't-1',
        classes: { is: { organization_id: { in: ['school-a-tag'] } } },
        is_published: false,
        status: { in: ['pending', 'submitted'] },
      });
      expect(arg.take).toBe(26);
      expect(arg.orderBy).toEqual([{ created_at: 'desc' }, { id: 'desc' }]);
    });
  });

  describe('pendingLeaveRequests', () => {
    const start = new Date('2026-01-01');
    const end = new Date('2026-01-05');
    const created = new Date('2026-01-01T09:00:00Z');
    const row = (extra: Record<string, unknown> = {}) => ({
      id: 'l1',
      start_date: start,
      end_date: end,
      leave_type: 'annual',
      reason_category: 'FAMILY',
      status: 'pending',
      version: 3,
      created_at: created,
      staff: { profiles: { full_name: 'Jane Doe' } },
      ...extra,
    });
    const hr = (on = true) => mockFlags.isEnabled.mockResolvedValue(on);
    const grants = (...rows: Array<[string, string | null]>) =>
      mockPrisma.user_roles.findMany.mockImplementation((query) =>
        rows
          .filter(
            ([role, organization_id]) =>
              !query.where.role ||
              (organization_id !== null && query.where.role.in.includes(role)),
          )
          .map(([role, organization_id]) => ({ role, organization_id })),
      );

    it('fails closed when the caller has no tenant', async () => {
      noTenant();
      await expect(service.pendingLeaveRequests('u-1', {})).rejects.toThrow(
        'Principal approval scope is unavailable',
      );
      expect(mockFlags.isEnabled).not.toHaveBeenCalled();
      expect(mockPrisma.staff_leave_requests.findMany).not.toHaveBeenCalled();
    });

    it('is absent (a byte-identical 404) while the HR flag is off, before any read', async () => {
      withTenant();
      hr(false);
      const refusal = await service
        .pendingLeaveRequests('u-1', {})
        .catch((e: WorkLeaveException) => e);
      expect(refusal).toMatchObject({ code: WL_CODES.DISABLED });
      expect((refusal as WorkLeaveException).getStatus()).toBe(404);
      expect(mockFlags.isEnabled).toHaveBeenCalledWith(
        'staff.hr.enabled',
        't-1',
      );
      expect(mockPrisma.user_roles.findMany).not.toHaveBeenCalled();
      expect(mockPrisma.staff_leave_requests.findMany).not.toHaveBeenCalled();
    });

    it('is unavailable (503) when the flag store cannot answer, never an implicit yes', async () => {
      withTenant();
      mockFlags.isEnabled.mockRejectedValue(new Error('flag store down'));
      const refusal = await service
        .pendingLeaveRequests('u-1', {})
        .catch((e: WorkLeaveException) => e);
      expect(refusal).toMatchObject({ code: WL_CODES.AUTHORITY_UNAVAILABLE });
      expect((refusal as WorkLeaveException).getStatus()).toBe(503);
      expect(mockPrisma.staff_leave_requests.findMany).not.toHaveBeenCalled();
    });

    it('lists only the leaves the caller manages, keyed on the request school and never the staff member current school; a NULL-scope role row grants none', async () => {
      withTenant();
      hr();
      grants(
        ['principal', 'org-1'],
        ['hod', 'org-2'],
        ['teacher', 'org-3'],
        ['admin', null],
      );
      mockPrisma.staff_leave_requests.findMany.mockResolvedValue([row()]);
      await service.pendingLeaveRequests('u-1', {});
      expect(
        mockPrisma.staff_leave_requests.findMany.mock.calls[0][0].where,
      ).toEqual({
        tenant_id: 't-1',
        organization_id: { in: ['org-1', 'org-2'] },
        status: 'pending',
      });

      // a caller whose only grant is NULL-scope manages no leaf: nothing is listed
      grants(['admin', null], ['principal', null]);
      mockPrisma.staff_leave_requests.findMany.mockClear();
      mockPrisma.staff_leave_requests.findMany.mockResolvedValue([]);
      await expect(service.pendingLeaveRequests('u-1', {})).rejects.toThrow(
        'Principal approval scope is unavailable',
      );
      expect(mockPrisma.staff_leave_requests.findMany).not.toHaveBeenCalled();
    });

    it('never widens leave access from a tenant-wide approval grant without managed leaves', async () => {
      withTenant();
      hr();
      grants(['admin', null]);
      mockPrisma.user_roles.findFirst.mockResolvedValue({ id: 'tenant-grant' });
      mockPrisma.staff_leave_requests.findMany.mockResolvedValue([]);

      await expect(
        service.pendingLeaveRequests('u-1', {}),
      ).resolves.toMatchObject({
        data: [],
      });
      expect(
        mockPrisma.staff_leave_requests.findMany.mock.calls[0][0].where,
      ).toEqual({
        tenant_id: 't-1',
        organization_id: { in: [] },
        status: 'pending',
      });
    });

    it('carries the leave category and dates, never the free-text reason (field level)', async () => {
      withTenant();
      hr();
      grants(['principal', 'org-1']);
      mockPrisma.staff_leave_requests.findMany.mockResolvedValue([
        // even a row that somehow carries the free text must not leak it
        row({ reason: 'Funeral of my mother - cancer' }),
      ]);
      const res = await service.pendingLeaveRequests('u-1', {});
      const select =
        mockPrisma.staff_leave_requests.findMany.mock.calls[0][0].select;
      expect(select.reason_category).toBe(true);
      expect(select).not.toHaveProperty('reason');
      expect(res.data[0]).toMatchObject({ reason_category: 'FAMILY' });
      expect(res.data[0]).not.toHaveProperty('reason');
      expect(JSON.stringify(res)).not.toMatch(/Funeral|cancer/);
    });

    it('selects and returns the head version the approver reviews, so /decisions can send expected_version', async () => {
      withTenant();
      hr();
      grants(['principal', 'org-1']);
      mockPrisma.staff_leave_requests.findMany.mockResolvedValue([row()]);
      const res = await service.pendingLeaveRequests('u-1', {});
      expect(
        mockPrisma.staff_leave_requests.findMany.mock.calls[0][0].select
          .version,
      ).toBe(true);
      expect(res.data[0]).toMatchObject({ version: 3 });
    });

    it('maps requester name and defaults missing status/staff', async () => {
      withTenant();
      hr();
      grants(['principal', 'org-1']);
      mockPrisma.staff_leave_requests.findMany.mockResolvedValue([
        row(),
        row({ id: 'l2', status: null, staff: { profiles: null } }),
        row({ id: 'l3', staff: null }),
      ]);
      const res = await service.pendingLeaveRequests('u-1', {});
      expect(res.data[0].staff).toEqual({
        profiles: { full_name: 'Jane Doe' },
      });
      expect(res.data[1].status).toBe('pending');
      expect(res.data[1].staff).toEqual({ profiles: null });
      expect(res.data[2].staff).toBeNull();
      expect(
        mockPrisma.staff_leave_requests.findMany.mock.calls[0][0].where,
      ).toEqual({
        tenant_id: 't-1',
        status: 'pending',
        organization_id: { in: ['org-1'] },
      });
    });

    it('defaults a null full_name to an empty string', async () => {
      withTenant();
      hr();
      grants(['principal', 'org-1']);
      mockPrisma.staff_leave_requests.findMany.mockResolvedValue([
        row({ staff: { profiles: { full_name: null } } }),
      ]);
      const res = await service.pendingLeaveRequests('u-1', {});
      expect(res.data[0].staff).toEqual({ profiles: { full_name: '' } });
    });

    it('uses the server-observed School A role binding and never a client-selected sibling', async () => {
      withTenant();
      mockPrisma.assessments.findMany.mockResolvedValue([
        { id: 'assessment-school-a-tag', name: 'School A tagged', terms: null },
      ]);

      const rows = await service.pendingAssessments('principal-a-tag', {});

      expect(rows.data).not.toHaveLength(0);
      expect(rows.data[0].id).toBe('assessment-school-a-tag');
      expect(mockPrisma.assessments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 't-1',
            classes: {
              is: { organization_id: { in: ['school-a-tag'] } },
            },
          }),
        }),
      );
    });

    it('preserves tenant-wide approval reads for an explicit organization admin', async () => {
      withTenant();
      mockPrisma.user_roles.findFirst
        .mockReset()
        .mockResolvedValueOnce({ id: 'tenant-grant-tag' })
        .mockResolvedValueOnce(null);
      mockPrisma.user_roles.findMany.mockReset().mockResolvedValue([]);
      mockPrisma.assessments.findMany.mockResolvedValue([
        { id: 'network-assessment-tag', name: 'Network tagged', terms: null },
      ]);

      const rows = await service.pendingAssessments('network-admin-tag', {});

      expect(rows.data).not.toHaveLength(0);
      expect(mockPrisma.assessments.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: 't-1',
        is_published: false,
        status: { in: ['pending', 'submitted'] },
      });
    });
  });

  describe('pagination', () => {
    const leaveRow = (id: string) => ({
      id,
      start_date: new Date('2026-01-01'),
      end_date: new Date('2026-01-02'),
      leave_type: 'annual',
      reason_category: null,
      status: 'pending',
      created_at: new Date('2026-01-01T09:00:00Z'),
      staff: null,
    });

    it.each([
      [undefined, 26],
      [10, 11],
      [100, 101],
      [5000, 101],
      [0, 2],
    ])(
      'reads one page of limit %s as take %s: never an unbounded read',
      async (limit, take) => {
        withTenant();
        mockPrisma.assessments.findMany.mockResolvedValue([]);
        mockPrisma.assessments.count.mockResolvedValue(0);

        const res = await service.pendingAssessments('u-1', { limit });

        expect(mockPrisma.assessments.findMany.mock.calls[0][0].take).toBe(
          take,
        );
        expect(res.meta).toMatchObject({ hasMore: false, nextCursor: null });
      },
    );

    it('returns the {data, meta} envelope with a cursor to the first unreturned assessment', async () => {
      withTenant();
      mockPrisma.assessments.findMany.mockResolvedValue([
        { id: 'a1', terms: null },
        { id: 'a2', terms: null },
        { id: 'a3', terms: null },
      ]);
      mockPrisma.assessments.count.mockResolvedValue(3);

      const first = await service.pendingAssessments('u-1', { limit: 2 });

      expect(first.data.map((r) => r.id)).toEqual(['a1', 'a2']);
      expect(first.meta).toMatchObject({ total: 3, limit: 2, hasMore: true });
      mockPrisma.assessments.findMany.mockResolvedValue([
        { id: 'a3', terms: null },
      ]);
      await service.pendingAssessments('u-1', {
        limit: 2,
        after: first.meta.nextCursor as string,
      });
      expect(mockPrisma.assessments.findMany.mock.calls[1][0]).toMatchObject({
        cursor: { id: 'a3' },
        skip: 0,
      });
    });

    it('pages leave requests the same way, counting under the same scope predicate', async () => {
      withTenant();
      mockFlags.isEnabled.mockResolvedValue(true);
      mockPrisma.user_roles.findMany.mockImplementation((query) =>
        query.where.role
          ? [{ role: 'principal', organization_id: 'org-1' }]
          : [],
      );
      mockPrisma.staff_leave_requests.findMany.mockResolvedValue([
        leaveRow('l1'),
        leaveRow('l2'),
      ]);
      mockPrisma.staff_leave_requests.count.mockResolvedValue(2);

      const res = await service.pendingLeaveRequests('u-1', { limit: 1 });

      expect(res.data).toHaveLength(1);
      expect(res.meta).toMatchObject({ total: 2, hasMore: true });
      const { where, take } =
        mockPrisma.staff_leave_requests.findMany.mock.calls[0][0];
      expect(take).toBe(2);
      expect(mockPrisma.staff_leave_requests.count).toHaveBeenCalledWith({
        where,
      });
    });

    it('rejects a malformed cursor', async () => {
      withTenant();
      await expect(
        service.pendingAssessments('u-1', { after: 'not-a-cursor' }),
      ).rejects.toThrow('Invalid pagination cursor');
    });
  });

  describe('PrincipalApprovalsPageQueryDto', () => {
    const check = (query: object) =>
      validate(plainToInstance(PrincipalApprovalsPageQueryDto, query));

    it('accepts 1..100 and rejects above the page cap, below 1 and non-integers', async () => {
      await expect(check({ limit: '100' })).resolves.toHaveLength(0);
      await expect(check({})).resolves.toHaveLength(0);
      await expect(check({ limit: '101' })).resolves.not.toHaveLength(0);
      await expect(check({ limit: '0' })).resolves.not.toHaveLength(0);
      await expect(check({ limit: '1.5' })).resolves.not.toHaveLength(0);
    });
  });

  describe('recentCommunications', () => {
    it('fails closed when the caller has no tenant', async () => {
      noTenant();
      await expect(service.recentCommunications('u-1')).rejects.toThrow(
        'Principal approval scope is unavailable',
      );
      expect(mockPrisma.communications.findMany).not.toHaveBeenCalled();
    });

    it('omits tenant-only communications for a school-scoped caller', async () => {
      withTenant();

      await expect(service.recentCommunications('u-1')).resolves.toEqual([]);
      expect(mockPrisma.communications.findMany).not.toHaveBeenCalled();
    });

    it('derives channel from type and returns metadata null', async () => {
      withTenant();
      mockPrisma.user_roles.findFirst
        .mockReset()
        .mockResolvedValueOnce({ id: 'tenant-grant-tag' })
        .mockResolvedValueOnce(null);
      mockPrisma.user_roles.findMany.mockReset().mockResolvedValue([]);
      const created = new Date('2026-02-02T10:00:00Z');
      mockPrisma.communications.findMany.mockResolvedValue([
        {
          id: 'c1',
          subject: 'Notice',
          type: 'email',
          status: 'sent',
          created_at: created,
        },
        {
          id: 'c2',
          subject: null,
          type: 'sms',
          status: null,
          created_at: null,
        },
      ]);
      const res = await service.recentCommunications('u-1');
      expect(res[0]).toEqual({
        id: 'c1',
        subject: 'Notice',
        channel: 'email',
        status: 'sent',
        created_at: created.toISOString(),
        metadata: null,
      });
      expect(res[1]).toEqual({
        id: 'c2',
        subject: null,
        channel: 'sms',
        status: '',
        created_at: null,
        metadata: null,
      });
      const arg = mockPrisma.communications.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({ tenant_id: 't-1' });
      expect(arg.take).toBe(20);
    });
  });
});
