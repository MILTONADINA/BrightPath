/**
 * US-83.5 (BP-BLUEPRINT-0434-CONSENT-AC-001): grant for an exact purpose, then
 * change the purpose or authority, or withdraw, before queued processing runs.
 * Only the original valid scope is admitted, withdrawn processing stops at the
 * declared boundary and lawful exceptions stay explicit.
 */
import type { PrivacyActor } from '../privacy-rights/privacy-rights-scope.helper';
import type { ConsentAgeBasisResolver } from './consent-age-basis';
import type { ConsentPurposeEntry } from './consent-purpose-registry';
import {
  ConsentQueuedRecheckService,
  QueuedConsentItem,
  UnregisteredLawfulExceptionVerifier,
} from './consent-queued-recheck.service';
import { ConsentScopeService } from './consent-scope.service';

type Row = Record<string, any>;

function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (key === 'AND') return (value as Row[]).every((w) => matches(row, w));
    if (key === 'OR') return (value as Row[]).some((w) => matches(row, w));
    if (value !== null && typeof value === 'object' && 'in' in value) {
      return (value.in as unknown[]).includes(row[key]);
    }
    return row[key] === value;
  });
}

function apply(row: Row, data: Row): void {
  for (const [key, value] of Object.entries(data)) {
    row[key] =
      value !== null && typeof value === 'object' && 'increment' in value
        ? row[key] + value.increment
        : value;
  }
}

/** Minimal in-memory ledger honouring the predicates the services use. */
function makeLedger() {
  const rows: Row[] = [];
  let tick = 0;
  const sorted = () =>
    [...rows].sort((a, b) => b.granted_at.getTime() - a.granted_at.getTime());
  const db: any = {
    rows,
    consent_scope_grants: {
      findFirst: jest.fn(
        async ({ where }: Row) =>
          sorted().find((r) => matches(r, where)) ?? null,
      ),
      findFirstOrThrow: jest.fn(async ({ where }: Row) => {
        const row = sorted().find((r) => matches(r, where));
        if (!row) throw new Error('not found');
        return row;
      }),
      updateMany: jest.fn(async ({ where, data }: Row) => {
        const hit = rows.filter((r) => matches(r, where));
        hit.forEach((r) => apply(r, data));
        return { count: hit.length };
      }),
      create: jest.fn(async ({ data }: Row) => {
        const row = {
          ...data,
          // In the past (never FUTURE) and strictly increasing so "latest" is
          // deterministic within one test.
          granted_at: new Date(data.granted_at.getTime() - 1000 + tick++),
          withdrawn_at: null,
          withdrawn_by: null,
          superseded_by: null,
          withdraw_intent_id: null,
          version: 1,
        };
        rows.push(row);
        return row;
      }),
    },
    student_guardians: {
      findFirst: jest.fn(async ({ where }: Row) =>
        guardians.has(`${where.guardians.user_id}:${where.student_id}`)
          ? { id: 'link' }
          : null,
      ),
    },
    students: {
      findFirst: jest.fn(async () => ({ organization_id: 'school-1' })),
    },
    audit_logs: { create: jest.fn() },
    $executeRaw: jest.fn(),
  };
  const guardians = new Set<string>([
    'guardian-a:student-1',
    'guardian-b:student-1',
  ]);
  db.guardians = guardians;
  db.$transaction = jest.fn((cb: (tx: unknown) => unknown) => cb(db));
  return db;
}

const REGISTRY: ConsentPurposeEntry[] = [
  {
    operation: 'reports.share_with_guardian',
    purpose: 'report_sharing',
    fields: ['grades', 'attendance'],
    audience: 'guardian',
    noticeVersion: 'notice-2',
  },
  {
    operation: 'photos.publish_newsletter',
    purpose: 'photo_publication',
    fields: ['photo'],
    audience: 'school_community',
    noticeVersion: 'notice-1',
  },
];

const minor: ConsentAgeBasisResolver = {
  resolve: () =>
    Promise.resolve({ basis: 'MINOR', policyVersion: 'lb08-test' }),
};

const scopeOf = (userId: string): PrivacyActor => ({
  tenantId: 'tenant-a',
  userId,
  scope: { tenantWide: false, organizationIds: ['school-1'] },
});

const grantDto = (intent: string, over: Record<string, unknown> = {}) => ({
  intent_id: intent,
  subject_kind: 'STUDENT' as const,
  subject_ref: 'student-1',
  authority: 'REPRESENTATIVE' as const,
  purpose: 'report_sharing',
  fields: ['grades'],
  audience: 'guardian',
  notice_version: 'notice-2',
  ...over,
});

