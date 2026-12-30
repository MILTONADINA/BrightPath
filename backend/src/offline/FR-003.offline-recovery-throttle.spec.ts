// Feature 28 FR-003 (API Requirements, rate-limit paragraph): provisional
// per-principal limits on the offline-recovery routes, applied as per-route
// overrides of the shared `long` tier of PostgresThrottlerStorage.
//   pack manifest/download, preload, conflict read: 30 per 60 s
//   pack creation and POST /sync/offline-pack:       10 per 60 s
// Replay routes keep their existing limits (BPB-API-SYNC abuse model).
import { SyncConflictReadController } from '../sync/sync-conflict-read.controller';
import { SyncOfflineController } from '../sync/sync-offline.controller';
import { OfflinePreloadController } from './offline-preload.controller';
import { OfflineController } from './offline.controller';
import {
  OFFLINE_RECOVERY_EXPORT_THROTTLE,
  OFFLINE_RECOVERY_READ_THROTTLE,
} from './offline-recovery-throttle.helper';

const LIMIT_LONG = 'THROTTLER:LIMITlong';
const TTL_LONG = 'THROTTLER:TTLlong';

function handler(controller: { prototype: object }, name: string): object {
  const fn = (controller.prototype as Record<string, unknown>)[name];
  if (typeof fn !== 'function') throw new Error(`missing handler ${name}`);
  return fn;
}

describe('FR-003 offline-recovery provisional throttles', () => {
  it.each([
    ['GET /lms/offline/packs', OfflineController, 'list'],
    ['POST /lms/offline/packs/:id/download', OfflineController, 'download'],
    ['GET /offline/preload', OfflinePreloadController, 'preload'],
    ['GET /sync/conflicts/:table/:id', SyncConflictReadController, 'read'],
  ] as const)('%s allows 30 per minute per principal', (_route, ctrl, name) => {
    const fn = handler(ctrl, name);
    expect(Reflect.getMetadata(LIMIT_LONG, fn)).toBe(30);
    expect(Reflect.getMetadata(TTL_LONG, fn)).toBe(60_000);
  });

  it.each([
    ['POST /lms/offline/packs', OfflineController, 'create'],
    ['POST /sync/offline-pack', SyncOfflineController, 'getOfflinePack'],
  ] as const)('%s allows 10 per minute per principal', (_route, ctrl, name) => {
    const fn = handler(ctrl, name);
    expect(Reflect.getMetadata(LIMIT_LONG, fn)).toBe(10);
    expect(Reflect.getMetadata(TTL_LONG, fn)).toBe(60_000);
  });

  it('keeps the provisional values from the spec', () => {
    expect(OFFLINE_RECOVERY_READ_THROTTLE).toEqual({
      long: { limit: 30, ttl: 60_000 },
    });
    expect(OFFLINE_RECOVERY_EXPORT_THROTTLE).toEqual({
      long: { limit: 10, ttl: 60_000 },
    });
  });

  it('leaves the PWA install route on the global tiers', () => {
    const fn = handler(OfflineController, 'install');
    expect(Reflect.getMetadata(LIMIT_LONG, fn)).toBeUndefined();
  });

  it('throttle and admission gate sit on the same handler so a denial spends budget', () => {
    for (const [ctrl, name] of [
      [OfflineController, 'list'],
      [OfflineController, 'create'],
      [OfflineController, 'download'],
      [OfflinePreloadController, 'preload'],
      [SyncConflictReadController, 'read'],
      [SyncOfflineController, 'getOfflinePack'],
    ] as const) {
      const fn = handler(ctrl, name);
      expect(
        Reflect.getMetadata('offline_recovery_operation', fn),
      ).toBeDefined();
      expect(Reflect.getMetadata(LIMIT_LONG, fn)).toBeDefined();
    }
  });
});
