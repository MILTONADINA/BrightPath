import { PendingMigrationException } from '../../common/pending-schema.helper';
import * as governance from './report-card-delivery-governance.helper';
import { ReportCardDeliveryLifecycleService } from './report-card-delivery-lifecycle.service';
import { publishDeliveryPolicy } from './report-card-delivery-policy.helper';
import { writeDeliveryObservation } from './report-card-delivery-write.helper';
import {
  D,
  NOW,
  PREV,
  T,
  actor,
  auditRow,
  deliveryStore,
  issueRow,
  linkRow,
  observation,
  policyInput,
  previousRow,
} from './report-card-delivery-store.spec-helper';

const named = { isNamedApprover: () => Promise.resolve(true) };

beforeEach(() => jest.restoreAllMocks());

function admitted() {
  jest
    .spyOn(governance, 'isReportCardDeliveryLifecycleAdmitted')
    .mockReturnValue(true);
}

describe('FR-040 the service refuses without a named approver', () => {
  it('policy publication refuses before any transaction', async () => {
    admitted();
    const s = deliveryStore({ policies: [] });
    const service = new ReportCardDeliveryLifecycleService(
      s.db,
      governance.REFUSE_REPORT_CARD_DELIVERY_APPROVERS,
    );
    await expect(
      service.publish(actor, policyInput, NOW),
    ).rejects.toMatchObject({
      response: { code: 'REPORT_CARD.DELIVERY.APPROVER_REQUIRED' },
    });
    expect(s.transaction).not.toHaveBeenCalled();
  });

  it('delivery observation refuses before any transaction', async () => {
    admitted();
    const s = deliveryStore();
    const service = new ReportCardDeliveryLifecycleService(
      s.db,
      governance.REFUSE_REPORT_CARD_DELIVERY_APPROVERS,
    );
    await expect(
      service.recordObservation(actor, observation, NOW),
    ).rejects.toMatchObject({
      response: { code: 'REPORT_CARD.DELIVERY.APPROVER_REQUIRED' },
    });
    expect(s.transaction).not.toHaveBeenCalled();
  });
});

describe('FR-041 and FR-042 invalid input is refused before a write', () => {
  it('the service refuses a provider-confirmed state from a manual observation', async () => {
    admitted();
    const s = deliveryStore();
    const service = new ReportCardDeliveryLifecycleService(s.db, named);
    const sent: typeof observation = {
      ...observation,
      ...JSON.parse('{"state":"SENT","failureCode":null}'),
    };
    await expect(
      service.recordObservation(actor, sent, NOW),
    ).rejects.toMatchObject({
      response: { code: 'REPORT_CARD.DELIVERY.CONFIRMATION_NOT_AVAILABLE' },
    });
    expect(s.transaction).not.toHaveBeenCalled();
  });

  it('publication without a channel writes no version', async () => {
    const s = deliveryStore({ policies: [] });
    await expect(
      publishDeliveryPolicy(s.db, actor, { ...policyInput, channels: [] }, NOW),
    ).rejects.toMatchObject({
      response: { code: 'REPORT_CARD.DELIVERY.POLICY_INVALID' },
    });
    expect(s.policies).toHaveLength(0);
  });

  it.each([
    ['another issue', { issue_id: 'another-issue' }],
    ['another channel', { channel: 'sms' }],
  ])(
    'a correction cannot supersede an observation of %s',
    async (_label, change) => {
      const s = deliveryStore({
        deliveries: [{ ...previousRow, ...change }],
        audits: [auditRow],
      });
      await expect(
        writeDeliveryObservation(
          s.db,
          actor,
          { ...observation, supersedesId: PREV },
          NOW,
        ),
      ).rejects.toThrow('Not found');
      expect(s.deliveries).toHaveLength(1);
    },
  );

  it.each([
    ['of another learner', { student_id: 'another-learner' }],
    ['other than the one named', { guardian_id: 'another-guardian' }],
    ['with no user account', { guardians: { tenant_id: T, user_id: null } }],
  ])('a guardian %s is not a recipient', async (_label, change) => {
    const s = deliveryStore({ links: [{ ...linkRow, ...change }] });
    await expect(
      writeDeliveryObservation(s.db, actor, observation, NOW),
    ).rejects.toThrow('Not found');
    expect(s.deliveries).toHaveLength(0);
  });
});

describe('FR-042 only the current published issue takes an observation', () => {
  it.each([
    ['a withdrawn issue', [{ ...issueRow, publication_state: 'WITHDRAWN' }]],
    [
      'an issue replaced by a newer one',
      [issueRow, { ...issueRow, id: 'newer', supersedes_id: issueRow.id }],
    ],
  ])('%s is refused and nothing is written', async (_label, issues) => {
    const s = deliveryStore({ issues });
    await expect(
      writeDeliveryObservation(s.db, actor, observation, NOW),
    ).rejects.toMatchObject({
      response: { code: 'REPORT_CARD.DELIVERY.ISSUE_NOT_CURRENT' },
    });
    expect(s.deliveries).toHaveLength(0);
    expect(s.audits).toHaveLength(0);
  });
});

describe('FR-043 a delivery decision is applied once', () => {
  it('an exact repeat of an observation stores one record and one audit fact', async () => {
    const s = deliveryStore();
    const first = await writeDeliveryObservation(s.db, actor, observation, NOW);
    await expect(
      writeDeliveryObservation(s.db, actor, observation, NOW),
    ).resolves.toEqual(first);
    expect(s.deliveries).toHaveLength(1);
    expect(s.audits).toHaveLength(1);
  });

  it('a different request under the same intent writes nothing more', async () => {
    const s = deliveryStore();
    await writeDeliveryObservation(s.db, actor, observation, NOW);
    await expect(
      writeDeliveryObservation(
        s.db,
        actor,
        { ...observation, failureCode: 'ANOTHER_FAILURE' },
        NOW,
      ),
    ).rejects.toThrow('different request');
    expect(s.deliveries).toEqual([
      expect.objectContaining({
        id: D,
        failure_code: 'PROVIDER_UNAVAILABLE',
      }),
    ]);
    expect(s.audits).toHaveLength(1);
  });

  it('an exact repeat of a publication stores one version', async () => {
    const s = deliveryStore({ policies: [] });
    const first = await publishDeliveryPolicy(s.db, actor, policyInput, NOW);
    await expect(
      publishDeliveryPolicy(s.db, actor, policyInput, NOW),
    ).resolves.toEqual(first);
    expect(s.policies).toHaveLength(1);
    expect(s.audits).toHaveLength(1);
  });

  it('a replay after the guardian link is removed is not found', async () => {
    const s = deliveryStore();
    await writeDeliveryObservation(s.db, actor, observation, NOW);
    s.links.length = 0;
    await expect(
      writeDeliveryObservation(s.db, actor, observation, NOW),
    ).rejects.toThrow('Not found');
  });

  it.each(['publish', 'recordObservation'])(
    'an unapplied schema answers pending migration on %s, never success',
    async (operation) => {
      admitted();
      const s = deliveryStore();
      const service = new ReportCardDeliveryLifecycleService(s.db, named);
      s.transaction.mockRejectedValueOnce(
        Object.assign(new Error('column is missing'), { code: 'P2022' }),
      );
      await expect(
        operation === 'publish'
          ? service.publish(actor, policyInput, NOW)
          : service.recordObservation(actor, observation, NOW),
      ).rejects.toBeInstanceOf(PendingMigrationException);
    },
  );
});
