import {
  attendanceRegisterLabel,
  decideIssue,
  issuanceAgeSignal,
  officialDocumentStateFor,
  OFFICIAL_DOCUMENT_STATES,
  payrollExportAllowed,
  reconcileBankAcknowledgement,
  sealIssuedDocument,
  supersessionLink,
  verifyIssuedDocument,
  type IssueCandidate,
} from './cohort-export-issuance.helper';
import { issueBindingDigest } from './cohort-export-snapshot.helper';
import { createHash } from 'node:crypto';
import { issueVerifiedDocument } from './cohort-export-official-issue.helper';
import {
  CohortExportPayrollBankFileSource,
  CohortExportPayslipSource,
  payrollFilters,
  recordBankAcknowledgement,
  type PayrollSnapshotReader,
} from './cohort-export-payroll.source';
import {
  CohortExportAttendanceSource,
  UndecidedAttendanceSuppressionPolicy,
  type AttendanceSuppressionPolicySource,
} from './cohort-export-attendance.source';
import {
  UnavailableCohortExportIssuer,
  type CohortExportIssuer,
  type CohortExportSource,
} from './cohort-export-ports';

const good: IssueCandidate = {
  origin: 'SERVER_RENDERER',
  render_complete: true,
  source_complete: true,
  all_results_published: true,
  state: 'VERIFIED',
  issuer_key_id: 'key-1',
};

describe('FR-008 no client or incomplete render is issued', () => {
  it('FR-008: a client-rendered PDF is refused', () => {
    expect(decideIssue({ ...good, origin: 'CLIENT' })).toBe('CLIENT_RENDERED');
  });

  it('FR-008: an incomplete renderer result is refused', () => {
    expect(decideIssue({ ...good, render_complete: false })).toBe(
      'RENDER_INCOMPLETE',
    );
  });

  it('FR-008: server issue binds source digest, template, locale and hash', () => {
    const b = {
      source_digest: 's',
      template_id: 't',
      template_version: '1',
      locale: 'en-KE',
      artifact_digest: 'a',
    };
    expect(issueBindingDigest(b)).not.toBe(
      issueBindingDigest({ ...b, locale: 'sw-KE' }),
    );
  });

  it('FR-008: a correction keeps the prior artifact and links supersession', () => {
    expect(supersessionLink('old', 'd1', 'd2')).toEqual({
      supersedes_id: 'old',
      prior_digest: 'd1',
      corrected_digest: 'd2',
    });
    expect(() => supersessionLink('old', 'd1', 'd1')).toThrow();
  });
});

describe('FR-009 official document states, age and signature binding', () => {
  it('FR-009: requested, source_frozen, generating, verified and issued are distinct', () => {
    expect(new Set(OFFICIAL_DOCUMENT_STATES).size).toBe(5);
    expect(
      ['REQUESTED', 'SNAPSHOT_BOUND', 'GENERATING', 'VERIFIED', 'READY'].map(
        officialDocumentStateFor,
      ),
    ).toEqual([
      'requested',
      'source_frozen',
      'generating',
      'verified',
      'issued',
    ]);
  });

  it('FR-009: an unpublished or missing result is never issued as final', () => {
    expect(decideIssue({ ...good, all_results_published: false })).toBe(
      'RESULT_UNPUBLISHED',
    );
    expect(decideIssue({ ...good, source_complete: false })).toBe(
      'SOURCE_PARTIAL',
    );
    expect(decideIssue({ ...good, state: 'GENERATING' })).toBe('NOT_VERIFIED');
    expect(decideIssue(good)).toBeNull();
  });

  it('FR-009: a stuck generation raises the age signal', () => {
    const changed = new Date('2026-11-10T00:00:00Z');
    expect(
      issuanceAgeSignal(changed, new Date('2026-11-10T01:00:00Z'), 900),
    ).toEqual({
      age_seconds: 3600,
      stuck: true,
    });
  });

  it('FR-009: issuance needs no upload, quarantine or scan step', () => {
    expect(
      decideIssue({
        ...good,
        upload_status: undefined,
        scan_status: undefined,
      }),
    ).toBeNull();
  });

  it('FR-009: verification stays truthful after rotation and revocation', () => {
    const issuedAt = new Date('2026-11-01T00:00:00Z');
    const seal = sealIssuedDocument('d'.repeat(64), 'key-1', issuedAt);
    const key = {
      key_id: 'key-1',
      valid_from: new Date('2026-01-01'),
      rotated_at: null,
      revoked_at: null,
    };
    expect(verifyIssuedDocument(seal, 'd'.repeat(64), [key], null)).toBe(
      'VALID',
    );
    expect(
      verifyIssuedDocument(
        seal,
        'd'.repeat(64),
        [{ ...key, rotated_at: new Date('2026-11-05') }],
        null,
      ),
    ).toBe('VALID_KEY_SINCE_ROTATED');
    expect(
      verifyIssuedDocument(
        seal,
        'd'.repeat(64),
        [{ ...key, revoked_at: new Date('2026-11-05') }],
        null,
      ),
    ).toBe('KEY_REVOKED_AFTER_ISSUE');
    expect(verifyIssuedDocument(seal, 'e'.repeat(64), [key], null)).toBe(
      'BYTES_MISMATCH',
    );
    expect(verifyIssuedDocument(seal, 'd'.repeat(64), [key], 'new-id')).toBe(
      'SUPERSEDED',
    );
  });
});

