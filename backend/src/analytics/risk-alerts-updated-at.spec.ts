import { Test, TestingModule } from '@nestjs/testing';
import { RiskAlertsService } from './risk-alerts.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Backend half of the risk_alerts.updated_at contract (ADR-008). Every state
 * change on an alert stamps updated_at, which is why the replay-parity
 * migration 20261106120000_risk_alerts_updated_at_replay_parity.sql adds the
 * column; supabase/migrations/tests/risk_alerts_updated_at_replay_parity.test.mjs
 * proves the database half. resolve and dismiss stamp one instant for both
 * timestamps, so updated_at can never trail the transition it records.
 */
describe('RiskAlertsService stamps updated_at on every transition', () => {
  let service: RiskAlertsService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    students: { findFirst: jest.fn() },
    risk_alerts: { findFirst: jest.fn(), updateMany: jest.fn() },
  };
  const NOW = new Date('2026-11-07T08:00:00.000Z');

  beforeEach(async () => {
    jest.useFakeTimers({ now: NOW });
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

  afterEach(() => jest.useRealTimers());

  const written = (): Record<string, unknown> =>
    prisma.risk_alerts.updateMany.mock.calls[0][0].data;

  it('acknowledge stamps updated_at with the transition time', async () => {
    await service.acknowledge('u1', 'a1');
    expect(written().updated_at).toEqual(NOW);
    expect(written().acknowledged_at).toEqual(NOW);
  });

  it('resolve stamps updated_at with the same instant as resolved_at', async () => {
    await service.resolve('u1', 'a1');
    expect(written().updated_at).toEqual(NOW);
    expect(written().updated_at).toBe(written().resolved_at);
  });

  it('dismiss stamps updated_at with the same instant as resolved_at', async () => {
    await service.dismiss('u1', 'a1');
    expect(written().updated_at).toEqual(NOW);
    expect(written().updated_at).toBe(written().resolved_at);
  });
});
