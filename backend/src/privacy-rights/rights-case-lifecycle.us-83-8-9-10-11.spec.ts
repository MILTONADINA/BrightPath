import { RightsCaseDecisionService } from './rights-case-decision.service';
import { RightsCaseFulfilmentService } from './rights-case-fulfilment.service';
import { ProcessingRestrictionBoundaryService } from './processing-restriction-boundary.service';
import { PrivacyActor } from './privacy-rights-scope.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SUBJECT = '66666666-6666-4666-8666-666666666666';
const actor: PrivacyActor = {
  tenantId: TENANT,
  userId: '44444444-4444-4444-8444-444444444444',
  scope: { tenantWide: true, organizationIds: [] },
};

function txMock(caseRow: Record<string, unknown> | null) {
  const tx = {
    rights_cases: {
      findFirst: jest.fn().mockResolvedValue(caseRow),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findFirstOrThrow: jest.fn().mockResolvedValue({ id: 'c1' }),
    },
    rights_work_items: {
      upsert: jest.fn().mockResolvedValue({}),
      findFirst: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    rights_receipts: { create: jest.fn().mockResolvedValue({}) },
    correction_links: { create: jest.fn().mockResolvedValue({ id: 'l1' }) },
    students: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
    },
    public_users: { findFirst: jest.fn().mockResolvedValue(null) },
    user_roles: { findFirst: jest.fn().mockResolvedValue(null) },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    privacy_legal_holds: { findFirst: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn(
      async (fn: (t: unknown) => unknown): Promise<unknown> => fn(tx),
    ),
  };
  const prisma = {
    $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return { prisma, tx };
}

const received = {
  id: 'c1',
  status: 'RECEIVED',
  case_type: 'ACCESS',
  version: 1,
  organization_id: null,
  subject_ref: SUBJECT,
  decision: null,
};

describe('US-83.8 unrelated guardian is denied without revealing the subject', () => {
  it('decides DENIED with the not-found reason and never touches the subject', async () => {
    const { prisma, tx } = txMock(received);
    const svc = new RightsCaseDecisionService(prisma as never);
    await svc.verifyIdentity(actor, 'c1', {
      expected_version: 1,
      requester_authority: 'UNRELATED',
      subject_ref: SUBJECT,
      authority_evidence_ref: 'ev',
    });
    expect(tx.students.findFirst).not.toHaveBeenCalled();
    expect(tx.rights_cases.updateMany.mock.calls[0][0].data).toMatchObject({
      status: 'DECIDED',
      decision: 'DENIED',
      decision_reason: 'RIGHTS.SUBJECT.UNRESOLVED',
    });
  });
  it('a cross-tenant subject gets the same denial', async () => {
    const { prisma, tx } = txMock(received);
    const svc = new RightsCaseDecisionService(prisma as never);
    await svc.verifyIdentity(actor, 'c1', {
      expected_version: 1,
      requester_authority: 'SUBJECT',
      subject_ref: SUBJECT,
      authority_evidence_ref: 'ev',
    });
    expect(tx.students.findFirst.mock.calls[0][0].where).toMatchObject({
      id: SUBJECT,
      tenant_id: TENANT,
    });
    expect(tx.rights_cases.updateMany.mock.calls[0][0].data).toMatchObject({
      decision: 'DENIED',
    });
  });
  it('a stale version is refused', async () => {
    const { prisma } = txMock(received);
    const svc = new RightsCaseDecisionService(prisma as never);
    await expect(
      svc.appeal(actor, 'c1', { expected_version: 7, reason: 'x' }),
    ).rejects.toMatchObject({
      response: { code: 'RIGHTS.CASE.VERSION_STALE' },
    });
  });
});

describe('US-83.11 / FR-013 an approved erasure plans every store and stays open until done', () => {
  it('creates one work item per store with legal-hold exceptions', async () => {
    const { prisma, tx } = txMock({
      ...received,
      status: 'IDENTITY_VERIFIED',
      case_type: 'ERASURE',
    });
    const svc = new RightsCaseDecisionService(prisma as never);
    await svc.decide(actor, 'c1', {
      expected_version: 1,
      decision: 'PARTIAL',
      reason: 'finance history retained',
      holds: [{ store: 'BACKUP', basis_ref: 'retention:finance:v1' }],
    });
    expect(tx.rights_work_items.upsert).toHaveBeenCalledTimes(9);
    const backup = tx.rights_work_items.upsert.mock.calls
      .map((c) => c[0].create)
      .find((c) => c.store === 'BACKUP');
    expect(backup).toMatchObject({
      state: 'EXCEPTED',
      lawful_exception_ref: 'retention:finance:v1',
    });
    expect(tx.rights_cases.updateMany.mock.calls[0][0].data).toMatchObject({
      status: 'FULFILLING',
    });
  });
  it('refuses closure while a provider item failed', async () => {
    const { prisma, tx } = txMock({
      ...received,
      status: 'FULFILLING',
      case_type: 'ERASURE',
    });
    tx.rights_work_items.findMany.mockResolvedValue([
      { store: 'DATABASE', state: 'DONE', lawful_exception_ref: null },
      { store: 'PROVIDER', state: 'FAILED', lawful_exception_ref: null },
    ]);
    const svc = new RightsCaseFulfilmentService(prisma as never);
    await expect(
      svc.close(actor, 'c1', {
        expected_version: 1,
        notice: 'n',
        appeal_path: 'a',
      }),
    ).rejects.toMatchObject({
      response: {
        code: 'RIGHTS.CASE.NOT_CLOSABLE',
        details: { open_stores: ['PROVIDER'] },
      },
    });
    expect(tx.rights_receipts.create).not.toHaveBeenCalled();
  });
  it('closes with a copy-by-copy receipt once every item is done or excepted', async () => {
    const { prisma, tx } = txMock({
      ...received,
      status: 'FULFILLING',
      case_type: 'ERASURE',
    });
    tx.rights_work_items.findMany.mockResolvedValue([
      { store: 'DATABASE', state: 'DONE', lawful_exception_ref: null },
      { store: 'BACKUP', state: 'EXCEPTED', lawful_exception_ref: 'hold:1' },
    ]);
    const svc = new RightsCaseFulfilmentService(prisma as never);
    const r = await svc.close(actor, 'c1', {
      expected_version: 1,
      notice: 'n',
      appeal_path: 'a',
    });
    expect(r.copies).toHaveLength(2);
    expect(tx.rights_receipts.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      case_id: 'c1',
    });
  });
  it('a replayed attempt id changes nothing', async () => {
    const { prisma, tx } = txMock({ ...received, status: 'FULFILLING' });
    tx.rights_work_items.findFirst.mockResolvedValue({
      id: 'w',
      state: 'FAILED',
      retries: 0,
      attempt_ids: ['a1'],
    });
    const svc = new RightsCaseFulfilmentService(prisma as never);
    const r = await svc.recordAttempt(actor, 'c1', 'PROVIDER', {
      attempt_id: 'a1',
      outcome: 'DONE',
    });
    expect(r).toMatchObject({ state: 'FAILED', changed: false });
    expect(tx.rights_work_items.updateMany).not.toHaveBeenCalled();
  });
});

describe('US-83.9 correction appends a linked superseding fact', () => {
  it('appends with propagation state visible', async () => {
    const { prisma, tx } = txMock({
      ...received,
      status: 'DECIDED',
      case_type: 'CORRECTION',
      decision: 'GRANTED',
    });
    const svc = new RightsCaseFulfilmentService(prisma as never);
    await svc.appendCorrection(actor, 'c1', {
      intent_id: '77777777-7777-4777-8777-777777777777',
      fact_domain: 'MONEY',
      superseded_fact_ref: 'payment:1',
      new_fact_ref: 'payment-correction:2',
      reason: 'wrong amount',
      propagation: [{ target: 'provider-x', state: 'FAILED' }],
    });
    expect(tx.correction_links.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      superseded_fact_ref: 'payment:1',
      propagation: [{ target: 'provider-x', state: 'FAILED' }],
    });
  });
  it('refuses a self-link before any write', async () => {
    const { prisma, tx } = txMock({
      ...received,
      status: 'DECIDED',
      case_type: 'CORRECTION',
      decision: 'GRANTED',
    });
    const svc = new RightsCaseFulfilmentService(prisma as never);
    await expect(
      svc.appendCorrection(actor, 'c1', {
        intent_id: '77777777-7777-4777-8777-777777777777',
        fact_domain: 'ACADEMIC',
        superseded_fact_ref: 'grade:1',
        new_fact_ref: 'grade:1',
        reason: 'x',
      }),
    ).rejects.toMatchObject({
      response: { code: 'RIGHTS.CORRECTION.NOT_APPEND' },
    });
    expect(tx.correction_links.create).not.toHaveBeenCalled();
  });
});