describe('FR-010 payroll, bank and attendance exports', () => {
  it('FR-010: only an approved snapshot produces a payroll or bank file', () => {
    expect(payrollExportAllowed('APPROVED')).toBe(true);
    expect(payrollExportAllowed('DRAFT')).toBe(false);
    expect(payrollExportAllowed(null)).toBe(false);
  });

  it('FR-010: export success marks nothing paid; partial acks stay indeterminate', () => {
    const out = reconcileBankAcknowledgement(
      ['p1', 'p2', 'p3'],
      new Map([
        ['p1', 'ACKNOWLEDGED' as const],
        ['p2', 'REJECTED' as const],
      ]),
    );
    expect(out.map((o) => o.outcome)).toEqual([
      'ACKNOWLEDGED',
      'REJECTED',
      'INDETERMINATE',
    ]);
    expect(out.every((o) => o.marked_paid === false)).toBe(true);
  });

  it('FR-010: a partial or stale attendance page is not a complete register', () => {
    const complete = {
      page_is_partial: false,
      page_is_stale: false,
      cohort_as_of: new Date(),
      denominator: 30,
      recorded_rows: 30,
      source_versions_bound: true,
    };
    expect(attendanceRegisterLabel(complete)).toBe('COMPLETE_REGISTER');
    expect(
      attendanceRegisterLabel({ ...complete, page_is_partial: true }),
    ).toBe('PARTIAL_NOT_A_REGISTER');
    expect(attendanceRegisterLabel({ ...complete, page_is_stale: true })).toBe(
      'PARTIAL_NOT_A_REGISTER',
    );
    expect(attendanceRegisterLabel({ ...complete, recorded_rows: 29 })).toBe(
      'PARTIAL_NOT_A_REGISTER',
    );
  });
});

/* ------------------------------------------------------------------------------------
 * Wired paths (gen-pipeline): official issue after VERIFIED, payroll and attendance
 * sources. Prisma and every port are in-memory fakes; nothing live is reached.
 * ---------------------------------------------------------------------------------- */

const TEN = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const USR = '33333333-3333-4333-8333-333333333333';
const JOB = '44444444-4444-4444-8444-444444444444';
const PRIOR = '55555555-5555-4555-8555-555555555555';
const SNAP = '66666666-6666-4666-8666-666666666666';
const SESSION = '77777777-7777-4777-8777-777777777777';
const BYTES = Buffer.from('"payee_reference"\r\n"P-1"\r\n');
const DIGEST = createHash('sha256').update(BYTES).digest('hex');

function verifiedJob(over: Record<string, unknown> = {}) {
  return {
    id: JOB,
    tenant_id: TEN,
    organization_id: ORG,
    requester_id: USR,
    purpose: 'PAYSLIP',
    state: 'VERIFIED',
    official_document: true,
    filters: { payroll_snapshot_id: SNAP },
    completeness: 'COMPLETE',
    cohort_row_count: 1,
    artifact_row_count: 1,
    artifact_digest: DIGEST,
    cohort_digest: 'c'.repeat(64),
    template_id: 'payslip',
    template_version: '1',
    locale: 'en-KE',
    row_limit: 10,
    supersedes_id: null as string | null,
    ...over,
  };
}

