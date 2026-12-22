import { Prisma } from '@prisma/client';
import { DeliveryTestPrisma } from './report-card-delivery.spec-helper';
import { ReportCardDeliveryLifecycleService } from './report-card-delivery-lifecycle.service';
import * as governance from './report-card-delivery-governance.helper';
import {
  publishDeliveryPolicy,
  effectiveDeliveryPolicy,
} from './report-card-delivery-policy.helper';
import { writeDeliveryObservation } from './report-card-delivery-write.helper';
import { recordDigest } from '../record-boundary-common.helper';

const T = '10000000-0000-4000-8000-000000000001';
const O = '20000000-0000-4000-8000-000000000001';
const A = '30000000-0000-4000-8000-000000000001';
const S = '30000000-0000-4000-8000-000000000002';
const I = '40000000-0000-4000-8000-000000000001';
const G = '40000000-0000-4000-8000-000000000002';
const D = '50000000-0000-4000-8000-000000000001';
const now = new Date('2026-12-22T12:00:00Z');
const actor: governance.DeliveryActor = {
  tenantId: T,
  organizationId: O,
  personId: A,
  scope: { tenantWide: false, organizationIds: [O] },
};
const evidence = {
  reason: 'Channel outcome reviewed',
  evidence: 'Observation one',
  provenance: 'School delivery desk',
  subjectId: S,
};
const policyInput: governance.DeliveryPolicyInput = {
  ...evidence,
  intentId: I,
  baseVersion: 0,
  channels: ['email'],
  recipientRelationships: ['guardian'],
  effectiveFrom: now,
  effectiveTo: null,
};
const input: governance.DeliveryObservationInput = {
  ...evidence,
  intentId: D,
  issueId: I,
  recipientGuardianId: G,
  channel: 'email',
  state: 'FAILED',
  failureCode: 'PROVIDER_UNAVAILABLE',
  supersedesId: null,
};
const policy: governance.DeliveryPolicyRow = {
  id: I,
  tenant_id: T,
  organization_id: O,
  version_no: 1,
  intent_id: I,
  intent_digest: 'd',
  channels: ['email'],
  recipient_relationships: ['guardian'],
  effective_from: now,
  effective_to: null,
  prepared_by: S,
  published_by: A,
  reason: evidence.reason,
  evidence: evidence.evidence,
  provenance: evidence.provenance,
  published_at: now,
};
const issue = {
  id: I,
  tenant_id: T,
  organization_id: O,
  student_id: S,
  term_id: I,
  class_section_id: I,
  intent_id: I,
  intent_digest: 'd',
  content_digest: 'c',
  source_digests: [],
  policy_digest: 'p',
  template_id: 't',
  template_hash: 'h',
  locale: 'en',
  fields: [],
  document: {},
  publication_state: 'PUBLISHED',
  supersedes_id: null,
  reason: null,
  issued_by: S,
  issued_at: now,
};
const delivery = {
  id: D,
  tenant_id: T,
  organization_id: O,
  issue_id: I,
  channel: 'email',
  state: 'FAILED',
  failure_code: 'PROVIDER_UNAVAILABLE',
  recorded_at: now,
};

function audit(changes: Prisma.JsonValue, userId = A) {
  return {
    id: D,
    tenant_id: T,
    school_id: O,
    user_id: userId,
    action: 'REPORT_CARD_DELIVERY_OBSERVATION',
    resource_type: 'ReportCardDelivery',
    resource_id: D,
    changes,
    ip_address: null,
    user_agent: null,
    status: 'success',
    error_message: null,
    created_at: now,
    updated_at: now,
    chain_scope: null,
    sequence: null,
    prev_hash: null,
    event_hash: null,
    chain_origin: null,
    sealed_at: null,
    fact_class: 'AUTHORITATIVE',
    catalogue_operation_id: null,
    intent_id: null,
    outcome_version: null,
    correction_of: null,
    ip_pseudonym: null,
    ua_class: null,
  };
}

const guardianLink = {
  id: G,
  tenant_id: T,
  student_id: S,
  guardian_id: G,
  relationship: 'guardian',
  is_primary_contact: true,
  is_emergency_contact: false,
  can_pickup: false,
  custody_rights: null,
  notes: null,
  created_at: now,
  updated_at: now,
  guardians: { user_id: G },
};

