import { AuditService } from './audit.service';
import { fetchSecurityAuditLogPage } from '../security/security-audit-log-page.helper';
import { isChainableFactClass } from '../common/graph-security-audit-policy-helper';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * FR-011: client telemetry (POST /audit-logs) is stored as a distinct class
 * that is never hash-chained or exported as authoritative; security events
 * written by POST /security/events are labelled CLIENT_ASSERTED.
 */
describe('FR-011 client telemetry is a distinct, unchained class', () => {
  it('stores POST /audit-logs entries as CLIENT_TELEMETRY', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'a1' });
    const service = new AuditService({
      audit_logs: { create },
    } as unknown as PrismaService);
    await service.record({
      tenantId: 't-1',
      userId: 'u-1',
      action: 'void_invoice',
    });
    expect(create.mock.calls[0][0].data).toMatchObject({
      fact_class: 'CLIENT_TELEMETRY',
      action: 'client.reported',
    });
    expect(create.mock.calls[0][0].data).not.toHaveProperty('sequence');
  });

  it('never chains a telemetry fact', () => {
    expect(isChainableFactClass('CLIENT_TELEMETRY')).toBe(false);
    expect(isChainableFactClass(null)).toBe(false);
    expect(isChainableFactClass('AUTHORITATIVE')).toBe(true);
  });

  it('labels security audit events with their assertion class', async () => {
    const row = {
      id: 'e1',
      tenant_id: 't-1',
      event_type: 'login_failed',
      description: 'x',
      severity: 'high',
      created_at: new Date('2026-11-10T00:00:00Z'),
      user_id: null,
      ip_address: null,
      user_agent: null,
      metadata: null,
      resolved: null,
      resolved_at: null,
      resolved_by: null,
      assertion_class: 'CLIENT_ASSERTED',
    };
    const prisma = {
      security_audit_events: {
        count: jest.fn().mockResolvedValue(1),
        findMany: jest.fn().mockResolvedValue([row]),
      },
    };
    const page = await fetchSecurityAuditLogPage(
      prisma as unknown as PrismaService,
      't-1',
      {},
    );
    expect(
      prisma.security_audit_events.findMany.mock.calls[0][0].select,
    ).toMatchObject({ assertion_class: true });
    expect(page.data[0]).toMatchObject({ assertion_class: 'CLIENT_ASSERTED' });
  });
});
