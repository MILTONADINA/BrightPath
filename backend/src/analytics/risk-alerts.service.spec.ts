import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { RiskAlertsService } from './risk-alerts.service';
import { PrismaService } from '../prisma/prisma.service';

describe('RiskAlertsService', () => {
  let service: RiskAlertsService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    students: { findFirst: jest.fn() },
    risk_alerts: { findFirst: jest.fn(), updateMany: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RiskAlertsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(RiskAlertsService);
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.risk_alerts.findFirst.mockResolvedValue({
      id: 'a1',
      student_id: 's1',
    });
    prisma.risk_alerts.updateMany.mockResolvedValue({ count: 1 });
  });

  it('throws Forbidden when no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
    await expect(service.acknowledge('u1', 'a1')).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('404s when the alert is in another tenant', async () => {
    prisma.risk_alerts.findFirst.mockResolvedValueOnce(null);
    await expect(service.acknowledge('u1', 'a1')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('acknowledge stamps is_acknowledged + acknowledged_by', async () => {
    await service.acknowledge('u1', 'a1');
    expect(prisma.risk_alerts.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'a1', tenant_id: 't1', student_id: 's1' },
        data: expect.objectContaining({
          is_acknowledged: true,
          acknowledged_by: 'u1',
        }),
      }),
    );
  });

  it('answers with the documented RiskAlertItemDto wire shape, not the stored row', async () => {
    prisma.risk_alerts.findFirst.mockResolvedValue({
      id: 'a1',
      student_id: 's1',
      alert_type: 'attendance',
      severity: 'high',
      description: null,
      is_acknowledged: true,
      is_resolved: false,
      created_at: new Date('2026-01-01T00:00:00Z'),
      acknowledged_at: new Date('2026-01-02T00:00:00Z'),
      resolved_at: null,
      tenant_id: 't1',
      acknowledged_by: 'u1',
    });
    const out = await service.acknowledge('u1', 'a1');
    expect(out).toEqual({
      id: 'a1',
      student_id: 's1',
      student_name: undefined,
      alert_type: 'attendance',
      severity: 'high',
      description: '',
      status: 'acknowledged',
      created_at: '2026-01-01T00:00:00.000Z',
      acknowledged_at: '2026-01-02T00:00:00.000Z',
    });
  });

  it('resolve stamps is_resolved + resolved_at', async () => {
    await service.resolve('u1', 'a1');
    expect(prisma.risk_alerts.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          is_resolved: true,
          resolved_at: expect.any(Date),
        }),
      }),
    );
  });

  it('dismiss stamps is_resolved (no dedicated dismiss column)', async () => {
    await service.dismiss('u1', 'a1');
    expect(prisma.risk_alerts.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ is_resolved: true }),
      }),
    );
  });

  it('denies a school-A role before mutating a school-B alert', async () => {
    prisma.students.findFirst.mockResolvedValue({
      id: 's1',
      organization_id: 'school-b',
      first_name: 'Other',
      last_name: 'Student',
    });
    const context = {
      tenantId: 't1',
      userId: 'u1',
      authorizedRoleRows: [{ role: 'admin', organization_id: 'school-a' }],
      organizationScope: {
        tenantWide: false,
        organizationIds: ['school-a'],
      },
    };

    await expect(service.resolve('u1', 'a1', context)).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.risk_alerts.updateMany).not.toHaveBeenCalled();
  });
});