function store() {
  const db = new DeliveryTestPrisma();
  const issues = jest
    .spyOn(db.report_card_issues, 'findFirst')
    .mockResolvedValue(issue);
  const links = jest
    .spyOn(db.student_guardians, 'findFirst')
    .mockResolvedValue(guardianLink);
  const find = jest
    .spyOn(db.report_card_issue_deliveries, 'findFirst')
    .mockResolvedValue(null);
  const create = jest
    .spyOn(db.report_card_issue_deliveries, 'create')
    .mockResolvedValue(delivery);
  const auditFind = jest
    .spyOn(db.audit_logs, 'findFirst')
    .mockResolvedValue(null);
  const auditWrite = jest
    .spyOn(db.audit_logs, 'create')
    .mockResolvedValue(audit({}));
  const policies = jest
    .spyOn(db.report_card_delivery_policy_versions, 'findFirst')
    .mockResolvedValue(null);
  const policyWrite = jest
    .spyOn(db.report_card_delivery_policy_versions, 'create')
    .mockResolvedValue(policy);
  const transaction = jest
    .spyOn(db, '$transaction')
    .mockImplementation(async (work) => {
      if (typeof work !== 'function')
        throw new Error('Expected callback transaction');
      return work(db);
    });
  return {
    db,
    issues,
    links,
    find,
    create,
    auditFind,
    auditWrite,
    policies,
    policyWrite,
    transaction,
  };
}

const approvers = { isNamedApprover: jest.fn(async () => true) };
beforeEach(() => {
  jest.restoreAllMocks();
  approvers.isNamedApprover.mockResolvedValue(true);
});

