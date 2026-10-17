import { Test, TestingModule } from '@nestjs/testing';
import { PrincipalApprovalsListService } from './principal-approvals-list.service';
import { PrismaService } from '../prisma/prisma.service';
import { FeatureFlagsService } from '../feature-flags/feature-flags.service';
import { WL_CODES } from '../common/graph-work-and-leave-policy-helper';
import type { WorkLeaveException } from '../staff/dto/work-and-leave.dto';

describe('PrincipalApprovalsListService', () => {
  let service: PrincipalApprovalsListService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn(), findFirst: jest.fn() },
    assessments: { findMany: jest.fn() },
    staff_leave_requests: { findMany: jest.fn() },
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
      await expect(service.pendingAssessments('u-1')).rejects.toThrow(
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
      const res = await service.pendingAssessments('u-1');
      expect(res).toEqual([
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
      expect(arg.take).toBe(1000);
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
      await expect(service.pendingLeaveRequests('u-1')).rejects.toThrow(
        'Principal approval scope is unavailable',
      );
      expect(mockFlags.isEnabled).not.toHaveBeenCalled();
      expect(mockPrisma.staff_leave_requests.findMany).not.toHaveBeenCalled();
    });

    it('is absent (a byte-identical 404) while the HR flag is off, before any read', async () => {
      withTenant();
      hr(false);
      const refusal = await service
        .pendingLeaveRequests('u-1')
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
        .pendingLeaveRequests('u-1')
        .catch((e: WorkLeaveException) => e);
      expect(refusal).toMatchObject({ code: WL_CODES.AUTHORITY_UNAVAILABLE });
      expect((refusal as WorkLeaveException).getStatus()).toBe(503);
      expect(mockPrisma.staff_leave_requests.findMany).not.toHaveBeenCalled();
    });

    it('lists only the leaves the caller manages; a NULL-scope role row grants none', async () => {
      withTenant();
      hr();
      grants(
        ['principal', 'org-1'],
        ['hod', 'org-2'],
        ['teacher', 'org-3'],
        ['admin', null],
      );
      mockPrisma.staff_leave_requests.findMany.mockResolvedValue([row()]);
      await service.pendingLeaveRequests('u-1');
      expect(
        mockPrisma.staff_leave_requests.findMany.mock.calls[0][0].where,
      ).toEqual({
        tenant_id: 't-1',
        organization_id: { in: ['org-1', 'org-2'] },
        staff: { is: { organization_id: { in: ['org-1'] } } },
        status: 'pending',
      });

      // a caller whose only grant is NULL-scope manages no leaf: nothing is listed
      grants(['admin', null], ['principal', null]);
      mockPrisma.staff_leave_requests.findMany.mockClear();
      mockPrisma.staff_leave_requests.findMany.mockResolvedValue([]);
      await expect(service.pendingLeaveRequests('u-1')).rejects.toThrow(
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

      await expect(service.pendingLeaveRequests('u-1')).resolves.toEqual([]);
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
      const res = await service.pendingLeaveRequests('u-1');
      const select =
        mockPrisma.staff_leave_requests.findMany.mock.calls[0][0].select;
      expect(select.reason_category).toBe(true);
      expect(select).not.toHaveProperty('reason');
      expect(res[0]).toMatchObject({ reason_category: 'FAMILY' });
      expect(res[0]).not.toHaveProperty('reason');
      expect(JSON.stringify(res)).not.toMatch(/Funeral|cancer/);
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
      const res = await service.pendingLeaveRequests('u-1');
      expect(res[0].staff).toEqual({ profiles: { full_name: 'Jane Doe' } });
      expect(res[1].status).toBe('pending');
      expect(res[1].staff).toEqual({ profiles: null });
      expect(res[2].staff).toBeNull();
      expect(
        mockPrisma.staff_leave_requests.findMany.mock.calls[0][0].where,
      ).toEqual({
        tenant_id: 't-1',
        status: 'pending',
        organization_id: { in: ['org-1'] },
        staff: { is: { organization_id: { in: ['org-1'] } } },
      });
    });

    it('defaults a null full_name to an empty string', async () => {
      withTenant();
      hr();
      grants(['principal', 'org-1']);
      mockPrisma.staff_leave_requests.findMany.mockResolvedValue([
        row({ staff: { profiles: { full_name: null } } }),
      ]);
      const res = await service.pendingLeaveRequests('u-1');
      expect(res[0].staff).toEqual({ profiles: { full_name: '' } });
    });

    it('uses the server-observed School A role binding and never a client-selected sibling', async () => {
      withTenant();
      mockPrisma.assessments.findMany.mockResolvedValue([
        { id: 'assessment-school-a-tag', name: 'School A tagged', terms: null },
      ]);

      const rows = await service.pendingAssessments('principal-a-tag');

      expect(rows).not.toHaveLength(0);
      expect(rows[0].id).toBe('assessment-school-a-tag');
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

      const rows = await service.pendingAssessments('network-admin-tag');

      expect(rows).not.toHaveLength(0);
      expect(mockPrisma.assessments.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: 't-1',
        is_published: false,
        status: { in: ['pending', 'submitted'] },
      });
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
