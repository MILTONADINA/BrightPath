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
const TENANT_WIDE_SCOPE = { tenantWide: true, organizationIds: [] };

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
  school = 'tenant-wide',
): SyncPullBinding {
  return {
    principal,
    tenant,
    school,
    dataset: [...TABLES].sort().join(','),
    schemaVersion: SYNC_PULL_SCHEMA_VERSION,
  };
}

function request(cursor?: string, since?: string): OfflinePackRequestDto {
  return { tables: TABLES, cursor, since };
}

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
      TENANT_WIDE_SCOPE,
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
      resolvePullRequest(
        svc,
        request(token),
        'user-1',
        'tenant-1',
        TENANT_WIDE_SCOPE,
      ),
    ).toThrow(DomainException);
    try {
      resolvePullRequest(
        svc,
        request(token),
        'user-1',
        'tenant-1',
        TENANT_WIDE_SCOPE,
      );
    } catch (e) {
      expect(e).toMatchObject({ code: ErrorCode.SYNC_CURSOR_RESYNC_REQUIRED });
    }
  });

  it('FR-017: a cursor minted for another school scope demands a full resync', () => {
    const svc = cursors();
    const token = svc.issue(
      routeBinding('user-1', 'tenant-1', 'school-a'),
      CHECKPOINT,
      NOW,
    );
    expect(() =>
      resolvePullRequest(
        svc,
        request(token),
        'user-1',
        'tenant-1',
        TENANT_WIDE_SCOPE,
      ),
    ).toThrow(DomainException);
  });

  it("FR-016: another principal's cursor demands a full resync", () => {
    const svc = cursors();
    const token = svc.issue(
      routeBinding('user-2', 'tenant-1'),
      CHECKPOINT,
      NOW,
    );
    expect(() =>
      resolvePullRequest(
        svc,
        request(token),
        'user-1',
        'tenant-1',
        TENANT_WIDE_SCOPE,
      ),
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
      resolvePullRequest(
        svc,
        request(token),
        'user-1',
        'tenant-1',
        TENANT_WIDE_SCOPE,
      ),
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
        TENANT_WIDE_SCOPE,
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
        TENANT_WIDE_SCOPE,
      ),
    ).toThrow(DomainException);
  });
});
