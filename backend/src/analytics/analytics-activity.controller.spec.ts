import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { AnalyticsActivityController } from './analytics-activity.controller';
import { ActivityFeedService } from './activity-feed.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { randomUUID } from 'crypto';
import {
  CrashCaptureGate,
  redactDiagnostic,
} from '../privacy-rights/crash-diagnostic.helper';
import type { TelemetryInventory } from '../privacy-rights/telemetry-inventory.helper';
import { TELEMETRY_RELEASE_MANIFEST } from '../privacy-rights/telemetry-release-manifest';

describe('AnalyticsActivityController', () => {
  let controller: AnalyticsActivityController;

  const mockService = { getTenantFeed: jest.fn() };
  const tenantWideReq = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    organizationScope: { tenantWide: true, organizationIds: [] },
  } as never;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AnalyticsActivityController],
      providers: [{ provide: ActivityFeedService, useValue: mockService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AnalyticsActivityController>(
      AnalyticsActivityController,
    );
    jest.clearAllMocks();
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates to the service with provided limit/offset', async () => {
    const feed = [{ id: 'log-1' }];
    mockService.getTenantFeed.mockResolvedValue(feed);

    const result = await controller.getActivityFeed(
      { limit: 5, offset: 10 },
      tenantWideReq,
    );

    expect(mockService.getTenantFeed).toHaveBeenCalledWith(
      'tenant-1',
      5,
      10,
      undefined,
      undefined,
    );
    expect(result).toBe(feed);
  });

  it('applies defaults when query params are absent', async () => {
    mockService.getTenantFeed.mockResolvedValue([]);

    const result = await controller.getActivityFeed({}, tenantWideReq);

    expect(mockService.getTenantFeed).toHaveBeenCalledWith(
      'tenant-1',
      20,
      0,
      undefined,
      undefined,
    );
    expect(result).toEqual([]);
  });

  it('forwards the server-side search term', async () => {
    mockService.getTenantFeed.mockResolvedValue({ data: [], meta: {} });
    await controller.getActivityFeed({ search: 'fees' }, tenantWideReq);
    expect(mockService.getTenantFeed).toHaveBeenCalledWith(
      'tenant-1',
      20,
      0,
      'fees',
      undefined,
    );
  });

  it('forwards a canonical action category for pre-pagination filtering', async () => {
    mockService.getTenantFeed.mockResolvedValue({ data: [], meta: {} });
    await controller.getActivityFeed({ category: 'payments' }, tenantWideReq);
    expect(mockService.getTenantFeed).toHaveBeenCalledWith(
      'tenant-1',
      20,
      0,
      undefined,
      'payments',
    );
  });

  it('propagates a tagged feed outage through the API boundary', async () => {
    mockService.getTenantFeed.mockRejectedValue(
      new Error('activity API unavailable R101'),
    );

    await expect(controller.getActivityFeed({}, tenantWideReq)).rejects.toThrow(
      'activity API unavailable R101',
    );
  });

  it('rejects a school-scoped leader before reading raw audit changes', async () => {
    const schoolReq = {
      user: { sub: 'user-1', tenant_id: 'tenant-1' },
      organizationScope: {
        tenantWide: false,
        organizationIds: ['school-a'],
      },
    } as never;

    await expect(controller.getActivityFeed({}, schoolReq)).rejects.toThrow(
      /tenant-wide authority/i,
    );
    expect(mockService.getTenantFeed).not.toHaveBeenCalled();
  });

  it('restricts the tenant-wide feed to leadership (excludes TEACHER)', () => {
    const roles = new Reflector().get<string[]>(
      ROLES_KEY,
      AnalyticsActivityController.prototype.getActivityFeed,
    );
    expect(roles).toEqual([
      UserRole.ADMIN,
      UserRole.PRINCIPAL,
      UserRole.SCHOOL_ADMIN,
    ]);
    expect(roles).not.toContain(UserRole.TEACHER);
  });
});

// ---------------------------------------------------------------------------
// Feature 83 FR-010 / FR-011 / US-83.4 (BP-CRASH-EVENT-001).
// ---------------------------------------------------------------------------

const crashInventory = (
  kind: TelemetryInventory['kind'],
): TelemetryInventory => ({
  ...TELEMETRY_RELEASE_MANIFEST[1],
  kind,
  status: 'APPROVED',
  approvalReceiptRef: `receipt:${kind}:1`,
  killSwitchKey: 'SENTRY_DSN',
});
const DSN_ENV = { SENTRY_DSN: 'https://k@o1.ingest.sentry.io/1' };
const gateFor = (
  inventories: readonly TelemetryInventory[],
  env: Record<string, string | undefined> = DSN_ENV,
) => {
  const counts: string[] = [];
  const gate = new CrashCaptureGate(
    inventories,
    (o) => counts.push(o),
    () => env,
  );
  return { gate, counts };
};
const canaryError = () =>
  Object.assign(new Error('Bearer abcdefghijklmnop jane@school.test'), {
    stack:
      'Error: Bearer abcdefghijklmnop jane@school.test\n    at run (/app/dist/x.js:1:2)',
  });

