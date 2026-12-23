/**
 * Feature 83 FR-015 / US-83.8 (BP-RIGHTS-ACCESS-001 / BP-RIGHTS-ACCESS-AC-001
 * / BP-BLUEPRINT-0434-R02-AC-001): access/portability export and its
 * single-use capability. Written, not run (owner order 2026-11-10).
 */
import { RightsCaseExportService } from './rights-case-export.service';
import { RightsCaseExportDeliveryService } from './rights-case-export-delivery.service';
import { RightsCaseDecisionService } from './rights-case-decision.service';
import {
  capabilityTokenDigest,
  copyStatesFromWorkItems,
} from './rights-case-export-helper';
import { PrivacyActor } from './privacy-rights-scope.helper';
import { SourceRecord } from './rights-fulfilment.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const SUBJECT = '66666666-6666-4666-8666-666666666666';
const OTHER = '77777777-7777-4777-8777-777777777777';
const CASE = '88888888-8888-4888-8888-888888888888';
const INTENT = '99999999-9999-4999-8999-999999999999';

const handler: PrivacyActor = {
  tenantId: TENANT,
  userId: '44444444-4444-4444-8444-444444444444',
  scope: { tenantWide: false, organizationIds: [SCHOOL] },
};
const subjectPrincipal: PrivacyActor = { ...handler, userId: SUBJECT };
const strangerPrincipal: PrivacyActor = { ...handler, userId: OTHER };

const grantedCase = {
  id: CASE,
  organization_id: SCHOOL,
  case_type: 'ACCESS',
  status: 'FULFILLING',
  decision: 'GRANTED',
  requester_authority: 'SUBJECT',
  requester_ref: null,
  subject_ref: SUBJECT,
  identity_verified_at: new Date('2026-11-01T00:00:00Z'),
};

const records: SourceRecord[] = [
  {
    source: 'students',
    recordId: 'r1',
    fieldOwners: { name: SUBJECT, sibling_name: OTHER, notes: SUBJECT },
    fields: { name: 'Ama', sibling_name: 'Kofi', notes: 'n' },
  },
];

function harness(opts: {
  caseRow?: Record<string, unknown> | null;
  exportRow?: Record<string, unknown> | null;
  cap?: Record<string, unknown> | null;
  records?: SourceRecord[] | null;
  artifactRef?: string | null;
  lifetime?: number | null;
}) {
  const created: Record<string, unknown>[] = [];
  const db = {
    rights_cases: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.caseRow === undefined ? grantedCase : opts.caseRow,
        ),
    },
    rights_work_items: {
      findMany: jest.fn().mockResolvedValue([
        { store: 'DATABASE', state: 'DONE' },
        { store: 'PROVIDER', state: 'FAILED' },
        { store: 'BACKUP', state: 'EXCEPTED' },
      ]),
    },
    rights_access_exports: {
      findFirst: jest.fn().mockResolvedValue(opts.exportRow ?? null),
      create: jest.fn(async (args: { data: Record<string, unknown> }) => {
        created.push(args.data);
        return { id: 'e1', created_at: new Date(), ...args.data };
      }),
    },
    rights_export_capabilities: {
      findFirst: jest.fn().mockResolvedValue(opts.cap ?? null),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      create: jest.fn().mockResolvedValue({
        id: 'cap1',
        expires_at: new Date(Date.now() + 1000),
      }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    ...db,
    $transaction: jest.fn(async (fn: (t: typeof db) => unknown) => fn(db)),
  };
  const inventory = {
    collect: jest
      .fn()
      .mockResolvedValue(opts.records === undefined ? records : opts.records),
  };
  const artifacts = {
    put: jest
      .fn()
      .mockResolvedValue(
        opts.artifactRef === undefined ? 'artifact-1' : opts.artifactRef,
      ),
    open: jest.fn().mockResolvedValue({
      bytes: Buffer.from('{}'),
      contentType: 'application/json',
    }),
  };
  const policy = {
    lifetimeMs: () => (opts.lifetime === undefined ? 60_000 : opts.lifetime),
  };
  const exportSvc = new RightsCaseExportService(
    prisma as never,
    inventory as never,
    artifacts as never,
    policy as never,
  );
  const delivery = new RightsCaseExportDeliveryService(
    prisma as never,
    artifacts as never,
  );
  return { db, prisma, inventory, artifacts, exportSvc, delivery, created };
}

const prepareDto = {
  intent_id: INTENT,
  appeal_path: 'Write to the school DPO',
};

