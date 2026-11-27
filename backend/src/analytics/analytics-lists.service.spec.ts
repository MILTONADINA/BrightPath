import { Test, TestingModule } from '@nestjs/testing';
import {
  AnalyticsListsService,
  severityToAlert,
} from './analytics-lists.service';
import { PrismaService } from '../prisma/prisma.service';

describe('severityToAlert', () => {
  it('maps severities to type/priority pairs', () => {
    expect(severityToAlert('critical')).toEqual({
      type: 'error',
      priority: 'high',
    });
    expect(severityToAlert('high')).toEqual({
      type: 'error',
      priority: 'high',
    });
    expect(severityToAlert('medium')).toEqual({
      type: 'warning',
      priority: 'medium',
    });
    expect(severityToAlert('low')).toEqual({ type: 'info', priority: 'low' });
    expect(severityToAlert('anything')).toEqual({
      type: 'info',
      priority: 'low',
    });
  });
});

describe('AnalyticsListsService', () => {
  let service: AnalyticsListsService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    students: { findMany: jest.fn() },
    risk_alerts: { findMany: jest.fn() },
    policy_templates: { findMany: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnalyticsListsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(AnalyticsListsService);
    jest.clearAllMocks();
  });

  describe('recentAlerts', () => {
    it('returns [] with no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      expect(await service.recentAlerts('u1')).toEqual([]);
      expect(prisma.risk_alerts.findMany).not.toHaveBeenCalled();
    });

    it('clamps the limit and maps rows to AlertItem', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.risk_alerts.findMany.mockResolvedValue([
        {
          id: 'a1',
          severity: 'medium',
          title: 'Low attendance',
          description: null,
          is_resolved: null,
          created_at: new Date('2026-01-01T00:00:00Z'),
        },
      ]);
      const out = await service.recentAlerts('u1', 999);
      expect(prisma.risk_alerts.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 't1' },
          take: 100,
        }),
      );
      expect(out[0]).toEqual({
        id: 'a1',
        type: 'warning',
        title: 'Low attendance',
        message: '',
        priority: 'medium',
        created_at: '2026-01-01T00:00:00.000Z',
        dismissed: false,
      });
    });

    it('floors the limit to at least 1', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.risk_alerts.findMany.mockResolvedValue([]);
      await service.recentAlerts('u1', 0);
      expect(prisma.risk_alerts.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 1 }),
      );
    });

    it('removes alerts whose students are outside the authorizing school rows', async () => {
      prisma.risk_alerts.findMany.mockResolvedValue([
        {
          id: 'a-school-a',
          student_id: 'student-a',
          severity: 'high',
          title: 'A',
          description: 'Allowed',
          is_resolved: false,
          created_at: new Date('2026-01-01T00:00:00Z'),
        },
        {
          id: 'a-school-b',
          student_id: 'student-b',
          severity: 'high',
          title: 'B',
          description: 'Denied',
          is_resolved: false,
          created_at: new Date('2026-01-01T00:00:00Z'),
        },
      ]);
      prisma.students.findMany.mockResolvedValue([{ id: 'student-a' }]);
      const rows = [{ role: 'counselor', organization_id: 'school-a' }];

      const result = await service.recentAlerts('u1', 10, {
        tenantId: 'tenant-1',
        userId: 'u1',
        authorizedRoleRows: rows,
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-a'],
        },
      });

      expect(result.map((alert) => alert.id)).toEqual(['a-school-a']);
      expect(prisma.students.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            organization_id: { in: ['school-a'] },
          }),
        }),
      );
    });
  });

  describe('policyTemplates', () => {
    it('returns [] when the profile has no organization', async () => {
      prisma.profiles.findUnique.mockResolvedValue({
        organization_id: null,
        school_id: null,
      });
      expect(await service.policyTemplates('u1')).toEqual([]);
      expect(prisma.policy_templates.findMany).not.toHaveBeenCalled();
    });

    it('falls back to school_id and applies the category filter', async () => {
      prisma.profiles.findUnique.mockResolvedValue({
        organization_id: null,
        school_id: 'org2',
        tenant_id: 'tenant-1',
      });
      prisma.policy_templates.findMany.mockResolvedValue([
        {
          id: 'p1',
          policy_key: 'attendance_policy',
          policy_type: 'attendance',
          policy_value: { threshold: 80 },
          is_active: true,
        },
      ]);
      const out = await service.policyTemplates('u1', 'attendance');
      expect(prisma.policy_templates.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            organizations: { is: { tenant_id: 'tenant-1' } },
            organization_id: 'org2',
            policy_type: 'attendance',
          },
          take: 1000,
        }),
      );
      expect(out[0]).toEqual({
        id: 'p1',
        name: 'attendance_policy',
        category: 'attendance',
        content: { threshold: 80 },
        is_default: true,
      });
    });

    it('defaults null policy_value to {} and null is_active to false', async () => {
      prisma.profiles.findUnique.mockResolvedValue({
        organization_id: 'org1',
        school_id: null,
        tenant_id: 'tenant-1',
      });
      prisma.policy_templates.findMany.mockResolvedValue([
        {
          id: 'p2',
          policy_key: 'grading',
          policy_type: 'academic',
          policy_value: null,
          is_active: null,
        },
      ]);
      const out = await service.policyTemplates('u1');
      const call = prisma.policy_templates.findMany.mock.calls[0][0];
      expect(call.where.policy_type).toBeUndefined();
      expect(out[0].content).toEqual({});
      expect(out[0].is_default).toBe(false);
    });
  });
});
