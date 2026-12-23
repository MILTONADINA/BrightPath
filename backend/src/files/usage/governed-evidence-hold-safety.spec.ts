/**
 * GR-07 safety: a hold is never recorded already lapsed, never placed on a file
 * cleanup is destroying, and cleanup never deletes past its own claim.
 */
import { HttpException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import {
  MemoryTable,
  asPrisma,
  governedMemory,
} from '../../release-control/governed/testing/governed-memory.spec-helper';
import { GovernedRecords } from '../../release-control/governed/governed-records.service';
import { SupabaseService } from '../../supabase/supabase.service';
import { FilesCleanupService } from './files-cleanup.service';
import { CLEANUP_CLAIM_LEASE_MS } from './files-cleanup.helper';
import { EvidenceHoldsService } from './governed-evidence-holds.service';

const TENANT = randomUUID();
const SCHOOL = randomUUID();
const FILE = randomUUID();
const DRAFTER = randomUUID();
const APPROVER = randomUUID();
const scope = { tenantId: TENANT, organizationId: SCHOOL };
const PATH = `${TENANT}/${SCHOOL}/assignment_submission/${FILE}`;
const START = new Date('2030-01-01T00:00:00Z');
const HOUR = 3_600_000;

interface Listing {
  data: { name: string }[] | null;
  error: { message: string } | null;
}

function setup() {
  const tables = {
    file_objects: new MemoryTable(),
    evidence_holds: new MemoryTable([['id']]),
    file_cleanup_attempts: new MemoryTable(),
    file_attachments: new MemoryTable(),
  };
  const file = {
    id: FILE,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    state: 'EXPIRED',
    checksum: 'c',
    server_path: PATH,
    purpose: 'assignment_submission',
    legal_hold: false,
  };
  tables.file_objects.rows.push(file);
  const statements: string[] = [];
  let onLock = () => undefined as void;
  const db = Object.assign(governedMemory(tables), {
    $executeRaw: () => Promise.resolve(0),
    $queryRaw: (strings: TemplateStringsArray | { sql: string }) => {
      const text = 'sql' in strings ? strings.sql : strings.join('?');
      statements.push(text);
      if (text.includes('FOR UPDATE')) {
        onLock();
        return Promise.resolve([file]);
      }
      if (text.includes('clock_timestamp'))
        return Promise.resolve([{ at: new Date() }]);
      return Promise.resolve([file]);
    },
  });
  const prisma = asPrisma(db);
  const remove = jest.fn().mockResolvedValue({ data: [], error: null });
  // By default the object is listed until a delete was asked for.
  const list = jest.fn(() =>
    Promise.resolve<Listing>({
      data: remove.mock.calls.length ? [] : [{ name: FILE }],
      error: null,
    }),
  );
  const bucket = { remove, list };
  const storage: SupabaseService = Object.assign(
    Object.create(SupabaseService.prototype),
    { getClient: () => ({ storage: { from: () => bucket } }) },
  );
  const service = new EvidenceHoldsService(
    prisma,
    new GovernedRecords(prisma),
    {
      canDraft: () => Promise.resolve(true),
      isNamedApprover: () => Promise.resolve(true),
    },
    storage,
  );
  const cleanup = new FilesCleanupService(prisma, storage, {
    attach: false,
    read: false,
    cleanup: true,
  });
  const draft = (expiresAt?: Date) =>
    service.draft(scope, DRAFTER, randomUUID(), {
      action: 'PLACE',
      targetType: 'file_object',
      targetId: FILE,
      holdRef: 'case-1',
      purpose: 'inquiry',
      legalHold: false,
      expiresAt: expiresAt?.toISOString(),
    });
  const publish = (id: string, intent: string = randomUUID()) =>
    service.publish(scope, APPROVER, intent, id);
  return {
    db,
    file,
    draft,
    publish,
    cleanup,
    remove,
    list,
    statements,
    whenLocked: (run: () => void) => (onLock = run),
  };
}

async function code(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (!(error instanceof HttpException)) throw error;
    return (error.getResponse() as { code: string }).code;
  }
  return 'NO_REFUSAL';
}

beforeEach(() => {
  jest.useFakeTimers({
    now: START,
    doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate', 'setTimeout'],
  });
});
afterEach(() => jest.useRealTimers());

describe('GR-07 stale expiry', () => {
  it('refuses a draft whose expiry passed and leaves the hold in force unchanged', async () => {
    const s = setup();
    await s.publish((await s.draft()).id);
    const stale = await s.draft(new Date(START.getTime() + HOUR));
    jest.setSystemTime(START.getTime() + 2 * HOUR);
    expect(await code(s.publish(stale.id))).toBe('EVIDENCE_HOLD_EXPIRY_PAST');
    expect(s.db.evidence_holds.rows).toHaveLength(1);
    expect(s.db.evidence_holds.rows[0].expires_at).toBeNull();
    expect(s.db.school_record_publications.rows).toHaveLength(1);
  });
});