describe('BPB-SECURITY-PRIVACY-TELEMETRY surface', () => {
  it('BP-CRASH-EVENT-AC-001 Seeded credentials, content, child data, screenshots and breadcrumbs never leave the process', () => {
    const userId = randomUUID();
    const { gate } = gateFor([crashInventory('CRASH')]);
    const out = gate.filterEvent({
      message: 'otp=123456',
      exception: {
        values: [
          {
            type: 'RangeError',
            value: 'Amina, class 4B',
            stacktrace: {
              frames: [
                { filename: '/app/a.js', function: 'g', lineno: 3, colno: 4 },
              ],
            },
          },
        ],
      },
      breadcrumbs: [{ message: 'typed Amina' }],
      attachments: [{ filename: 'screen.png' }],
      request: {
        cookies: { sb: 'x' },
        headers: { authorization: 'Bearer zzz' },
      },
      user: { id: userId, email: 'jane@school.test' },
      transaction: '/students/00000000-0000-4000-8000-000000000000',
      release: '0123abc',
      environment: 'production',
    });
    expect(out).not.toBeNull();
    const text = JSON.stringify(out);
    for (const canary of [
      '123456',
      'Amina',
      'screen.png',
      'Bearer',
      'jane@school.test',
      'cookies',
    ]) {
      expect(text).not.toContain(canary);
    }
    expect(out).toEqual(
      expect.objectContaining({
        transaction: '/students/:id',
        release: '0123abc',
        environment: 'production',
        user: { id: userId },
      }),
    );
    const diag = redactDiagnostic({
      error: canaryError(),
      path: '/students/42?t=1',
      releaseSha: 'nope',
      opaqueIds: { tenant: 'acme' },
    });
    expect(JSON.stringify(diag)).not.toMatch(/abcdefghijklmnop|jane@school/);
    expect(diag).toEqual({
      exceptionClass: 'Error',
      frames: [expect.objectContaining({ filename: '/app/dist/x.js' })],
      routeTemplate: '/students/:id',
      releaseSha: null,
      opaqueIds: {},
    });
    // Kill switch: the same artifact with the DSN removed sends nothing.
    expect(
      gateFor([crashInventory('CRASH')], {}).gate.filterEvent({
        exception: { values: [] },
      }),
    ).toBeNull();
  });

  it('BP-BLUEPRINT-0433-R03-AC-001 Operational counters approval does not enable crash payloads or replay', () => {
    const { gate } = gateFor([crashInventory('OPERATIONAL')]);
    expect(gate.crashAdmitted()).toBe(false);
    expect(gate.filterEvent({ exception: { values: [] } })).toBeNull();
    expect(
      gate.sendAdmitted(gate.toPending(canaryError(), undefined, undefined)),
    ).toBe(false);
    // The release manifest itself admits no crash payload (CRASH row is DRAFT).
    expect(gateFor(TELEMETRY_RELEASE_MANIFEST).gate.crashAdmitted()).toBe(
      false,
    );
  });

  it('BP-BLUEPRINT-0455-R02-AC-001 Withdrawing consent with queued crash events stops replay under the crash inventory', () => {
    const subject = randomUUID();
    const other = randomUUID();
    const { gate, counts } = gateFor([crashInventory('CRASH')]);
    gate.hold(gate.toPending(canaryError(), undefined, subject));
    gate.hold(gate.toPending(canaryError(), undefined, subject));
    gate.hold(gate.toPending(canaryError(), undefined, other));
    expect(gate.withdraw(subject)).toBe(2);
    expect(counts).toContain('dropped');
    const replay = gate.takeReplay();
    expect(replay.map((p) => p.subjectId)).toEqual([other]);
    expect(
      gate.sendAdmitted(gate.toPending(canaryError(), undefined, subject)),
    ).toBe(false);
    expect(
      gate.filterEvent({ exception: { values: [] }, user: { id: subject } }),
    ).toBeNull();
  });

  it('BP-BLUEPRINT-0456-R02-AC-001 Crash and replay canaries for grade, health, fingerprint and source maps are denied', () => {
    const { gate } = gateFor([crashInventory('CRASH')]);
    for (const field of [
      'grade',
      'healthRecord',
      'deviceFingerprint',
      'sourcemapUrl',
    ]) {
      expect(
        gate.filterEvent({
          exception: { values: [] },
          extra: { [field]: 'x' },
        }),
      ).toBeNull();
      expect(
        gate.sendAdmitted(
          gate.toPending(canaryError(), { [field]: 'x' }, undefined),
        ),
      ).toBe(false);
    }
    expect(
      gate.filterEvent({
        exception: {
          values: [
            {
              type: 'Error',
              stacktrace: { frames: [{ filename: '/app/main.js.map' }] },
            },
          ],
        },
      }),
    ).toBeNull();
    const subject = randomUUID();
    gate.hold(gate.toPending(canaryError(), undefined, subject));
    expect(gate.withdraw(subject)).toBe(1);
    expect(gate.takeReplay()).toEqual([]);
  });
});
