import { ConfigService } from '@nestjs/config';
import {
  SYNC_PULL_CURSOR_MAX_AGE_MS,
  SYNC_PULL_SCHEMA_VERSION,
  SyncPullBinding,
  SyncPullCursorService,
} from './sync-pull-cursor.service';

const SECRET = 'test-cursor-secret';
const NOW = Date.UTC(2026, 10, 10, 12, 0, 0);
const CHECKPOINT = '2026-11-10T11:59:00.000Z';

const BINDING: SyncPullBinding = {
  principal: 'user-1',
  tenant: 'tenant-1',
  school: 'tenant-wide',
  dataset: 'classes,students',
  schemaVersion: SYNC_PULL_SCHEMA_VERSION,
};

function service(secret: string | null = SECRET): SyncPullCursorService {
  const config = { get: () => secret ?? undefined } as unknown as ConfigService;
  return new SyncPullCursorService(config);
}

describe('SyncPullCursorService (FR-016, FR-017, FR-019)', () => {
  it('FR-016: round-trips a cursor for its exact binding', () => {
    const cursors = service();
    const token = cursors.issue(BINDING, CHECKPOINT, NOW);
    expect(cursors.verify(token, BINDING, NOW)?.toISOString()).toBe(CHECKPOINT);
  });

  it('FR-016: refuses a cursor whose payload was edited after signing', () => {
    const cursors = service();
    const token = cursors.issue(BINDING, CHECKPOINT, NOW);
    const [payload, mac] = token.split('.');
    const edited = Buffer.from(
      Buffer.from(payload, 'base64url')
        .toString('utf8')
        .replace(CHECKPOINT, '2000-01-01T00:00:00.000Z'),
      'utf8',
    ).toString('base64url');
    expect(cursors.verify(`${edited}.${mac}`, BINDING, NOW)).toBeNull();
  });

  it('FR-016: refuses a cursor signed with a different server key', () => {
    const token = service('key-a').issue(BINDING, CHECKPOINT, NOW);
    expect(service('key-b').verify(token, BINDING, NOW)).toBeNull();
  });

  it('FR-016: refuses a malformed or unsigned token', () => {
    const cursors = service();
    expect(cursors.verify('', BINDING, NOW)).toBeNull();
    expect(cursors.verify('no-signature', BINDING, NOW)).toBeNull();
    expect(cursors.verify('a.b.c', BINDING, NOW)).toBeNull();
  });

  it("FR-019: refuses another tenant's cursor", () => {
    const cursors = service();
    const token = cursors.issue(BINDING, CHECKPOINT, NOW);
    expect(
      cursors.verify(token, { ...BINDING, tenant: 'tenant-2' }, NOW),
    ).toBeNull();
  });

  it('FR-017: refuses a cursor from another school', () => {
    const cursors = service();
    const token = cursors.issue(
      { ...BINDING, school: 'school-a' },
      CHECKPOINT,
      NOW,
    );
    expect(
      cursors.verify(token, { ...BINDING, school: 'school-b' }, NOW),
    ).toBeNull();
  });

  it('FR-016: refuses a cursor from another principal', () => {
    const cursors = service();
    const token = cursors.issue(BINDING, CHECKPOINT, NOW);
    expect(
      cursors.verify(token, { ...BINDING, principal: 'user-2' }, NOW),
    ).toBeNull();
  });

  it('FR-016: refuses a cursor whose schema version changed', () => {
    const cursors = service();
    const token = cursors.issue(
      { ...BINDING, schemaVersion: SYNC_PULL_SCHEMA_VERSION - 1 },
      CHECKPOINT,
      NOW,
    );
    expect(cursors.verify(token, BINDING, NOW)).toBeNull();
  });

  it('FR-017: refuses a cursor past the retention bound (retention gap)', () => {
    const cursors = service();
    const token = cursors.issue(BINDING, CHECKPOINT, NOW);
    const later = NOW + SYNC_PULL_CURSOR_MAX_AGE_MS + 1;
    expect(cursors.verify(token, BINDING, later)).toBeNull();
  });

  it('fails closed when the server cursor secret is not configured', () => {
    expect(() => service(null).issue(BINDING, CHECKPOINT, NOW)).toThrow(
      'EVENT_FEED_CURSOR_SECRET is required',
    );
  });
});
