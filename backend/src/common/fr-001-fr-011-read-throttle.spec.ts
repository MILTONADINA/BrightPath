import 'reflect-metadata';
import {
  THROTTLER_LIMIT,
  THROTTLER_TTL,
} from '@nestjs/throttler/dist/throttler.constants';
import { AuditSearchSnapshotController } from '../audit/audit-search-snapshot.controller';
import { ReportProjectionController } from '../reports/report-projection.controller';
import {
  TENANT_ISOLATION_READ_THROTTLE,
  TENANT_ISOLATION_THROTTLED_HANDLERS,
} from './tenant-isolation-throttle';

/**
 * Feature 37 FR-001 / FR-011: audit search and report reads run on a
 * dedicated per-principal bucket (provisional values pending LB-34). The
 * override is proved from the decorator metadata ThrottlerGuard reads.
 */
const HANDLERS: Record<string, (...args: never[]) => unknown> = {
  'AuditSearchSnapshotController.search':
    AuditSearchSnapshotController.prototype.search,
  'AuditSearchSnapshotController.createSnapshot':
    AuditSearchSnapshotController.prototype.createSnapshot,
  'ReportProjectionController.view': ReportProjectionController.prototype.view,
};

const TIERS = ['short', 'medium', 'long'] as const;

describe('FR-001 FR-011 dedicated read throttle', () => {
  it('provisional values equal the shared tiers (5/1s, 30/10s, 120/60s)', () => {
    expect(TENANT_ISOLATION_READ_THROTTLE).toEqual({
      short: { limit: 5, ttl: 1000 },
      medium: { limit: 30, ttl: 10000 },
      long: { limit: 120, ttl: 60000 },
    });
    expect(Object.isFrozen(TENANT_ISOLATION_READ_THROTTLE)).toBe(true);
  });

  it('the declared handler list is exactly the three reads', () => {
    expect([...TENANT_ISOLATION_THROTTLED_HANDLERS].sort()).toEqual(
      Object.keys(HANDLERS).sort(),
    );
  });

  describe.each(Object.entries(HANDLERS))('%s', (_name, handler) => {
    it.each(TIERS)('carries the %s tier override', (tier) => {
      expect(typeof handler).toBe('function');
      expect(Reflect.getMetadata(THROTTLER_LIMIT + tier, handler)).toBe(
        TENANT_ISOLATION_READ_THROTTLE[tier].limit,
      );
      expect(Reflect.getMetadata(THROTTLER_TTL + tier, handler)).toBe(
        TENANT_ISOLATION_READ_THROTTLE[tier].ttl,
      );
    });
  });

  it('no handler skips throttling', () => {
    expect(Object.values(HANDLERS).length).toBeGreaterThan(0);
    for (const handler of Object.values(HANDLERS)) {
      for (const tier of TIERS) {
        expect(Reflect.getMetadata(`THROTTLER:SKIP${tier}`, handler)).not.toBe(
          true,
        );
      }
    }
  });
});
