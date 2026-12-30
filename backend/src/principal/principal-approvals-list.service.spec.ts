import { Test, TestingModule } from '@nestjs/testing';
import { PrincipalApprovalsListService } from './principal-approvals-list.service';
import { PrismaService } from '../prisma/prisma.service';
import { WORK_LEAVE_GRANTS } from '../common/capabilities/work-and-leave.capabilities';

describe('PrincipalApprovalsListService', () => {
  let service: PrincipalApprovalsListService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn(), findFirst: jest.fn() },
    assessments: { findMany: jest.fn() },
    leave_requests: { findMany: jest.fn() },
    staff: { findMany: jest.fn() },
    communications: { findMany: jest.fn() },
  };
  const grants = { scopeFor: jest.fn() };

  beforeEach(async () => {
    grants.scopeFor.mockResolvedValue({
      tenantWide: false,
      organizationIds: ['school-a-tag'],
    });
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PrincipalApprovalsListService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: WORK_LEAVE_GRANTS, useValue: grants },
      ],
    }).compile();
    service = module.get<PrincipalApprovalsListService>(
      PrincipalApprovalsListService,
    );
  });

  afterEach(() => jest.clearAllMocks());

  const withTenant = () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({
      tenant_id: 't-1',
      organization_id: 'school-a-tag',
      school_id: 'legacy-school-a-tag',
    });
    mockPrisma.user_roles.findFirst.mockResolvedValue(null);
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { organization_id: 'school-a-tag' },
    ]);
  };
  const noTenant = () => mockPrisma.profiles.findUnique.mockResolvedValue(null);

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
        { id: 'a1', max_marks_exact: null, name: 'Mid', terms: { name: 'T1' } },
        { id: 'a2', max_marks_exact: null, name: 'End', terms: null },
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
    it('fails closed when the caller has no tenant', async () => {
      noTenant();
      await expect(service.pendingLeaveRequests('u-1')).rejects.toThrow(
        'Principal approval scope is unavailable',
      );
      expect(mockPrisma.leave_requests.findMany).not.toHaveBeenCalled();
    });

    it('maps governed requester identity while redacting protected detail', async () => {
      withTenant();
      const start = new Date('2026-01-01');
      const end = new Date('2026-01-05');
      const created = new Date('2026-01-01T09:00:00Z');
      mockPrisma.leave_requests.findMany.mockResolvedValue([
        {
          id: 'l1',
          staff_id: 's1',
          organization_id: 'school-a-tag',
          category: 'annual',
          start_date: start,
          end_date: end,
          leave_type: 'annual',
          reason: 'holiday',
          status: 'pending',
          created_at: created,
          staff: { profiles: { full_name: 'Jane Doe' } },
        },
        {
          id: 'l2',
          staff_id: 's2',
          organization_id: 'school-a-tag',
          category: 'absence',
          start_date: start,
          end_date: end,
          leave_type: 'sick',
          reason: 'flu',
          status: null,
          created_at: created,
          staff: { profiles: null },
        },
        {
          id: 'l3',
          staff_id: 's3',
          organization_id: 'school-a-tag',
          category: 'absence',
          start_date: start,
          end_date: end,
          leave_type: 'sick',
          reason: 'flu',
          status: 'pending',
          created_at: created,
          staff: null,
        },
      ]);
      mockPrisma.staff.findMany.mockResolvedValue([
        {
          id: 's1',
          organization_id: 'school-a-tag',
          profiles: { full_name: 'Jane Doe' },
        },
        { id: 's2', organization_id: 'school-a-tag', profiles: null },
      ]);
      const res = await service.pendingLeaveRequests('u-1');
      expect(res[0].staff).toEqual({ profiles: { full_name: 'Jane Doe' } });
      expect(res[1].status).toBe('pending');
      expect(res[1].staff).toEqual({ profiles: null });
      expect(res[2].staff).toBeNull();
      expect(mockPrisma.leave_requests.findMany.mock.calls[0][0].where).toEqual(
        {
          tenant_id: 't-1',
          provenance: 'NATIVE',
          policy_version_id: { not: null },
          state: { in: ['REQUESTED', 'APPEALED'] },
          organization_id: { in: ['school-a-tag'] },
        },
      );
      expect(res.every((row) => row.reason === '')).toBe(true);
      expect(res[1].leave_type).toBe('absence');
    });

    it('defaults a null full_name to an empty string', async () => {
      withTenant();
      mockPrisma.leave_requests.findMany.mockResolvedValue([
        {
          id: 'l4',
          staff_id: 's4',
          organization_id: 'school-a-tag',
          category: 'annual',
          start_date: new Date(),
          end_date: new Date(),
          leave_type: 'annual',
          reason: 'r',
          status: 'pending',
          created_at: new Date(),
          staff: { profiles: { full_name: null } },
        },
      ]);
      mockPrisma.staff.findMany.mockResolvedValue([
        {
          id: 's4',
          organization_id: 'school-a-tag',
          profiles: { full_name: null },
        },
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