function issueHarness(opts: {
  job?: Record<string, unknown> | null;
  prior?: { id: string; artifact_digest: string | null } | null;
  published?: boolean;
  issuer?: CohortExportIssuer;
  bytes?: Buffer;
  grant?: boolean;
}) {
  const updates: unknown[] = [];
  const audits: Array<{ action: string; changes: unknown }> = [];
  const job = opts.job === undefined ? verifiedJob() : opts.job;
  const findFirst = jest
    .fn()
    .mockResolvedValueOnce(job)
    .mockResolvedValueOnce(opts.prior ?? null);
  const tx = {
    export_jobs: {
      updateMany: jest.fn((args: unknown) => {
        updates.push(args);
        return Promise.resolve({ count: 1 });
      }),
    },
    audit_logs: {
      create: jest.fn(
        (args: { data: { action: string; changes: unknown } }) => {
          audits.push(args.data);
          return Promise.resolve({});
        },
      ),
    },
  };
  const prisma = {
    export_jobs: { findFirst },
    export_artifacts: {
      findFirst: jest.fn().mockResolvedValue({
        object_ref: 'obj',
        size_bytes: (opts.bytes ?? BYTES).length,
      }),
    },
    export_snapshot_members: {
      findMany: jest.fn().mockResolvedValue([{ source_id: USR }]),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: ORG }]),
    },
    $transaction: jest.fn((cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  const source = {
    purpose: 'PAYSLIP',
    resultsPublished: jest.fn().mockResolvedValue(opts.published ?? true),
  } as unknown as CohortExportSource;
  const keyed: CohortExportIssuer = {
    currentKey: () => Promise.resolve({ key_id: 'key-1' }),
    sign: () => Promise.resolve({ signature_ref: 'sig-1' }),
  };
  const deps = {
    prisma: prisma as never,
    policy: {
      forPurpose: () => ({
        row_limit: 10,
        byte_limit: 1000,
        retention_seconds: 60,
        generation_timeout_ms: 1000,
        official_document: true,
      }),
    },
    sources: [source],
    store: {
      put: jest.fn(),
      remove: jest.fn(),
      readChunk: jest.fn().mockResolvedValue(opts.bytes ?? BYTES),
    },
    grants: opts.grant === false ? {} : { 'export.payslip.request': ['admin'] },
    issuer: opts.issuer ?? keyed,
    now: () => new Date('2026-11-12T00:00:00Z'),
  };
  return { deps, updates, audits, tx };
}

describe('FR-008/FR-009 official issue after VERIFIED (wired)', () => {
  it('FR-009: a verified, published, keyed document is issued and sealed', async () => {
    const h = issueHarness({});
    const out = await issueVerifiedDocument(h.deps, TEN, JOB);
    expect(out).toMatchObject({ state: 'READY', issuer_key_id: 'key-1' });
    expect(h.updates[0]).toMatchObject({
      where: {
        tenant_id: TEN,
        organization_id: ORG,
        id: JOB,
        state: 'VERIFIED',
      },
      data: { state: 'READY', issuer_key_id: 'key-1' },
    });
    const issued = h.audits.find((a) => a.action === 'export.issued');
    expect(issued?.changes).toMatchObject({
      binding: {
        source_digest: 'c'.repeat(64),
        template_id: 'payslip',
        template_version: '1',
        locale: 'en-KE',
        artifact_digest: DIGEST,
      },
      seal: { artifact_digest: DIGEST, issuer_key_id: 'key-1' },
      signature_ref: 'sig-1',
    });
  });

  it('FR-009: with the default (unavailable) issuer the document stays VERIFIED', async () => {
    const h = issueHarness({ issuer: new UnavailableCohortExportIssuer() });
    await expect(issueVerifiedDocument(h.deps, TEN, JOB)).resolves.toEqual({
      state: 'VERIFIED',
      refusal: 'ISSUER_KEY_MISSING',
    });
    expect(h.updates).toHaveLength(0);
  });

  it('FR-009: a signer that refuses keeps the document VERIFIED', async () => {
    const h = issueHarness({
      issuer: {
        currentKey: () => Promise.resolve({ key_id: 'k' }),
        sign: () => Promise.reject(new Error('no signer')),
      },
    });
    await expect(issueVerifiedDocument(h.deps, TEN, JOB)).resolves.toEqual({
      state: 'VERIFIED',
      refusal: 'SIGNER_UNAVAILABLE',
    });
  });

  it('FR-009: an unpublished result is never issued as final (FAILED)', async () => {
    const h = issueHarness({ published: false });
    await expect(issueVerifiedDocument(h.deps, TEN, JOB)).resolves.toEqual({
      state: 'FAILED',
      reason: 'RESULT_UNPUBLISHED',
    });
    expect(h.updates[0]).toMatchObject({ data: { state: 'FAILED' } });
  });

  it('FR-008: an incomplete render (row counts differ) is refused', async () => {
    const h = issueHarness({ job: verifiedJob({ artifact_row_count: 0 }) });
    await expect(issueVerifiedDocument(h.deps, TEN, JOB)).resolves.toEqual({
      state: 'FAILED',
      reason: 'RENDER_INCOMPLETE',
    });
  });

  it('FR-008: stored bytes that do not hash to the digest are refused', async () => {
    const h = issueHarness({
      bytes: Buffer.from('tampered bytes here!!!!!!!'),
    });
    await expect(
      issueVerifiedDocument(h.deps, TEN, JOB),
    ).resolves.toMatchObject({
      state: 'FAILED',
    });
  });

  it('FR-009: a revoked requester cannot have the document issued', async () => {
    const h = issueHarness({ grant: false });
    await expect(issueVerifiedDocument(h.deps, TEN, JOB)).resolves.toEqual({
      state: 'FAILED',
      reason: 'REQUESTER_REVOKED',
    });
  });

  it('FR-008: a correction links supersession and leaves the prior issue untouched', async () => {
    const h = issueHarness({
      job: verifiedJob({ supersedes_id: PRIOR }),
      prior: { id: PRIOR, artifact_digest: 'f'.repeat(64) },
    });
    await expect(
      issueVerifiedDocument(h.deps, TEN, JOB),
    ).resolves.toMatchObject({
      state: 'READY',
    });
    expect(h.updates).toHaveLength(1);
    expect(h.audits.map((a) => a.action)).toEqual([
      'export.issued',
      'export.superseded',
    ]);
    expect(
      h.audits.find((a) => a.action === 'export.issued')?.changes,
    ).toMatchObject({
      supersession: {
        supersedes_id: PRIOR,
        prior_digest: 'f'.repeat(64),
        corrected_digest: DIGEST,
      },
    });
  });

  it('FR-008: a correction with unchanged bytes is refused', async () => {
    const h = issueHarness({
      job: verifiedJob({ supersedes_id: PRIOR }),
      prior: { id: PRIOR, artifact_digest: DIGEST },
    });
    await expect(issueVerifiedDocument(h.deps, TEN, JOB)).resolves.toEqual({
      state: 'FAILED',
      reason: 'CORRECTION_UNCHANGED',
    });
  });

  it('FR-009: a job that is not VERIFIED is not issuable', async () => {
    const h = issueHarness({ job: null });
    await expect(issueVerifiedDocument(h.deps, TEN, JOB)).resolves.toEqual({
      state: 'NOT_ISSUABLE',
    });
  });
});

function payrollReader(status: string | null): PayrollSnapshotReader {
  return {
    findSnapshot: (t, o, id) =>
      Promise.resolve(
        status === null
          ? null
          : { id, tenant_id: t, organization_id: o, status, version: '3' },
      ),
    readLines: (t, o) =>
      Promise.resolve([
        {
          payee_id: USR,
          tenant_id: t,
          organization_id: o,
          line_version: '1',
          staff_id: 'P-1',
          net_amount: '1234.50',
          currency: 'KES',
        },
      ]),
  };
}
const leaf = { tenantWide: false, organizationIds: [ORG] };

describe('FR-010 payroll and bank sources (wired)', () => {
  it('FR-010: the default reader has no approved snapshot, so the bank file refuses', async () => {
    const src = new CohortExportPayrollBankFileSource(payrollReader(null));
    await expect(
      src.resolveMembers(TEN, leaf, { payroll_snapshot_id: SNAP }),
    ).rejects.toThrow('not approved');
  });

  it('FR-010: a draft snapshot refuses; an approved one binds its payees', async () => {
    await expect(
      new CohortExportPayrollBankFileSource(
        payrollReader('DRAFT'),
      ).resolveMembers(TEN, leaf, { payroll_snapshot_id: SNAP }),
    ).rejects.toThrow();
    const members = await new CohortExportPayrollBankFileSource(
      payrollReader('APPROVED'),
    ).resolveMembers(TEN, leaf, { payroll_snapshot_id: SNAP });
    expect(members).toEqual([
      { source_id: USR, organization_id: ORG, source_version: '3:1' },
    ]);
  });

  it('FR-010: money stays a currency-bearing decimal string, never summed', async () => {
    const read = await new CohortExportPayrollBankFileSource(
      payrollReader('APPROVED'),
    ).readRows(TEN, [ORG], [USR], { payroll_snapshot_id: SNAP });
    expect(read.rows).toEqual([
      { staff_id: 'P-1', currency: 'KES', net_amount: '1234.50' },
    ]);
    // D29-NOPAYEE-004: the same three columns as the payroll bank file.
    expect(
      new CohortExportPayrollBankFileSource(payrollReader('APPROVED')).columns,
    ).toEqual(['staff_id', 'currency', 'net_amount']);
  });

  it('FR-010: unknown filters and tenant-wide scope are refused', async () => {
    expect(() => payrollFilters({ status: 'PAID' }, false)).toThrow();
    expect(() => payrollFilters({ payee_id: USR }, false)).toThrow();
    await expect(
      new CohortExportPayrollBankFileSource(
        payrollReader('APPROVED'),
      ).resolveMembers(
        TEN,
        { tenantWide: true, organizationIds: [] },
        { payroll_snapshot_id: SNAP },
      ),
    ).rejects.toThrow();
  });

  it('FR-009: a payslip result is published only while its snapshot is approved', async () => {
    const f = { payroll_snapshot_id: SNAP };
    await expect(
      new CohortExportPayslipSource(payrollReader('APPROVED')).resultsPublished(
        TEN,
        [ORG],
        [USR],
        f,
      ),
    ).resolves.toBe(true);
    await expect(
      new CohortExportPayslipSource(payrollReader('REOPENED')).resultsPublished(
        TEN,
        [ORG],
        [USR],
        f,
      ),
    ).resolves.toBe(false);
  });

  it('FR-010: a partial bank acknowledgement records per-payee INDETERMINATE and marks nothing paid', async () => {
    const P2 = '88888888-8888-4888-8888-888888888888';
    const audits: Array<{ action: string; changes: unknown }> = [];
    const prisma = {
      export_jobs: { findFirst: jest.fn().mockResolvedValue({ id: JOB }) },
      export_snapshot_members: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ source_id: USR }, { source_id: P2 }]),
      },
      $transaction: jest.fn((cb: (t: unknown) => unknown) =>
        cb({
          audit_logs: {
            create: (a: { data: { action: string; changes: unknown } }) => {
              audits.push(a.data);
              return Promise.resolve({});
            },
          },
        }),
      ),
    };
    const ev = await recordBankAcknowledgement(
      prisma as never,
      { tenantId: TEN, organizationId: ORG, actorId: USR },
      JOB,
      new Map([[USR, 'ACKNOWLEDGED' as const]]),
    );
    expect(ev.indeterminate).toBe(1);
    expect(ev.outcomes.every((o) => o.marked_paid === false)).toBe(true);
    expect(prisma.export_jobs.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TEN,
          organization_id: ORG,
        }),
      }),
    );
    expect(audits[0].action).toBe('export.bank_acknowledgement');
    await expect(
      recordBankAcknowledgement(
        prisma as never,
        { tenantId: TEN, organizationId: ORG, actorId: USR },
        JOB,
        new Map([
          ['99999999-9999-4999-8999-999999999999', 'ACKNOWLEDGED' as const],
        ]),
      ),
    ).rejects.toThrow();
  });
});

