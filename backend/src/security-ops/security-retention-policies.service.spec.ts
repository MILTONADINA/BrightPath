import {
  GovernedFakeDb,
  refusalOf,
} from '../common/security-content/governed-fake-db.spec-helper';
import { REFUSING_SCHOOL_APPROVERS } from '../common/security-content/governed-record.helper';
import type { SchoolApproverPort } from '../common/security-content/governed-record.helper';
import type { SecurityOperationsCapability } from '../common/capabilities/security-operations.capabilities';
import { SecurityGovernanceAccess } from './security-governance-access.service';
import { latestRetentionPolicy } from './security-incident-evidence.helper';
import type { SecurityCapabilityGrantSource } from './security-operations-capability.guard';
import {
  OTHER_TENANT,
  SCHOOL_A,
  SCHOOL_B,
  TENANT,
  actorOf,
} from './security-ops-fake-db.spec-helper';
import { SecurityRetentionPoliciesService } from './security-retention-policies.service';

const DRAFTER = actorOf('drafter');
const APPROVER = actorOf('approver');
const intent = (n: number) =>
  `20000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const content = (n: number, overrides: object = {}) => ({
  intent_id: intent(n),
  reason: 'counsel advice',
  record_kind: 'incident_evidence' as const,
  retention_class: 'class-a',
  period_days: 11,
  ...overrides,
});

const named: SchoolApproverPort = {
  isNamedApprover: (_school, family, person) =>
    Promise.resolve(
      family === 'security.retention_policy' &&
        ['approver', 'drafter'].includes(person),
    ),
};

function build(
  approvers: SchoolApproverPort = named,
  held: SecurityOperationsCapability[] = [
    'security.incident.review',
    'security.visitor.record',
    'security.round.record',
  ],
) {
  const db = new GovernedFakeDb();
  const grants: SecurityCapabilityGrantSource = {
    grantedCapabilities: (_tenant, user) =>
      Promise.resolve(user === 'drafter' ? held : []),
  };
  const service = new SecurityRetentionPoliciesService(
    db.client,
    new SecurityGovernanceAccess(approvers, grants),
  );
  const publish = async (n: number, overrides: object = {}) => {
    const draft = await service.draft(DRAFTER, content(n, overrides));
    return service.publish(APPROVER, draft.id, {
      intent_id: intent(n + 500),
      reason: 'approved',
    });
  };
  return { db, service, publish };
}

const inForce = (db: GovernedFakeDb, retentionClass?: string) =>
  latestRetentionPolicy(
    db.client,
    DRAFTER,
    'incident_evidence',
    retentionClass,
  );

describe('feature 33 FR-016/FR-018 retention policy lifecycle', () => {
  it('AC2 publishes and supersedes; the newest publication is in force', async () => {
    const { db, publish } = build();
    expect((await publish(1)).version).toBe(1);
    expect((await publish(2, { period_days: 22 })).version).toBe(2);
    expect(await inForce(db, 'class-a')).toMatchObject({ period_days: 22 });
    // Another class of the same kind: numbered after, so it is the newest.
    expect((await publish(3, { retention_class: 'class-b' })).version).toBe(3);
    expect(await inForce(db)).toMatchObject({ retention_class: 'class-b' });
    expect(await inForce(db, 'class-a')).toMatchObject({ version: 2 });
    expect(db.rows('audit_logs')).toHaveLength(6);
  });

  it('AC3 seeds nothing and never puts a draft in force', async () => {
    const { service, publish } = build();
    expect(await service.inForce(DRAFTER, 'incident_evidence')).toEqual({
      available: false,
      policy: null,
    });
    await publish(1);
    await service.draft(DRAFTER, content(2, { period_days: 99 }));
    expect(
      await service.inForce(DRAFTER, 'incident_evidence', 'class-a'),
    ).toMatchObject({ available: true, policy: { period_days: 11 } });
    expect((await service.inForce(DRAFTER, 'visitor_entry')).available).toBe(
      false,
    );
  });

  it('AC2 refuses the drafter and an unnamed person (default port)', async () => {
    const { db, service } = build();
    const draft = await service.draft(DRAFTER, content(1));
    const body = { intent_id: intent(2), reason: 'approved' };
    expect(
      await refusalOf(service.publish(DRAFTER, draft.id, body)),
    ).toMatchObject({ code: 'SECURITY.VERSION.SELF_APPROVAL' });
    const closed = build(REFUSING_SCHOOL_APPROVERS);
    const theirs = await closed.service.draft(DRAFTER, content(1));
    expect(
      await refusalOf(closed.service.publish(APPROVER, theirs.id, body)),
    ).toMatchObject({ code: 'SECURITY.VERSION.APPROVER_REQUIRED' });
    expect(db.rows('security_retention_policies')).toHaveLength(0);
    expect(closed.db.rows('security_retention_policies')).toHaveLength(0);
  });

  it.each<[string, SecurityOperationsCapability]>([
    ['incident_evidence', 'security.incident.review'],
    ['visitor_entry', 'security.visitor.record'],
    ['round_observation', 'security.round.record'],
  ])('requires the capability of %s to draft it', async (kind, capability) => {
    const all: SecurityOperationsCapability[] = [
      'security.incident.review',
      'security.visitor.record',
      'security.round.record',
    ];
    const without = all.filter((c) => c !== capability);
    expect(
      await refusalOf(
        build(named, without).service.draft(
          DRAFTER,
          content(1, { record_kind: kind }),
        ),
      ),
    ).toMatchObject({ code: 'SECURITY.CAPABILITY.REQUIRED' });
    await expect(
      build(named, [capability]).service.draft(
        DRAFTER,
        content(1, { record_kind: kind }),
      ),
    ).resolves.toMatchObject({ record_kind: kind });
  });

  it('refuses a stale draft of one class only, and a second publication', async () => {
    const { service, publish } = build();
    const older = await service.draft(DRAFTER, content(1));
    const otherClass = await service.draft(
      DRAFTER,
      content(2, { retention_class: 'class-b' }),
    );
    await publish(3);
    const attempt = (n: number, id: string) =>
      service.publish(APPROVER, id, {
        intent_id: intent(n),
        reason: 'approved',
      });
    expect(await refusalOf(attempt(4, older.id))).toMatchObject({
      code: 'SECURITY.VERSION.STALE',
    });
    await expect(attempt(5, otherClass.id)).resolves.toMatchObject({
      version: 2,
    });
    expect(await refusalOf(attempt(6, otherClass.id))).toMatchObject({
      code: 'SECURITY.VERSION.ALREADY_PUBLISHED',
    });
    expect(await refusalOf(attempt(7, intent(999)))).toMatchObject({
      code: 'SECURITY.RECORD.NOT_FOUND',
    });
  });

  it('AC5 applies a replay once', async () => {
    const { db, service } = build();
    const draft = await service.draft(DRAFTER, content(1));
    expect((await service.draft(DRAFTER, content(1))).id).toBe(draft.id);
    const body = { intent_id: intent(2), reason: 'approved' };
    const first = await service.publish(APPROVER, draft.id, body);
    expect(await service.publish(APPROVER, draft.id, body)).toEqual(first);
    expect(db.rows('security_retention_policies')).toHaveLength(1);
    expect(
      await refusalOf(service.draft(DRAFTER, content(1, { period_days: 12 }))),
    ).toMatchObject({ code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' });
  });

  it.each([
    [
      'listDrafts',
      (service: SecurityRetentionPoliciesService) =>
        service.listDrafts(actorOf('stranger'), {}),
    ],
    [
      'listVersions',
      (service: SecurityRetentionPoliciesService) =>
        service.listVersions(actorOf('stranger'), 'incident_evidence', {}),
    ],
    [
      'inForce',
      (service: SecurityRetentionPoliciesService) =>
        service.inForce(actorOf('stranger'), 'incident_evidence'),
    ],
  ])(
    'AC2 refuses %s to a stranger with no capability and no approver naming',
    async (_name, read) => {
      const { service, publish } = build();
      await publish(1);
      expect(await refusalOf(read(service))).toMatchObject({
        code: 'SECURITY.CAPABILITY.REQUIRED',
      });
    },
  );

  it('AC2 refuses a read when the approver port answers a string (F7)', async () => {
    const { service } = build({
      isNamedApprover: () => Promise.resolve(JSON.parse('"no"')),
    });
    expect(
      await refusalOf(service.listDrafts(actorOf('stranger'), {})),
    ).toMatchObject({ code: 'SECURITY.CAPABILITY.REQUIRED' });
  });

  it('AC4 another school or tenant reads nothing and publishes nothing', async () => {
    const { db, service, publish } = build();
    await publish(1);
    const pending = await service.draft(DRAFTER, content(2));
    for (const [school, tenant] of [
      [SCHOOL_B, TENANT],
      [SCHOOL_A, OTHER_TENANT],
    ]) {
      const other = actorOf('approver', school, tenant);
      expect((await service.listDrafts(other, {})).data).toEqual([]);
      expect(
        (await service.listVersions(other, 'incident_evidence', {})).data,
      ).toEqual([]);
      expect(
        (await service.inForce(other, 'incident_evidence')).available,
      ).toBe(false);
      expect(
        await refusalOf(
          service.publish(other, pending.id, {
            intent_id: intent(3),
            reason: 'approved',
          }),
        ),
      ).toMatchObject({ code: 'SECURITY.RECORD.NOT_FOUND' });
      const theirs = await service.draft(
        actorOf('drafter', school, tenant),
        content(school === SCHOOL_B ? 10 : 11),
      );
      expect(theirs.base_version).toBe(0);
    }
    expect(db.rows('security_retention_policies')).toHaveLength(1);
  });

  it('AC4 a page cursor from another school is unknown (F9)', async () => {
    const { db, service, publish } = build();
    await publish(1);
    const theirs = actorOf('drafter', SCHOOL_B, TENANT);
    const [draft] = db.rows('security_retention_policy_drafts');
    const [version] = db.rows('security_retention_policies');
    for (const work of [
      () => service.listDrafts(theirs, { cursor: draft.id as string }),
      () =>
        service.listVersions(theirs, 'incident_evidence', {
          cursor: version.id as string,
        }),
    ]) {
      expect(await refusalOf(work())).toMatchObject({
        code: 'SECURITY.VERSION.INVALID',
      });
    }
  });

  it('AC4 an intent id used in another tenant refuses nothing here (F9)', async () => {
    const { service, publish } = build();
    await publish(1);
    const drafter = actorOf('drafter', SCHOOL_A, OTHER_TENANT);
    const draft = await service.draft(drafter, content(1, { period_days: 30 }));
    expect(draft).toMatchObject({ tenant_id: OTHER_TENANT, period_days: 30 });
    await expect(
      service.publish(actorOf('approver', SCHOOL_A, OTHER_TENANT), draft.id, {
        intent_id: intent(501),
        reason: 'approved',
      }),
    ).resolves.toMatchObject({ tenant_id: OTHER_TENANT, version: 1 });
  });

  it('AC5 refuses a publication intent another school of the tenant used (F13)', async () => {
    const { db, service, publish } = build();
    await publish(1);
    const theirs = await service.draft(
      actorOf('drafter', SCHOOL_B),
      content(2),
    );
    expect(
      await refusalOf(
        service.publish(actorOf('approver', SCHOOL_B), theirs.id, {
          intent_id: intent(501),
          reason: 'approved',
        }),
      ),
    ).toMatchObject({ code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' });
    expect(db.rows('security_retention_policies')).toHaveLength(1);
  });

  it('paginates drafts and versions', async () => {
    const { service, publish } = build();
    for (const n of [1, 2, 3]) await publish(n);
    const lists = [
      (page: object) => service.listDrafts(DRAFTER, page),
      (page: object) =>
        service.listVersions(DRAFTER, 'incident_evidence', page),
    ];
    for (const list of lists) {
      const head = await list({ limit: 2 });
      expect(head).toMatchObject({ has_more: true });
      const tail = await list({ limit: 2, cursor: head.next_cursor });
      expect(tail.data).toHaveLength(1);
      expect(await refusalOf(list({ cursor: intent(999) }))).toMatchObject({
        code: 'SECURITY.VERSION.INVALID',
      });
    }
  });

  it('answers a publication that loses the version race as stale', async () => {
    const { db, service } = build();
    const draft = await service.draft(DRAFTER, content(1));
    jest.spyOn(db.client, '$transaction').mockImplementationOnce(() => {
      throw Object.assign(new Error('lost'), { code: 'P2002' });
    });
    expect(
      await refusalOf(
        service.publish(APPROVER, draft.id, {
          intent_id: intent(2),
          reason: 'approved',
        }),
      ),
    ).toMatchObject({ code: 'SECURITY.VERSION.STALE' });
  });
});
