import { ConfigService } from '@nestjs/config';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { OfflinePackRequestDto } from './dto/offline-pack-request.dto';
import { resolvePullRequest } from './sync-pull-cursor.helper';
import {
  SYNC_PULL_SCHEMA_VERSION,
  SyncPullBinding,
  SyncPullCursorService,
} from './sync-pull-cursor.service';

const CURSOR_SIGNING_FIXTURE = 'cursor-fixture-signing-01';
const NOW = Date.UTC(2026, 10, 10, 12, 0, 0);
const CHECKPOINT = '2026-11-10T11:59:00.000Z';
const TABLES = ['classes', 'students'];
const SCHOOL_A = '11111111-1111-4111-8111-111111111111';
const SCHOOL_B = '22222222-2222-4222-8222-222222222222';

/** The school leaf a cursor is minted for, as the pull route binds it. */
function pullSchoolBinding(schoolId: string): string {
  return `school:${schoolId}`;
}

function cursors(): SyncPullCursorService {
  const config = {
    get: () => CURSOR_SIGNING_FIXTURE,
  } as unknown as ConfigService;
  return new SyncPullCursorService(config);
}

/** The binding the offline-pack route derives for (principal, tenant, TABLES). */
function routeBinding(
  principal: string,
  tenant: string,
  school = pullSchoolBinding(SCHOOL_A),
): SyncPullBinding {
  return {
    principal,
    tenant,
    school,
    dataset: [...TABLES].sort().join(','),
    schemaVersion: SYNC_PULL_SCHEMA_VERSION,
  };
}

function request(
  cursor?: string,
  since?: string,
  schoolId = SCHOOL_A,
): OfflinePackRequestDto {
  return { tables: TABLES, cursor, since, school_id: schoolId };
}

// Pin only Date: the fixtures below carry fixed 2026/2027 dates that the code under test compares with
// the current time, so the real clock would eventually expire them. Timers stay real.
const PINNED_NOW = new Date('2026-11-10T12:00:00Z');
const PIN_ALL_BUT_DATE = [
  'hrtime',
  'nextTick',
  'performance',
  'queueMicrotask',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'requestIdleCallback',
  'cancelIdleCallback',
  'setImmediate',
  'clearImmediate',
  'setInterval',
  'clearInterval',
  'setTimeout',
  'clearTimeout',
] as const;
beforeEach(() =>
  jest.useFakeTimers({ now: PINNED_NOW, doNotFake: [...PIN_ALL_BUT_DATE] }),
);
afterEach(() => jest.useRealTimers());