function attendancePrisma(opts: {
  committed?: boolean;
  roster?: number;
  entryCount?: number;
  rosterVersion?: number;
  correction?: { version_no: number; status: string } | null;
}) {
  const L1 = 'aaaaaaaa-0000-4000-8000-000000000001';
  const L2 = 'aaaaaaaa-0000-4000-8000-000000000002';
  return {
    attendance_sessions: {
      findFirst: jest.fn().mockResolvedValue({
        id: SESSION,
        session_date: new Date('2026-11-10T00:00:00Z'),
        roster_version: opts.rosterVersion ?? 1,
      }),
    },
    attendance_commits: {
      findFirst: jest.fn().mockResolvedValue(
        opts.committed === false
          ? null
          : {
              id: 'commit-1',
              entry_count: opts.entryCount ?? 2,
              base_roster_version: 1,
              policy_version_id: 'pv-1',
              committed_at: new Date('2026-11-10T09:00:00Z'),
            },
      ),
    },
    attendance_session_marks: {
      count: jest.fn().mockResolvedValue(opts.roster ?? 2),
    },
    attendance_commit_marks: {
      findMany: jest.fn().mockResolvedValue([
        {
          learner_id: L1,
          tenant_id: TEN,
          organization_id: ORG,
          status: 'PRESENT',
        },
        {
          learner_id: L2,
          tenant_id: TEN,
          organization_id: ORG,
          status: 'ABSENT',
        },
      ]),
    },
    attendance_corrections: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          opts.correction ? [{ learner_id: L2, ...opts.correction }] : [],
        ),
    },
    students: {
      findMany: jest.fn().mockResolvedValue([
        { id: L1, admission_number: 'A1' },
        { id: L2, admission_number: 'A2' },
      ]),
    },
  };
}
const approvedSuppression: AttendanceSuppressionPolicySource = {
  forOrganization: () =>
    Promise.resolve({
      policy_version: 'sp-1',
      min_denominator: 1,
      redacted_columns: [],
    }),
};
const sessionFilter = { session_id: SESSION };