describe('FR-015 / US-83.8 an approved access decision yields a stable, redacted export', () => {
  it('redacts third-party fields, reports partial provider and backup state, never returns records', async () => {
    const h = harness({});
    const manifest = await h.exportSvc.prepare(handler, CASE, prepareDto);
    expect(manifest.redacted_third_party_fields).toBe(1);
    expect(manifest.record_count).toBe(1);
    expect(manifest).not.toHaveProperty('records');
    expect(manifest.copies).toEqual([
      { copy: 'BACKUP', store: 'BACKUP', state: 'LEGAL_HOLD' },
      { copy: 'DATABASE', store: 'DATABASE', state: 'COMPLETE' },
      { copy: 'PROVIDER', store: 'PROVIDER', state: 'PARTIAL' },
    ]);
    expect(manifest.delivery).toBe('MANUAL_THROUGH_SCHOOL');
    const bytes: Buffer = h.artifacts.put.mock.calls[0][2];
    expect(bytes.toString()).not.toContain('Kofi');
    expect(h.db.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('is stable: the same inputs give the same digest', async () => {
    const a = harness({});
    const b = harness({});
    const ma = await a.exportSvc.prepare(handler, CASE, prepareDto);
    const mb = await b.exportSvc.prepare(handler, CASE, prepareDto);
    expect(ma.digest).toBe(mb.digest);
  });

  it('returns the existing export on a second prepare without re-collecting', async () => {
    const existing = {
      id: 'e1',
      case_id: CASE,
      digest: 'd'.repeat(64),
      record_count: 1,
      redacted_third_party_fields: 1,
      withheld: [],
      copies: [],
      appeal_path: 'x',
      artifact_ref: 'artifact-1',
      created_at: new Date(),
    };
    const h = harness({ exportRow: existing });
    const m = await h.exportSvc.prepare(handler, CASE, prepareDto);
    expect(m.digest).toBe(existing.digest);
    expect(h.inventory.collect).not.toHaveBeenCalled();
  });

  it('records a lawful denial of one element with its appeal path', async () => {
    const h = harness({});
    const m = await h.exportSvc.prepare(handler, CASE, {
      ...prepareDto,
      withholdings: [
        { source: 'students', field: 'notes', basis_ref: 'LAW-1' },
      ],
    });
    expect(m.appeal_path).toBe('Write to the school DPO');
    expect(h.created[0].withheld).toEqual([
      { source: 'students', field: 'notes', basis_ref: 'LAW-1' },
    ]);
    const doc = JSON.parse(h.artifacts.put.mock.calls[0][2].toString());
    expect(doc.records[0].fields).toEqual({ name: 'Ama' });
  });

  it('predicates tenant and school on the case read', async () => {
    const h = harness({});
    await h.exportSvc.prepare(handler, CASE, prepareDto);
    expect(h.db.rights_cases.findFirst.mock.calls[0][0].where).toMatchObject({
      id: CASE,
      tenant_id: TENANT,
      organization_id: { in: [SCHOOL] },
    });
  });

  it('refuses a denied case (the unrelated-guardian denial) without naming the subject', async () => {
    const h = harness({
      caseRow: { ...grantedCase, status: 'DECIDED', decision: 'DENIED' },
    });
    await expect(
      h.exportSvc.prepare(handler, CASE, prepareDto),
    ).rejects.toMatchObject({
      response: { code: 'RIGHTS.CASE.TRANSITION_INVALID' },
    });
    expect(h.inventory.collect).not.toHaveBeenCalled();
  });

  it('stays disabled while no source inventory is bound', async () => {
    const h = harness({ records: null });
    await expect(
      h.exportSvc.prepare(handler, CASE, prepareDto),
    ).rejects.toMatchObject({ response: { code: 'RIGHTS.EXPORT.DISABLED' } });
    expect(h.db.rights_access_exports.create).not.toHaveBeenCalled();
  });
});

describe('FR-015 the export is delivered only as a single-use capability bound to requester and case', () => {
  const exportRow = {
    id: 'e1',
    case_id: CASE,
    digest: 'd'.repeat(64),
    record_count: 1,
    redacted_third_party_fields: 1,
    withheld: [],
    copies: [],
    appeal_path: 'x',
    artifact_ref: 'artifact-1',
    created_at: new Date(),
  };
  const issueDto = { intent_id: INTENT, requester_ref: SUBJECT };

  it('issues a capability, stores only the digest and audits the issuance', async () => {
    const h = harness({ exportRow });
    const out = await h.exportSvc.issue(handler, CASE, issueDto);
    const data = h.db.rights_export_capabilities.create.mock.calls[0][0].data;
    expect(data.token_digest).toBe(capabilityTokenDigest(out.token));
    expect(data).not.toHaveProperty('token');
    expect(data.requester_ref).toBe(SUBJECT);
    expect(h.db.rights_export_capabilities.updateMany).toHaveBeenCalled();
    expect(h.db.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'privacy.rights_export.capability_issued',
    );
  });

  it('refuses issuance to anyone but the verified requester', async () => {
    const h = harness({ exportRow });
    await expect(
      h.exportSvc.issue(handler, CASE, { ...issueDto, requester_ref: OTHER }),
    ).rejects.toMatchObject({
      response: { code: 'RIGHTS.EXPORT.CAPABILITY_INVALID' },
    });
  });

  it('stays disabled while the export lane has not set a lifetime', async () => {
    const h = harness({ exportRow, lifetime: null });
    await expect(
      h.exportSvc.issue(handler, CASE, issueDto),
    ).rejects.toMatchObject({ response: { code: 'RIGHTS.EXPORT.DISABLED' } });
  });

  it('stays disabled while byte storage is disabled', async () => {
    const h = harness({ exportRow: { ...exportRow, artifact_ref: null } });
    await expect(
      h.exportSvc.issue(handler, CASE, issueDto),
    ).rejects.toMatchObject({ response: { code: 'RIGHTS.EXPORT.DISABLED' } });
  });

  const token = 'T'.repeat(43);
  const liveCap = {
    id: 'cap1',
    case_id: CASE,
    requester_ref: SUBJECT,
    token_digest: capabilityTokenDigest(token),
    expires_at: new Date(Date.now() + 60_000),
    consumed_at: null,
    revoked_at: null,
    rights_access_exports: {
      artifact_ref: 'artifact-1',
      digest: 'd'.repeat(64),
    },
  };

  it('redeems once for the verified requester and audits the download', async () => {
    const h = harness({ cap: liveCap });
    const out = await h.delivery.redeem(subjectPrincipal, {
      case_id: CASE,
      token,
    });
    expect(out.bytes).toBeInstanceOf(Buffer);
    expect(
      h.db.rights_export_capabilities.updateMany.mock.calls[0][0].where,
    ).toMatchObject({ consumed_at: null, revoked_at: null, tenant_id: TENANT });
    expect(h.db.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'privacy.rights_export.downloaded',
    );
  });

  it.each([
    ['a second use', { ...liveCap, consumed_at: new Date() }, subjectPrincipal],
    [
      'a revoked capability',
      { ...liveCap, revoked_at: new Date() },
      subjectPrincipal,
    ],
    [
      'expiry',
      { ...liveCap, expires_at: new Date(Date.now() - 1) },
      subjectPrincipal,
    ],
    ['a wrong requester (unrelated guardian)', liveCap, strangerPrincipal],
    ['an unknown token', null, subjectPrincipal],
  ])(
    'refuses %s with the non-disclosing denial and audits it',
    async (_l, cap, who) => {
      const h = harness({ cap: cap as never });
      await expect(
        h.delivery.redeem(who, { case_id: CASE, token }),
      ).rejects.toMatchObject({
        response: { code: 'RIGHTS.EXPORT.CAPABILITY_INVALID' },
      });
      expect(h.artifacts.open).not.toHaveBeenCalled();
      expect(h.db.audit_logs.create.mock.calls[0][0].data.action).toBe(
        'privacy.rights_export.redeem_denied',
      );
    },
  );

  it('refuses when a concurrent redemption consumed it first', async () => {
    const h = harness({ cap: liveCap });
    h.db.rights_export_capabilities.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      h.delivery.redeem(subjectPrincipal, { case_id: CASE, token }),
    ).rejects.toMatchObject({
      response: { code: 'RIGHTS.EXPORT.CAPABILITY_INVALID' },
    });
  });
});

describe('US-83.8 a verified subject with a legal hold gets a copy-by-copy lawful-restriction receipt', () => {
  it('plans the held store EXCEPTED with its basis on an access decision', async () => {
    const db = {
      rights_cases: {
        findFirst: jest.fn().mockResolvedValue({
          id: CASE,
          status: 'IDENTITY_VERIFIED',
          case_type: 'ACCESS',
          version: 2,
          organization_id: SCHOOL,
          subject_ref: SUBJECT,
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirstOrThrow: jest.fn().mockResolvedValue({ id: CASE }),
      },
      rights_work_items: { upsert: jest.fn().mockResolvedValue({}) },
      students: { findMany: jest.fn().mockResolvedValue([]) },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
      privacy_legal_holds: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn(
        async (fn: (t: unknown) => unknown): Promise<unknown> => fn(db),
      ),
    };
    const prisma = {
      $transaction: jest.fn(async (fn: (t: typeof db) => unknown) => fn(db)),
    };
    const svc = new RightsCaseDecisionService(prisma as never);
    await svc.decide(handler, CASE, {
      expected_version: 2,
      decision: 'PARTIAL',
      reason: 'legal hold on backups',
      stores: ['DATABASE'],
      holds: [{ store: 'BACKUP', basis_ref: 'HOLD-7' }],
    });
    const creates = db.rights_work_items.upsert.mock.calls.map(
      (c) => c[0].create,
    );
    expect(creates).toEqual([
      expect.objectContaining({ store: 'DATABASE', state: 'PENDING' }),
      expect.objectContaining({
        store: 'BACKUP',
        state: 'EXCEPTED',
        lawful_exception_ref: 'HOLD-7',
      }),
    ]);
  });

  it('reports the held copy as LEGAL_HOLD and completed copies as COMPLETE', () => {
    expect(
      copyStatesFromWorkItems([
        { store: 'DATABASE', state: 'DONE' },
        { store: 'BACKUP', state: 'EXCEPTED' },
      ]).map((c) => c.state),
    ).toEqual(['LEGAL_HOLD', 'COMPLETE']);
  });
});
