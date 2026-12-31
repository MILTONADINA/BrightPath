import {
  effectiveDeliveryPolicy,
  publishDeliveryPolicy,
} from './report-card-delivery-policy.helper';
import { writeDeliveryObservation } from './report-card-delivery-write.helper';
import {
  A,
  D,
  I,
  NOW,
  O,
  O2,
  PREV,
  T,
  T2,
  actor,
  auditRow,
  deliveryStore,
  issueRow,
  linkRow,
  observation,
  policyInput,
  policyRow,
  previousRow,
} from './report-card-delivery-store.spec-helper';

const correction = { ...observation, supersedesId: PREV };

describe.each([
  ['another tenant', { tenant_id: T2 }, { tenant_id: T2 }],
  ['a sibling school', { organization_id: O2 }, { school_id: O2 }],
])('FR-044 delivery isolation from %s', (_label, foreign, foreignAudit) => {
  it('issue lookup: a foreign issue is not found and nothing is written', async () => {
    const s = deliveryStore({ issues: [{ ...issueRow, ...foreign }] });
    await expect(
      writeDeliveryObservation(s.db, actor, observation, NOW),
    ).rejects.toThrow('Not found');
    expect(s.deliveries).toHaveLength(0);
    expect(s.audits).toHaveLength(0);
  });

  it('delivery replay lookup: a foreign record under the same intent is never replayed', async () => {
    const theirs = { ...foreign, id: D };
    const s = deliveryStore({
      deliveries: [{ ...previousRow, ...theirs }],
    });
    await expect(
      writeDeliveryObservation(s.db, actor, observation, NOW),
    ).resolves.toMatchObject({ tenant_id: T, organization_id: O });
    expect(s.deliveries).toHaveLength(2);
  });

  it('newer-issue lookup: a foreign successor does not supersede this issue', async () => {
    const s = deliveryStore({
      issues: [
        issueRow,
        { ...issueRow, ...foreign, id: 'theirs', supersedes_id: I },
      ],
    });
    await expect(
      writeDeliveryObservation(s.db, actor, observation, NOW),
    ).resolves.toMatchObject({ id: D });
  });

  it('previous delivery lookup: a foreign observation cannot be superseded', async () => {
    const s = deliveryStore({
      deliveries: [{ ...previousRow, ...foreign }],
      audits: [auditRow],
    });
    await expect(
      writeDeliveryObservation(s.db, actor, correction, NOW),
    ).rejects.toThrow('Not found');
    expect(s.deliveries).toHaveLength(1);
    expect(s.audits).toHaveLength(1);
  });

  it('evidence lookup: a foreign audit fact is never read as evidence', async () => {
    const s = deliveryStore({
      deliveries: [previousRow],
      audits: [{ ...auditRow, ...foreignAudit }],
    });
    await expect(
      writeDeliveryObservation(s.db, actor, correction, NOW),
    ).rejects.toThrow('Not found');
    expect(s.deliveries).toHaveLength(1);
  });

  it('successor lookup: a foreign correction does not block this one', async () => {
    const s = deliveryStore({
      deliveries: [previousRow],
      audits: [
        auditRow,
        {
          ...auditRow,
          ...foreignAudit,
          resource_id: 'theirs',
          changes: { supersedes_id: PREV },
        },
      ],
    });
    await expect(
      writeDeliveryObservation(s.db, actor, correction, NOW),
    ).resolves.toMatchObject({ id: D });
  });

  it('policy replay lookup: a foreign version under the same intent is never replayed', async () => {
    const s = deliveryStore({
      policies: [{ ...policyRow, ...foreign, intent_id: I }],
    });
    await expect(
      publishDeliveryPolicy(s.db, actor, policyInput, NOW),
    ).resolves.toMatchObject({ tenant_id: T, organization_id: O });
    expect(s.policies).toHaveLength(2);
    expect(s.audits).toEqual([
      expect.objectContaining({ tenant_id: T, school_id: O, user_id: A }),
    ]);
  });

  it('latest version lookup: a foreign version does not move this base version', async () => {
    const s = deliveryStore({
      policies: [{ ...policyRow, ...foreign, version_no: 5 }],
    });
    await expect(
      publishDeliveryPolicy(s.db, actor, policyInput, NOW),
    ).resolves.toMatchObject({ version_no: 1 });
  });

  it('effective policy lookup: a foreign policy never applies', async () => {
    const s = deliveryStore({ policies: [{ ...policyRow, ...foreign }] });
    await expect(effectiveDeliveryPolicy(s.db, actor, NOW)).rejects.toThrow(
      'Not available',
    );
  });
});

describe('FR-044 guardian link and request scope', () => {
  it.each([
    ['link of another tenant', { tenant_id: T2 }],
    [
      'guardian record of another tenant',
      { guardians: { tenant_id: T2, user_id: 'them' } },
    ],
  ])('a %s is not a recipient', async (_label, change) => {
    const s = deliveryStore({ links: [{ ...linkRow, ...change }] });
    await expect(
      writeDeliveryObservation(s.db, actor, observation, NOW),
    ).rejects.toThrow('Not found');
    expect(s.deliveries).toHaveLength(0);
  });

  it.each([
    ['tenant', { tenantId: T2 }],
    [
      'school',
      {
        organizationId: O2,
        scope: { tenantWide: false, organizationIds: [O2] },
      },
    ],
  ])(
    'a request scoped to another %s reads no issue and writes nothing',
    async (_label, change) => {
      const s = deliveryStore();
      await expect(
        writeDeliveryObservation(
          s.db,
          { ...actor, ...change },
          observation,
          NOW,
        ),
      ).rejects.toThrow('Not found');
      expect(s.deliveries).toHaveLength(0);
      expect(s.audits).toHaveLength(0);
    },
  );
});