const queued: QueuedConsentItem = {
  subjectKind: 'STUDENT',
  subjectRef: 'student-1',
  purpose: 'report_sharing',
  fields: ['grades'],
  audience: 'guardian',
  noticeVersionAtEnqueue: 'notice-2',
  grantorRefAtEnqueue: 'guardian-a',
  lawfulExceptionRef: null,
};
const jobScope = { tenantId: 'tenant-a', organizationId: 'school-1' };

function setup() {
  const db = makeLedger();
  return {
    db,
    grants: new ConsentScopeService(db, REGISTRY, minor),
    queue: new ConsentQueuedRecheckService(
      db,
      new UnregisteredLawfulExceptionVerifier(),
    ),
  };
}

describe('US-83.5 consent is specific, versioned, authorised and withdrawable', () => {
  it('US-83.5 admits the queued item while the original grant stands', async () => {
    const { grants, queue } = setup();
    await grants.grant(scopeOf('guardian-a'), grantDto('i-1'));
    await expect(queue.recheck(jobScope, queued)).resolves.toEqual({
      run: true,
      basis: 'CONSENT',
    });
  });

  it('US-83.5 stops withdrawn processing at the declared boundary', async () => {
    const { grants, queue } = setup();
    const g = await grants.grant(scopeOf('guardian-a'), grantDto('i-1'));
    await grants.withdraw(scopeOf('guardian-a'), g.id, {
      intent_id: 'w-1',
      expected_version: g.version,
    });
    await expect(queue.recheck(jobScope, queued)).resolves.toEqual({
      run: false,
      code: 'CONSENT.GRANT.WITHDRAWN',
    });
    // Replay of the same withdrawal returns the stored state, no second write.
    await expect(
      grants.withdraw(scopeOf('guardian-a'), g.id, {
        intent_id: 'w-1',
        expected_version: g.version,
      }),
    ).resolves.toMatchObject({ id: g.id });
  });

  it('US-83.5 a changed authority admits only the original scope: the item stops', async () => {
    const { grants, queue } = setup();
    await grants.grant(scopeOf('guardian-a'), grantDto('i-1'));
    // Another current representative re-grants and supersedes the original.
    await grants.grant(scopeOf('guardian-b'), grantDto('i-2'));
    await expect(queue.recheck(jobScope, queued)).resolves.toEqual({
      run: false,
      code: 'CONSENT.QUEUE.SCOPE_CHANGED',
    });
  });

  it('US-83.5 a grant for another purpose never covers the queued purpose', async () => {
    const { grants, queue } = setup();
    const g = await grants.grant(scopeOf('guardian-a'), grantDto('i-1'));
    await grants.withdraw(scopeOf('guardian-a'), g.id, {
      intent_id: 'w-1',
      expected_version: g.version,
    });
    await grants.grant(
      scopeOf('guardian-a'),
      grantDto('i-3', {
        purpose: 'photo_publication',
        fields: ['photo'],
        audience: 'school_community',
        notice_version: 'notice-1',
      }),
    );
    await expect(queue.recheck(jobScope, queued)).resolves.toMatchObject({
      run: false,
    });
  });

  it('US-83.5 a lawful exception is never inferred from the queue item', async () => {
    const { grants, queue } = setup();
    const g = await grants.grant(scopeOf('guardian-a'), grantDto('i-1'));
    await grants.withdraw(scopeOf('guardian-a'), g.id, {
      intent_id: 'w-1',
      expected_version: g.version,
    });
    await expect(
      queue.recheck(jobScope, {
        ...queued,
        lawfulExceptionRef: 'claimed-hold',
      }),
    ).resolves.toEqual({ run: false, code: 'CONSENT.GRANT.WITHDRAWN' });
  });

  it('US-83.5 another tenant or school never sees the grant', async () => {
    const { grants, queue } = setup();
    await grants.grant(scopeOf('guardian-a'), grantDto('i-1'));
    await expect(
      queue.recheck(
        { tenantId: 'tenant-b', organizationId: 'school-1' },
        queued,
      ),
    ).resolves.toEqual({ run: false, code: 'CONSENT.GRANT.ABSENT' });
    await expect(
      queue.recheck(
        { tenantId: 'tenant-a', organizationId: 'school-2' },
        queued,
      ),
    ).resolves.toEqual({ run: false, code: 'CONSENT.GRANT.ABSENT' });
  });
});
