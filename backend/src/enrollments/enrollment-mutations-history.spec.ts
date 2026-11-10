import { asPrisma, matches, type Row } from '../common/testing/in-memory-where';
import { EnrollmentsMutationsService } from './enrollments-mutations.service';

/**
 * Convergence repro, enrollments candidates c1r1-c1r4 / c2r1-c2r4 on
 * enrollments-mutations.service.ts:107-156 (INV-VERIFY-068 "unaudited mutation
 * of official records" and "soft-delete cascades touching retained history";
 * backend/AGENTS.md "Retain financial and academic history").
 *
 *  A. withdraw / complete / delete mutate official enrolment state and write no
 *     audit row (the module's only audit call is create()).
 *  B. delete() soft-deletes a terminal row (completed / withdrawn / transferred)
 *     with no status predicate, hiding retained academic history.
 *
 * The in-memory table honours the WHERE clauses these methods send.
 */
const TENANT = 'tenant-1';
const ID = '00000000-0000-4000-8000-0000000000aa';
const INTENT = '00000000-0000-4000-8000-0000000000dd';

function build(status: string) {
  const rows: Row[] = [
    {
      id: ID,
      tenant_id: TENANT,
      student_id: 'student-1',
      status,
      deleted_at: null,
      transfer_details: null,
      academic_year_id: 'year-1',
      class_section_id: 'section-1',
      grade_level_id: 'grade-1',
    },
  ];
  const student_enrollments = {
    findFirst: jest.fn(
      async ({ where }: { where: Row }) =>
        rows.find((r) => matches(r, where)) ?? null,
    ),
    updateMany: jest.fn(async ({ where, data }: { where: Row; data: Row }) => {
      const hits = rows.filter((r) => matches(r, where));
      for (const hit of hits) Object.assign(hit, data);
      return { count: hits.length };
    }),
  };
  const client = {
    student_enrollments,
    tenants: {
      findUnique: jest.fn(async () => ({ timezone: 'Africa/Nairobi' })),
    },
  };
  const prisma = asPrisma({
    ...client,
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(client)),
  });
  const audit = { log: jest.fn(), logAwait: jest.fn() };
  const querySvc = {
    verifyEnrollmentOwnership: jest.fn(async () => rows[0]),
  } as never;
  const service = new EnrollmentsMutationsService(
    prisma,
    audit as never,
    querySvc,
  );
  const auditCalls = () =>
    audit.log.mock.calls.length + audit.logAwait.mock.calls.length;
  return { service, rows, auditCalls, audit };
}

describe('c1r3/c2r4 repro: official enrolment transitions must be audited (INV-VERIFY-068)', () => {
  it('REPRO: withdraw of an active enrolment writes an audit row', async () => {
    const { service, auditCalls } = build('enrolled');
    await service.withdraw(TENANT, ID, {
      reason: 'moved away',
      effective_date: '2026-01-15',
      intent_id: INTENT,
    });
    expect(auditCalls()).toBeGreaterThan(0);
  });

  it('REPRO: complete of an active enrolment writes an audit row', async () => {
    const { service, auditCalls } = build('enrolled');
    await service.complete(TENANT, ID);
    expect(auditCalls()).toBeGreaterThan(0);
  });

  it('REPRO: delete of an active enrolment writes an audit row', async () => {
    const { service, auditCalls } = build('enrolled');
    await service.delete(TENANT, ID);
    expect(auditCalls()).toBeGreaterThan(0);
  });
});

describe('official transitions audit inside the mutation transaction (INV-CONC-002)', () => {
  it.each([
    [
      'withdraw',
      (s: EnrollmentsMutationsService) =>
        s.withdraw(
          TENANT,
          ID,
          { reason: 'x', effective_date: '2026-01-15', intent_id: INTENT },
          'u1',
        ),
    ],
    [
      'complete',
      (s: EnrollmentsMutationsService) => s.complete(TENANT, ID, 'u1'),
    ],
    ['delete', (s: EnrollmentsMutationsService) => s.delete(TENANT, ID, 'u1')],
  ])('%s writes its audit with the transaction client', async (_n, run) => {
    const { service, audit } = build('enrolled');
    await run(service);
    expect(audit.logAwait).toHaveBeenCalledTimes(1);
    const [params, opts] = audit.logAwait.mock.calls[0];
    expect(params.userId).toBe('u1');
    expect(opts.tx).toBeDefined();
  });

  it('a failing audit rejects the withdraw so the transaction rolls back', async () => {
    const { service, audit } = build('enrolled');
    audit.logAwait.mockRejectedValueOnce(new Error('audit insert failed'));
    await expect(
      service.withdraw(
        TENANT,
        ID,
        { reason: 'x', effective_date: '2026-01-15', intent_id: INTENT },
        'u1',
      ),
    ).rejects.toThrow('audit insert failed');
  });

  it('the withdrawal audit row carries the reason and the effective day (FR-009)', async () => {
    const { service, audit } = build('enrolled');
    await service.withdraw(
      TENANT,
      ID,
      {
        reason: 'moved away',
        effective_date: '2026-01-15',
        intent_id: INTENT,
      },
      'u1',
    );
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'UPDATE',
        changes: {
          status: 'withdrawn',
          reason: 'moved away',
          effective_date: '2026-01-15',
          policy_version: 'BP-PROGRESSION-WITHDRAW-001/v1',
          intent_id: INTENT,
        },
      }),
      expect.objectContaining({ tx: expect.anything() }),
    );
  });
});

describe('c1r1/c2r2/c2r3 repro: DELETE must not hide a terminal enrolment (retained history)', () => {
  it.each(['completed', 'withdrawn', 'transferred'])(
    'REPRO: DELETE of a %s enrolment leaves it live',
    async (status) => {
      const { service, rows } = build(status);
      // Refused (Conflict) or ignored are both acceptable; a soft-delete is not.
      await service.delete(TENANT, ID).then(
        () => undefined,
        () => undefined,
      );
      expect(rows[0].deleted_at).toBeNull();
    },
  );
});