describe('GR-07 hold against cleanup', () => {
  it('refuses publication while cleanup holds a claim, checked under the row lock', async () => {
    const s = setup();
    const draft = await s.draft();
    s.db.file_cleanup_attempts.rows.push({
      id: randomUUID(),
      object_id: FILE,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      outcome: 'CLAIMED',
    });
    expect(await code(s.publish(draft.id))).toBe(
      'EVIDENCE_HOLD_CLEANUP_RUNNING',
    );
    expect(s.statements.some((t) => t.includes('FOR UPDATE'))).toBe(true);
    expect(s.db.evidence_holds.rows).toEqual([]);
  });

  it('refuses a hold when the row is gone at the lock', async () => {
    const s = setup();
    const draft = await s.draft();
    s.db.$queryRaw = () => Promise.resolve([]);
    expect(await code(s.publish(draft.id))).toBe(
      'EVIDENCE_HOLD_TARGET_UNKNOWN',
    );
  });

  it('refuses a hold on a file already purged', async () => {
    const s = setup();
    const draft = await s.draft();
    s.file.state = 'PURGED';
    expect(await code(s.publish(draft.id))).toBe('EVIDENCE_HOLD_TARGET_PURGED');
  });

  it('cleanup does not delete a file with a published hold', async () => {
    const s = setup();
    await s.publish((await s.draft()).id);
    expect((await s.cleanup.runOnce()).outcome).toBe('BLOCKED_HOLD');
    expect(s.remove).not.toHaveBeenCalled();
  });

  const attempt = (outcome: string, at: Date) => ({
    id: randomUUID(),
    object_id: FILE,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    outcome,
    created_at: at,
  });

  const indeterminateLast = async (s: ReturnType<typeof setup>) => {
    const draft = await s.draft();
    s.db.file_cleanup_attempts.rows.push(
      attempt('INDETERMINATE', new Date(START.getTime() - HOUR)),
      attempt('PROVIDER_FAILED', new Date(START.getTime() - 2 * HOUR)),
    );
    return draft;
  };

  it('GR-13 after an indeterminate attempt refuses a hold on bytes no longer listed', async () => {
    const s = setup();
    const draft = await indeterminateLast(s);
    s.list.mockResolvedValue({ data: [], error: null });
    expect(await code(s.publish(draft.id))).toBe('EVIDENCE_HOLD_TARGET_PURGED');
    expect(s.db.evidence_holds.rows).toEqual([]);
  });

  it('GR-13 after an indeterminate attempt accepts a hold on bytes still listed', async () => {
    const s = setup();
    const draft = await indeterminateLast(s);
    expect(await s.publish(draft.id)).not.toHaveProperty('bytesUnverified');
    expect(s.list).toHaveBeenCalledWith(
      `${TENANT}/${SCHOOL}/assignment_submission`,
      { search: FILE, limit: 100 },
    );
    expect(s.db.evidence_holds.rows).toHaveLength(1);
  });

  it.each<[string, () => Promise<Listing>]>([
    [
      'the provider returns an error',
      () => Promise.resolve({ data: null, error: { message: 'down' } }),
    ],
    ['the call throws', () => Promise.reject(new Error('reset'))],
    ['the call never answers', () => new Promise<Listing>(() => undefined)],
  ])(
    'GR-13 accepts and says unverified when %s',
    async (_name, answer) => {
      const s = setup();
      const draft = await indeterminateLast(s);
      s.list.mockImplementation(answer);
      expect(await s.publish(draft.id)).toMatchObject({
        bytesUnverified: true,
      });
      expect(s.db.evidence_holds.rows).toHaveLength(1);
    },
    15_000,
  );

  it('GR-13 a replayed publication still says the bytes are unverified', async () => {
    const s = setup();
    const draft = await indeterminateLast(s);
    s.list.mockResolvedValue({ data: null, error: { message: 'down' } });
    const intent = randomUUID();
    await s.publish(draft.id, intent);
    expect(await s.publish(draft.id, intent)).toMatchObject({
      bytesUnverified: true,
    });
    expect(s.db.evidence_holds.rows).toHaveLength(1);
  });

  it('GR-13 a delete that took effect but returned an error is indeterminate, and no hold is placed on the gone bytes', async () => {
    const s = setup();
    const draft = await s.draft();
    s.remove.mockResolvedValue({ data: null, error: { message: 'socket' } });
    expect((await s.cleanup.runOnce()).outcome).toBe('INDETERMINATE');
    expect(await code(s.publish(draft.id))).toBe('EVIDENCE_HOLD_TARGET_PURGED');
    expect(s.db.evidence_holds.rows).toEqual([]);
  });

  it('GR-13 accepts a hold once a later attempt ended otherwise', async () => {
    const s = setup();
    const draft = await s.draft();
    s.db.file_cleanup_attempts.rows.push(
      attempt('INDETERMINATE', new Date(START.getTime() - 2 * HOUR)),
      attempt('PROVIDER_FAILED', new Date(START.getTime() - HOUR)),
    );
    expect(await code(s.publish(draft.id))).toBe('NO_REFUSAL');
    expect(s.db.evidence_holds.rows).toHaveLength(1);
  });

  it('cleanup does not delete once its claim is close to lapsing, and records that nothing was touched', async () => {
    const s = setup();
    s.whenLocked(() =>
      jest.setSystemTime(START.getTime() + CLEANUP_CLAIM_LEASE_MS),
    );
    expect((await s.cleanup.runOnce()).outcome).toBe('STATE_CHANGED');
    expect(s.db.file_cleanup_attempts.rows[0].outcome).toBe('STATE_CHANGED');
    expect(s.remove).not.toHaveBeenCalled();
  });
});
