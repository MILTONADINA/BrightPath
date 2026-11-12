import { endImpersonationSession } from './impersonation-lifecycle.helper';

/**
 * INV-SEC-010 / INV-CONC-002 reproduction: ending an impersonation session and
 * writing its audit row are one unit. The fake database below commits a
 * transaction's writes only when its callback resolves, so a non-atomic
 * implementation is visible as a committed session end with no audit row.
 */
type Sql = { strings?: readonly string[]; sql?: string };
const text = (q: Sql) => (q.strings ? q.strings.join('?') : (q.sql ?? ''));

function fakeDb() {
  const committed = { ended: false, audits: 0 };
  let failAudit = false;

  function client(state: { ended: boolean; audits: number }) {
    return {
      $queryRaw: jest.fn(async () => [
        {
          tenant_id: 'tenant-1',
          admin_id: 'admin-1',
          target_user_id: 'target-1',
          expires_at: new Date(Date.now() + 30 * 60_000),
          ended_at: state.ended ? new Date() : null,
          organization_id: 'school-a',
          school_id: 'school-a',
        },
      ]),
      $executeRaw: jest.fn(async (query: Sql) => {
        const sql = text(query);
        if (sql.includes('UPDATE impersonation_logs')) {
          if (state.ended) return 0;
          state.ended = true;
          return 1;
        }
        if (sql.includes('INSERT INTO audit_logs')) {
          if (failAudit) throw new Error('audit insert failed');
          state.audits += 1;
          return 1;
        }
        throw new Error(`unexpected statement: ${sql.slice(0, 40)}`);
      }),
    };
  }

  const root = client(committed) as ReturnType<typeof client> & {
    $transaction: jest.Mock;
  };
  root.$transaction = jest.fn(async (cb: (tx: unknown) => Promise<unknown>) => {
    const draft = { ...committed };
    const result = await cb(client(draft));
    Object.assign(committed, draft);
    return result;
  });
  return {
    prisma: root,
    committed,
    setFailAudit: (v: boolean) => {
      failAudit = v;
    },
  };
}

const TENANT_WIDE = { tenantWide: true, organizationIds: [] as string[] };

describe('ending impersonation is atomic with its audit row', () => {
  it('does not commit the session end when the audit insert fails', async () => {
    const db = fakeDb();
    db.setFailAudit(true);
    await expect(
      endImpersonationSession(
        db.prisma as never,
        'session-1',
        'admin-1',
        'tenant-1',
        TENANT_WIDE,
      ),
    ).rejects.toThrow('audit insert failed');
    expect(db.committed).toEqual({ ended: false, audits: 0 });
  });

  it('lets the retry end the session and write exactly one audit row', async () => {
    const db = fakeDb();
    db.setFailAudit(true);
    await endImpersonationSession(
      db.prisma as never,
      'session-1',
      'admin-1',
      'tenant-1',
      TENANT_WIDE,
    ).catch(() => undefined);
    db.setFailAudit(false);
    await expect(
      endImpersonationSession(
        db.prisma as never,
        'session-1',
        'admin-1',
        'tenant-1',
        TENANT_WIDE,
      ),
    ).resolves.toEqual({ success: true });
    expect(db.committed).toEqual({ ended: true, audits: 1 });
  });

  it('still refuses a second end of an already-ended session', async () => {
    const db = fakeDb();
    await endImpersonationSession(
      db.prisma as never,
      'session-1',
      'admin-1',
      'tenant-1',
      TENANT_WIDE,
    );
    await expect(
      endImpersonationSession(
        db.prisma as never,
        'session-1',
        'admin-1',
        'tenant-1',
        TENANT_WIDE,
      ),
    ).rejects.toThrow('already ended');
    expect(db.committed).toEqual({ ended: true, audits: 1 });
  });
});