describe('FR-010 attendance register source (wired)', () => {
  it('FR-010: with no approved suppression rule the register refuses', async () => {
    const src = new CohortExportAttendanceSource(
      attendancePrisma({}) as never,
      new UndecidedAttendanceSuppressionPolicy(),
    );
    await expect(src.resolveMembers(TEN, leaf, sessionFilter)).rejects.toThrow(
      'suppression',
    );
  });

  it('FR-010: an uncommitted, partial or stale page is never a complete register', async () => {
    for (const opts of [
      { committed: false },
      { roster: 3 },
      { entryCount: 3 },
      { rosterVersion: 2 },
    ]) {
      const src = new CohortExportAttendanceSource(
        attendancePrisma(opts) as never,
        approvedSuppression,
      );
      await expect(
        src.resolveMembers(TEN, leaf, sessionFilter),
      ).rejects.toThrow();
    }
  });

  it('FR-010: a complete register carries exact denominators, as-of and source versions', async () => {
    const prisma = attendancePrisma({
      correction: { version_no: 2, status: 'LATE' },
    });
    const src = new CohortExportAttendanceSource(
      prisma as never,
      approvedSuppression,
    );
    const members = await src.resolveMembers(TEN, leaf, sessionFilter);
    expect(members.map((m) => m.source_version)).toEqual([
      'commit-1:0:PRESENT',
      'commit-1:2:LATE',
    ]);
    const read = await src.readRows(
      TEN,
      [ORG],
      members.map((m) => m.source_id),
      sessionFilter,
    );
    expect(read.rows[1]).toMatchObject({
      admission_number: 'A2',
      session_date: '2026-11-10',
      status: 'LATE',
      register_label: 'COMPLETE_REGISTER',
      denominator: 2,
      recorded: 2,
      as_of: '2026-11-10T09:00:00.000Z',
    });
    expect(prisma.attendance_sessions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TEN, organization_id: ORG, id: SESSION },
      }),
    );
  });

  it('FR-010: suppression below the minimum cohort and redaction apply', async () => {
    const tight: AttendanceSuppressionPolicySource = {
      forOrganization: () =>
        Promise.resolve({
          policy_version: 'sp-2',
          min_denominator: 5,
          redacted_columns: [],
        }),
    };
    await expect(
      new CohortExportAttendanceSource(
        attendancePrisma({}) as never,
        tight,
      ).resolveMembers(TEN, leaf, sessionFilter),
    ).rejects.toThrow('suppressed');
    const redacting: AttendanceSuppressionPolicySource = {
      forOrganization: () =>
        Promise.resolve({
          policy_version: 'sp-3',
          min_denominator: 1,
          redacted_columns: ['admission_number', 'denominator'],
        }),
    };
    const src = new CohortExportAttendanceSource(
      attendancePrisma({}) as never,
      redacting,
    );
    const ids = (await src.resolveMembers(TEN, leaf, sessionFilter)).map(
      (m) => m.source_id,
    );
    const read = await src.readRows(TEN, [ORG], ids, sessionFilter);
    expect(read.rows[0].admission_number).toBeNull();
    // Counts are never redactable.
    expect(read.rows[0].denominator).toBe(2);
  });
});