describe('resolvePullRequest (FR-016, FR-017, FR-019 CTO-pull-binding)', () => {
  it('FR-016: a cursor issued for this principal, tenant and dataset resumes from its checkpoint', () => {
    const svc = cursors();
    const token = svc.issue(
      routeBinding('user-1', 'tenant-1'),
      CHECKPOINT,
      NOW,
    );
    const { since } = resolvePullRequest(
      svc,
      request(token),
      'user-1',
      'tenant-1',
    );
    expect(since?.toISOString()).toBe(CHECKPOINT);
  });

  it("FR-019: another tenant's cursor demands a bounded full resync", () => {
    const svc = cursors();
    const token = svc.issue(
      routeBinding('user-1', 'tenant-2'),
      CHECKPOINT,
      NOW,
    );
    expect(() =>
      resolvePullRequest(svc, request(token), 'user-1', 'tenant-1'),
    ).toThrow(DomainException);
    try {
      resolvePullRequest(svc, request(token), 'user-1', 'tenant-1');
    } catch (e) {
      expect(e).toMatchObject({ code: ErrorCode.SYNC_CURSOR_RESYNC_REQUIRED });
    }
  });

  it('FR-016: a cursor minted for school A used for school B is a 403 CURSOR_PARTITION that still demands a bounded full resync', () => {
    const svc = cursors();
    const token = svc.issue(
      routeBinding('user-1', 'tenant-1', pullSchoolBinding(SCHOOL_A)),
      CHECKPOINT,
      NOW,
    );
    let caught: unknown;
    try {
      resolvePullRequest(
        svc,
        request(token, undefined, SCHOOL_B),
        'user-1',
        'tenant-1',
      );
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(DomainException);
    expect(caught).toMatchObject({
      code: ErrorCode.SYNC_CURSOR_PARTITION,
      details: { resync: 'FULL' },
    });
    expect((caught as DomainException).getStatus()).toBe(403);
  });

  it('FR-016: a forged cursor naming school B is NOT reported as a partition (the signature is checked first)', () => {
    const svc = cursors();
    const token = svc.issue(
      routeBinding('user-1', 'tenant-1', pullSchoolBinding(SCHOOL_B)),
      CHECKPOINT,
      NOW,
    );
    const [payload] = token.split('.');
    expect(() =>
      resolvePullRequest(
        svc,
        request(`${payload}.forged-signature`, undefined, SCHOOL_A),
        'user-1',
        'tenant-1',
      ),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.SYNC_CURSOR_RESYNC_REQUIRED }),
    );
  });

  it('FR-028: the pull route binds exactly one school, never a sorted set', () => {
    const svc = cursors();
    const sameSchool = svc.issue(
      routeBinding('user-1', 'tenant-1', `school:${SCHOOL_A}`),
      CHECKPOINT,
      NOW,
    );
    expect(
      resolvePullRequest(
        svc,
        request(sameSchool, undefined, SCHOOL_A),
        'user-1',
        'tenant-1',
      ).binding.school,
    ).toBe(`school:${SCHOOL_A}`);
    const setBound = svc.issue(
      routeBinding('user-1', 'tenant-1', `school:${SCHOOL_A},${SCHOOL_B}`),
      CHECKPOINT,
      NOW,
    );
    expect(() =>
      resolvePullRequest(
        svc,
        request(setBound, undefined, SCHOOL_A),
        'user-1',
        'tenant-1',
      ),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.SYNC_CURSOR_PARTITION }),
    );
  });

  it("FR-016: another principal's cursor demands a full resync", () => {
    const svc = cursors();
    const token = svc.issue(
      routeBinding('user-2', 'tenant-1'),
      CHECKPOINT,
      NOW,
    );
    expect(() =>
      resolvePullRequest(svc, request(token), 'user-1', 'tenant-1'),
    ).toThrow(DomainException);
  });

  it('FR-016: a cursor whose dataset differs from the requested tables demands a full resync', () => {
    const svc = cursors();
    const token = svc.issue(
      { ...routeBinding('user-1', 'tenant-1'), dataset: 'grades' },
      CHECKPOINT,
      NOW,
    );
    expect(() =>
      resolvePullRequest(svc, request(token), 'user-1', 'tenant-1'),
    ).toThrow(DomainException);
  });

  it('FR-016: a tampered cursor demands a full resync', () => {
    const svc = cursors();
    const token = svc.issue(
      routeBinding('user-1', 'tenant-1'),
      CHECKPOINT,
      NOW,
    );
    const [payload, mac] = token.split('.');
    const forged = Buffer.from(
      JSON.stringify({
        ...JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')),
        tenant: 'tenant-1',
        ts: '2020-01-01T00:00:00.000Z',
      }),
      'utf8',
    ).toString('base64url');
    expect(() =>
      resolvePullRequest(
        svc,
        request(`${forged}.${mac}`),
        'user-1',
        'tenant-1',
      ),
    ).toThrow(DomainException);
  });

  it('FR-017: a raw since timestamp is refused outright, never resumed', () => {
    const svc = cursors();
    expect(() =>
      resolvePullRequest(
        svc,
        request(undefined, '2026-01-01T00:00:00.000Z'),
        'user-1',
        'tenant-1',
      ),
    ).toThrow(DomainException);
  });
});