describe('J169 governed report-card delivery', () => {
  it('A6 refuses both uncatalogued operations before any data access', async () => {
    const s = store();
    const svc = new ReportCardDeliveryLifecycleService(s.db, approvers);
    await expect(svc.publish(actor, policyInput, now)).rejects.toMatchObject({
      code: 'RELEASE.OPERATION.DISABLED',
    });
    await expect(
      svc.recordObservation(actor, input, now),
    ).rejects.toMatchObject({ code: 'RELEASE.OPERATION.DISABLED' });
    expect(s.transaction).not.toHaveBeenCalled();
  });

  it('A2 default grant binding refuses; role scope and non-self evidence are independently required', async () => {
    await expect(
      governance.REFUSE_REPORT_CARD_DELIVERY_APPROVERS.isNamedApprover(
        O,
        governance.REPORT_CARD_DELIVERY_FAMILY,
        A,
      ),
    ).resolves.toBe(false);
    await expect(
      governance.authorizeDeliveryDecision(
        actor,
        evidence,
        governance.REFUSE_REPORT_CARD_DELIVERY_APPROVERS,
      ),
    ).rejects.toMatchObject({
      response: { code: 'REPORT_CARD.DELIVERY.APPROVER_REQUIRED' },
    });
    await expect(
      governance.authorizeDeliveryDecision(
        { ...actor, scope: { tenantWide: false, organizationIds: [] } },
        evidence,
        approvers,
      ),
    ).rejects.toThrow('Not found');
    await expect(
      governance.authorizeDeliveryDecision(
        { ...actor, tenantId: '' },
        evidence,
        approvers,
      ),
    ).rejects.toThrow('Not found');
    await expect(
      governance.authorizeDeliveryDecision(
        { ...actor, organizationId: '' },
        evidence,
        approvers,
      ),
    ).rejects.toThrow('Not found');
    await expect(
      governance.authorizeDeliveryDecision(
        { ...actor, personId: '' },
        evidence,
        approvers,
      ),
    ).rejects.toThrow('Not found');
    for (const field of ['reason', 'evidence', 'provenance']) {
      await expect(
        governance.authorizeDeliveryDecision(
          actor,
          { ...evidence, [field]: ' ' },
          approvers,
        ),
      ).rejects.toMatchObject({
        response: { code: 'REPORT_CARD.DELIVERY.EVIDENCE_REQUIRED' },
      });
    }
    for (const subjectId of [A, ''])
      await expect(
        governance.authorizeDeliveryDecision(
          actor,
          { ...evidence, subjectId },
          approvers,
        ),
      ).rejects.toMatchObject({
        response: { code: 'REPORT_CARD.DELIVERY.SELF_APPROVAL' },
      });
    await governance.authorizeDeliveryDecision(actor, evidence, approvers);
    expect(approvers.isNamedApprover).toHaveBeenCalledWith(
      O,
      'report_card_delivery',
      A,
    );
  });

  it('A1 publishes an immutable scoped version and its evidence through the transactional audit writer', async () => {
    const s = store();
    const result = await publishDeliveryPolicy(s.db, actor, policyInput, now);
    expect(result).toEqual(policy);
    expect(s.policyWrite).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: T,
        organization_id: O,
        version_no: 1,
        channels: ['email'],
        prepared_by: S,
        published_by: A,
        provenance: evidence.provenance,
      }),
    });
    expect(s.auditWrite).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: T,
        school_id: O,
        user_id: A,
        action: 'REPORT_CARD_DELIVERY_POLICY_PUBLISH',
      }),
    });
  });

  it('A4 replays the exact policy intent after its start; rejects changed intent, other actor, stale base and backwards window', async () => {
    const s = store();
    const digest = recordDigest({
      ...policyInput,
      effectiveFrom: now.toISOString(),
      effectiveTo: null,
    });
    s.policies.mockResolvedValue({ ...policy, intent_digest: digest });
    await expect(
      publishDeliveryPolicy(
        s.db,
        actor,
        policyInput,
        new Date(now.getTime() + 1000),
      ),
    ).resolves.toEqual(expect.objectContaining({ id: I }));
    await expect(
      publishDeliveryPolicy(
        s.db,
        actor,
        { ...policyInput, channels: ['sms'] },
        now,
      ),
    ).rejects.toThrow('different request');
    s.policies.mockResolvedValue({
      ...policy,
      intent_digest: digest,
      published_by: S,
    });
    await expect(
      publishDeliveryPolicy(s.db, actor, policyInput, now),
    ).rejects.toMatchObject({
      response: { code: 'REPORT_CARD.DELIVERY.INTENT_CONFLICT' },
    });
    s.policies.mockResolvedValueOnce(null).mockResolvedValueOnce(policy);
    await expect(
      publishDeliveryPolicy(s.db, actor, policyInput, now),
    ).rejects.toMatchObject({
      response: { code: 'REPORT_CARD.DELIVERY.POLICY_CHANGED' },
    });
    s.policies.mockResolvedValueOnce(null).mockResolvedValueOnce(policy);
    await expect(
      publishDeliveryPolicy(
        s.db,
        actor,
        { ...policyInput, baseVersion: 1 },
        now,
      ),
    ).rejects.toThrow('Reload');
    expect(s.policyWrite).not.toHaveBeenCalled();
  });

  it('A1 rejects missing channels, duplicates, invalid vocabulary and invalid or backwards windows without inventing defaults', () => {
    const invalid = [
      { baseVersion: -1 },
      { baseVersion: 0.1 },
      { channels: [] },
      { channels: ['email', 'email'] },
      { channels: ['INVALID'] },
      { recipientRelationships: [] },
      { recipientRelationships: ['guardian', 'guardian'] },
      { recipientRelationships: [' '] },
      { recipientRelationships: ['a'.repeat(51)] },
      { effectiveFrom: new Date(NaN) },
      { effectiveFrom: new Date(0) },
      { effectiveTo: new Date(NaN) },
      { effectiveTo: now },
    ];
    for (const change of invalid)
      expect(() =>
        governance.validateDeliveryPolicy({ ...policyInput, ...change }, now),
      ).toThrow('Supply channels');
    expect(() =>
      governance.validateDeliveryPolicy(
        { ...policyInput, effectiveTo: new Date(now.getTime() + 1000) },
        now,
      ),
    ).not.toThrow();
  });

  it('A1 has no implicit policy and never revives an older expired version', async () => {
    const s = store();
    await expect(effectiveDeliveryPolicy(s.db, actor, now)).rejects.toThrow(
      'Not available',
    );
    s.policies.mockResolvedValue({ ...policy, effective_to: now });
    await expect(effectiveDeliveryPolicy(s.db, actor, now)).rejects.toThrow(
      'Not available',
    );
    s.policies.mockResolvedValue({
      ...policy,
      effective_to: new Date(now.getTime() + 1000),
    });
    await expect(
      effectiveDeliveryPolicy(s.db, actor, now),
    ).resolves.toMatchObject({ id: I });
    expect(s.policies).toHaveBeenLastCalledWith({
      where: { tenant_id: T, organization_id: O, effective_from: { lte: now } },
      orderBy: { effective_from: 'desc' },
    });
  });

  it('FR-031 persists failure separately from publication with policy pin and attributable evidence', async () => {
    const s = store();
    s.issues.mockResolvedValueOnce(issue).mockResolvedValueOnce(null);
    s.policies.mockResolvedValue(policy);
    await expect(
      writeDeliveryObservation(s.db, actor, input, now),
    ).resolves.toEqual(delivery);
    expect(s.create).toHaveBeenCalledWith({
      data: {
        tenant_id: T,
        organization_id: O,
        id: D,
        issue_id: I,
        channel: 'email',
        state: 'FAILED',
        failure_code: 'PROVIDER_UNAVAILABLE',
        recorded_at: now,
      },
    });
    expect(s.auditWrite).toHaveBeenCalledWith({
      data: expect.objectContaining({
        changes: expect.objectContaining({
          policy_version_id: I,
          observation: 'RECORDED_FAILURE',
          reason: evidence.reason,
          provenance: evidence.provenance,
          effective_from: now.toISOString(),
        }),
      }),
    });
    expect(issue.publication_state).toBe('PUBLISHED');
    expect(s.issues).toHaveBeenNthCalledWith(1, {
      where: { tenant_id: T, organization_id: O, id: I },
      select: {
        id: true,
        student_id: true,
        issued_by: true,
        publication_state: true,
      },
    });
    expect(s.links).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: T,
          student_id: S,
          guardian_id: G,
          guardians: { is: { tenant_id: T, user_id: { not: null } } },
        }),
      }),
    );
  });

  it('unknown/pending is not sent or clear; no manual observation can claim provider delivery', async () => {
    const s = store();
    s.issues.mockResolvedValueOnce(issue).mockResolvedValueOnce(null);
    s.policies.mockResolvedValue(policy);
    await writeDeliveryObservation(
      s.db,
      actor,
      { ...input, state: 'PENDING', failureCode: null },
      now,
    );
    expect(s.auditWrite).toHaveBeenCalledWith({
      data: expect.objectContaining({
        changes: expect.objectContaining({ observation: 'UNKNOWN' }),
      }),
    });
    for (const change of [
      { channel: 'INVALID' },
      { failureCode: null },
      { failureCode: 'bad-code' },
      { state: 'PENDING', failureCode: 'FAIL' },
    ]) {
      expect(() =>
        governance.validateDeliveryObservation(
          Object.assign({}, input, change),
        ),
      ).toThrow();
    }
    const sent = JSON.parse('{"state":"SENT"}');
    expect(() =>
      governance.validateDeliveryObservation({ ...input, ...sent }),
    ).toThrow('Provider-confirmed');
    expect(() => governance.validateDeliveryObservation(input)).not.toThrow();
    expect(() =>
      governance.validateDeliveryObservation({
        ...input,
        state: 'PENDING',
        failureCode: null,
      }),
    ).not.toThrow();
  });

  it('denies missing/foreign issue, revoked relationship, issuer or recipient self-approval and stale issue', async () => {
    const s = store();
    s.issues.mockResolvedValueOnce(null);
    await expect(
      writeDeliveryObservation(s.db, actor, input, now),
    ).rejects.toThrow('Not found');
    s.links.mockResolvedValueOnce(null);
    await expect(
      writeDeliveryObservation(s.db, actor, input, now),
    ).rejects.toThrow('Not found');
    for (const id of [S, G])
      await expect(
        writeDeliveryObservation(s.db, { ...actor, personId: id }, input, now),
      ).rejects.toThrow('cannot approve');
    await expect(
      writeDeliveryObservation(s.db, actor, input, now),
    ).rejects.toThrow('current published');
    s.issues.mockResolvedValueOnce({
      ...issue,
      publication_state: 'WITHDRAWN',
    });
    await expect(
      writeDeliveryObservation(s.db, actor, input, now),
    ).rejects.toThrow('current published');
    expect(s.create).not.toHaveBeenCalled();
  });

  it('A4 replays pinned observation without consulting a newer policy; mismatched or missing audit fails closed', async () => {
    const s = store();
    s.find.mockResolvedValue(delivery);
    s.auditFind.mockResolvedValue(
      audit({
        request_digest: recordDigest(input),
        recipient_relationship: 'guardian',
      }),
    );
    await expect(
      writeDeliveryObservation(s.db, actor, input, now),
    ).resolves.toEqual(delivery);
    expect(s.policies).not.toHaveBeenCalled();
    expect(s.create).not.toHaveBeenCalled();
    s.links.mockResolvedValueOnce({
      ...guardianLink,
      relationship: 'former_guardian',
    });
    await expect(
      writeDeliveryObservation(s.db, actor, input, now),
    ).rejects.toThrow('Not found');
    s.auditFind.mockResolvedValue(
      audit({ request_digest: recordDigest(input) }, S),
    );
    await expect(
      writeDeliveryObservation(s.db, actor, input, now),
    ).rejects.toThrow('another decision');
    for (const changes of [
      null,
      [],
      'invalid',
      { request_digest: 1 },
      { request_digest: 'changed' },
    ]) {
      s.auditFind.mockResolvedValue(audit(changes));
      await expect(
        writeDeliveryObservation(s.db, actor, input, now),
      ).rejects.toThrow('different request');
    }
    s.auditFind.mockResolvedValue(null);
    await expect(
      writeDeliveryObservation(s.db, actor, input, now),
    ).rejects.toThrow('different request');
  });

  it('unapproved channel and absent policy refuse before a write', async () => {
    const s = store();
    s.issues.mockResolvedValueOnce(issue).mockResolvedValueOnce(null);
    await expect(
      writeDeliveryObservation(s.db, actor, input, now),
    ).rejects.toThrow('Not available');
    s.issues.mockResolvedValueOnce(issue).mockResolvedValueOnce(null);
    s.policies.mockResolvedValue({ ...policy, channels: ['in_app'] });
    await expect(
      writeDeliveryObservation(s.db, actor, input, now),
    ).rejects.toThrow('not in the institution policy');
    expect(s.create).not.toHaveBeenCalled();
  });

  it('A1 recipient authority is the institution-published vocabulary, never any linked guardian by default', async () => {
    const s = store();
    s.issues.mockResolvedValueOnce(issue).mockResolvedValueOnce(null);
    s.policies.mockResolvedValue({
      ...policy,
      recipient_relationships: ['parent'],
    });
    await expect(
      writeDeliveryObservation(s.db, actor, input, now),
    ).rejects.toThrow('Not found');
    expect(s.create).not.toHaveBeenCalled();
  });

  it('A3 corrects by appending a linked event, refuses absent, other-recipient or already superseded evidence', async () => {
    const s = store();
    s.policies.mockResolvedValue(policy);
    const correction = { ...input, supersedesId: I };
    const prepare = () => {
      s.issues.mockResolvedValueOnce(issue).mockResolvedValueOnce(null);
      s.find.mockResolvedValueOnce(null).mockResolvedValueOnce(delivery);
    };
    prepare();
    s.auditFind
      .mockResolvedValueOnce(audit({ recipient_guardian_id: G }))
      .mockResolvedValueOnce(null);
    await expect(
      writeDeliveryObservation(s.db, actor, correction, now),
    ).resolves.toEqual(delivery);
    expect(s.auditWrite).toHaveBeenCalledWith({
      data: expect.objectContaining({
        changes: expect.objectContaining({ supersedes_id: I }),
      }),
    });
    prepare();
    s.auditFind
      .mockResolvedValueOnce(audit({ recipient_guardian_id: G }))
      .mockResolvedValueOnce(audit({}));
    await expect(
      writeDeliveryObservation(s.db, actor, correction, now),
    ).rejects.toThrow('latest observation');
    prepare();
    s.auditFind.mockResolvedValueOnce(audit({ recipient_guardian_id: S }));
    await expect(
      writeDeliveryObservation(s.db, actor, correction, now),
    ).rejects.toThrow('Not found');
    s.issues.mockResolvedValueOnce(issue).mockResolvedValueOnce(null);
    s.find.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    await expect(
      writeDeliveryObservation(s.db, actor, correction, now),
    ).rejects.toThrow('Not found');
  });

  it('runs admitted internal work in one serializable transaction; audit failure and concurrent writes never report success', async () => {
    jest
      .spyOn(governance, 'isReportCardDeliveryLifecycleAdmitted')
      .mockReturnValue(true);
    const s = store();
    const svc = new ReportCardDeliveryLifecycleService(s.db, approvers);
    await expect(svc.publish(actor, policyInput, now)).resolves.toEqual(policy);
    expect(s.transaction).toHaveBeenLastCalledWith(expect.any(Function), {
      isolationLevel: 'Serializable',
    });
    s.issues.mockResolvedValueOnce(issue).mockResolvedValueOnce(null);
    s.policies.mockResolvedValue(policy);
    await expect(svc.recordObservation(actor, input, now)).resolves.toEqual(
      delivery,
    );
    await expect(
      svc.recordObservation(actor, input, new Date(NaN)),
    ).rejects.toThrow('server observation time');
    for (const error of [
      new Prisma.PrismaClientKnownRequestError('race', {
        code: 'P2002',
        clientVersion: 'test',
      }),
      Object.assign(new Error('race'), { code: 'P2034' }),
    ]) {
      s.transaction.mockRejectedValueOnce(error);
      await expect(svc.recordObservation(actor, input, now)).rejects.toThrow(
        'Retry the same intent',
      );
    }
    s.transaction.mockRejectedValueOnce(new Error('audit unavailable'));
    await expect(svc.publish(actor, policyInput, now)).rejects.toThrow(
      'audit unavailable',
    );
  });
});