describe('US-83.10 dependent processing stops at the restriction boundary', () => {
  it('stops a matching job and admits only the named exception', async () => {
    const rows = [
      {
        id: 'r1',
        purpose: 'newsletter',
        data_classes: ['PHOTO'],
        effective_from: new Date('2026-01-01T00:00:00Z'),
        lifted_at: null,
        exceptions: [
          { kind: 'LEGAL_HOLD', ref: 'hold:1', operation: 'archive.preserve' },
        ],
      },
    ];
    const prisma = {
      processing_restrictions: { findMany: jest.fn().mockResolvedValue(rows) },
    };
    const svc = new ProcessingRestrictionBoundaryService(prisma as never);
    const job = {
      subject_ref: SUBJECT,
      operation: 'newsletter.send',
      purpose: 'newsletter',
      data_classes: ['PHOTO'],
    };
    await expect(svc.admitted(TENANT, SUBJECT, job)).resolves.toEqual({
      proceed: false,
      restrictionId: 'r1',
    });
    await expect(
      svc.admitted(TENANT, SUBJECT, { ...job, operation: 'archive.preserve' }),
    ).resolves.toEqual({
      proceed: true,
      exceptionRef: 'hold:1',
    });
    expect(
      prisma.processing_restrictions.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      subject_ref: SUBJECT,
    });
    await expect(svc.check(actor, job)).resolves.toEqual({ proceed: false });
  });
});
