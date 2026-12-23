import { asPrisma } from '../../common/testing/prisma-double.spec-helper';
import { actor, command, fixture, intent } from './lms-evidence.spec-helper';
import {
  LmsEvidenceWriter,
  nextEvidenceVersion,
} from './lms-evidence-write.helper';
import { LmsDiscussionPolicyLifecycleService } from './lms-discussion-policy-lifecycle.service';
import { noLmsEvidenceAuthority } from './lms-evidence-contract';

const policy = {
  ...command,
  appealWindowDays: 3,
  quarantineHidesDescendants: false,
};

const proposals = {
  resolve: (_tx: unknown, _tenant: string, _school: string, ref: string) =>
    Promise.resolve({
      preparedBy: 'author',
      appealWindowDays: ref === 'evidence-2' ? 5 : 3,
      quarantineHidesDescendants: false,
    }),
};

describe('J183 signed discussion-policy lifecycle and common evidence boundary', () => {
  it('publishes institution values, retains the predecessor, replays the lost response and audits once', async () => {
    const f = fixture();
    const service = new LmsDiscussionPolicyLifecycleService(
      f.writer,
      proposals,
    );
    expect(await service.publish(actor, policy)).toEqual({
      id: intent(1),
      version: 1,
      supersedesId: null,
    });
    expect(await service.publish(actor, policy)).toEqual({
      id: intent(1),
      version: 1,
      supersedesId: null,
    });
    expect(
      await service.publish(actor, {
        ...policy,
        intentId: intent(2),
        baseVersion: 1,
        appealWindowDays: 5,
        evidenceRef: 'evidence-2',
      }),
    ).toEqual({ id: intent(2), version: 2, supersedesId: intent(1) });
    expect(f.tables.lms_discussion_policy_versions).toMatchObject([
      {
        version: 1,
        appeal_window_days: 3,
        signed_by: 'approver',
        quarantine_hides_descendants: false,
      },
      { version: 2, appeal_window_days: 5 },
    ]);
    expect(f.tables.audit_logs).toHaveLength(2);
    expect(f.tables.audit_facts).toHaveLength(2);
    expect(f.authority.isNamedApprover).toHaveBeenCalledWith(
      's1',
      'lms.discussion_policy',
      'approver',
      't1',
      expect.anything(),
    );
    await expect(
      service.publish(actor, { ...policy, appealWindowDays: 4 }),
    ).rejects.toMatchObject({
      response: { code: 'LMS_EVIDENCE_INTENT_CONFLICT' },
    });
    await expect(
      service.publish(actor, { ...policy, intentId: intent(3) }),
    ).rejects.toMatchObject({
      response: { code: 'LMS_EVIDENCE_VERSION_STALE' },
    });
  });

  it('requires separate named authority; default bindings, roles, absent school and sibling scope grant nothing', async () => {
    const f = fixture();
    const service = new LmsDiscussionPolicyLifecycleService(f.writer);
    await expect(
      service.publish(actor, { ...policy, preparedBy: actor.personId }),
    ).rejects.toMatchObject({
      response: { code: 'LMS_EVIDENCE_SELF_APPROVAL' },
    });
    f.authority.isNamedApprover.mockResolvedValue(false);
    await expect(service.publish(actor, policy)).rejects.toMatchObject({
      response: { code: 'LMS_EVIDENCE_APPROVER_REQUIRED' },
    });
    f.authority.isOperationAdmitted.mockResolvedValue(false);
    await expect(service.publish(actor, policy)).rejects.toMatchObject({
      response: { code: 'LMS_EVIDENCE_OPERATION_NOT_AVAILABLE' },
    });
    const defaults = new LmsDiscussionPolicyLifecycleService(
      new LmsEvidenceWriter(asPrisma(f.prisma)),
    );
    const noGrant = new LmsDiscussionPolicyLifecycleService(
      new LmsEvidenceWriter(asPrisma(f.prisma), {
        ...noLmsEvidenceAuthority,
        isOperationAdmitted: async () => true,
      }),
    );
    await expect(noGrant.publish(actor, policy)).rejects.toMatchObject({
      response: { code: 'LMS_EVIDENCE_APPROVER_REQUIRED' },
    });
    await expect(defaults.publish(actor, policy)).rejects.toMatchObject({
      response: { code: 'LMS_EVIDENCE_OPERATION_NOT_AVAILABLE' },
    });
    await expect(
      defaults.publish({ ...actor, organizationIds: [] }, policy),
    ).rejects.toMatchObject({ status: 404 });
    f.authority.isOperationAdmitted.mockResolvedValue(true);
    await expect(
      service.publish({ ...actor, tenantId: 'other' }, policy),
    ).rejects.toMatchObject({ status: 404 });
    f.tables.profiles.length = 0;
    await expect(service.publish(actor, policy)).rejects.toMatchObject({
      status: 404,
    });
    expect(f.tables.lms_discussion_policy_versions).toHaveLength(0);
  });

  it.each([
    { appealWindowDays: -1 },
    { appealWindowDays: 1.2 },
    { appealWindowDays: 2147483648 },
    { reason: '' },
    { reason: 'x'.repeat(501) },
    { evidenceRef: '' },
    { evidenceRef: 'x'.repeat(129) },
    { baseVersion: -1 },
    { baseVersion: 0.5 },
    { intentId: 'invalid' },
  ])(
    'refuses invalid values without inventing defaults: %j',
    async (invalid) => {
      const f = fixture();
      await expect(
        new LmsDiscussionPolicyLifecycleService(f.writer).publish(actor, {
          ...policy,
          ...invalid,
        }),
      ).rejects.toMatchObject({
        response: { code: 'LMS_EVIDENCE_INPUT_INVALID' },
      });
      expect(f.tables.audit_logs).toHaveLength(0);
    },
  );

  it('serializes competing base versions and rolls business writes back with the atomic audit', async () => {
    const f = fixture();
    const service = new LmsDiscussionPolicyLifecycleService(
      f.writer,
      proposals,
    );
    const outcomes = await Promise.allSettled([
      service.publish(actor, policy),
      service.publish(actor, { ...policy, intentId: intent(2) }),
    ]);
    expect(outcomes.map((o) => o.status)).toEqual(['fulfilled', 'rejected']);
    expect(f.tables.lms_discussion_policy_versions).toHaveLength(1);
    f.delegates.audit_logs.create.mockRejectedValueOnce(
      new Error('audit unavailable'),
    );
    await expect(
      service.publish(actor, {
        ...policy,
        baseVersion: 1,
        intentId: intent(3),
      }),
    ).rejects.toThrow('audit unavailable');
    expect(f.tables.lms_discussion_policy_versions).toHaveLength(1);
    expect(f.tables.audit_facts).toHaveLength(1);
  });

  it.each([null, [], {}, { request_digest: 'wrong' }])(
    'refuses an unusable persisted receipt %j',
    async (changes) => {
      const f = fixture();
      await new LmsDiscussionPolicyLifecycleService(
        f.writer,
        proposals,
      ).publish(actor, policy);
      if (
        changes &&
        !Array.isArray(changes) &&
        !('request_digest' in changes)
      ) {
        const existing = f.tables.audit_logs[0].changes as Record<
          string,
          unknown
        >;
        f.tables.audit_logs[0].changes = { ...existing, receipt: changes };
      } else f.tables.audit_logs[0].changes = changes;
      await expect(
        new LmsDiscussionPolicyLifecycleService(f.writer, proposals).publish(
          actor,
          policy,
        ),
      ).rejects.toBeDefined();
    },
  );

  it.each([
    { type: 'group' },
    { is_active: false },
    { archived_at: new Date() },
  ])('refuses a non-operational school %j', async (patch) => {
    const f = fixture();
    Object.assign(f.tables.organizations[0], patch);
    await expect(
      new LmsDiscussionPolicyLifecycleService(f.writer).publish(actor, policy),
    ).rejects.toMatchObject({ status: 404 });
    expect(f.tables.audit_logs).toHaveLength(0);
  });

  it('keeps identical intent values independent across school namespaces without primary-key collisions', async () => {
    const f = fixture();
    f.tables.organizations.push({ ...f.tables.organizations[0], id: 's2' });
    const scopedActor = { ...actor, organizationIds: ['s1', 's2'] };
    const service = new LmsDiscussionPolicyLifecycleService(
      f.writer,
      proposals,
    );
    const first = await service.publish(scopedActor, policy);
    const second = await service.publish(scopedActor, {
      ...policy,
      organizationId: 's2',
    });
    expect(second.id).not.toBe(first.id);
    expect(second.version).toBe(1);
    expect(f.tables.lms_discussion_policy_versions).toHaveLength(2);
    expect(f.tables.audit_logs).toHaveLength(2);
  });

  it('binds canonical proposal authorship and values, never an invented preparer', async () => {
    const f = fixture();
    await expect(
      new LmsDiscussionPolicyLifecycleService(f.writer).publish(actor, policy),
    ).rejects.toMatchObject({
      response: { code: 'LMS_DISCUSSION_POLICY_PROPOSAL_NOT_AVAILABLE' },
    });
    const source = { resolve: jest.fn(proposals.resolve) };
    const service = new LmsDiscussionPolicyLifecycleService(f.writer, source);
    await expect(
      service.publish(actor, { ...policy, appealWindowDays: 7 }),
    ).rejects.toMatchObject({
      response: { code: 'LMS_DISCUSSION_POLICY_PROPOSAL_MISMATCH' },
    });
    await expect(
      service.publish(actor, { ...policy, quarantineHidesDescendants: true }),
    ).rejects.toMatchObject({
      response: { code: 'LMS_DISCUSSION_POLICY_PROPOSAL_MISMATCH' },
    });
    source.resolve.mockResolvedValueOnce({
      preparedBy: 'approver',
      appealWindowDays: 3,
      quarantineHidesDescendants: false,
    });
    await expect(service.publish(actor, policy)).rejects.toMatchObject({
      response: { code: 'LMS_DISCUSSION_POLICY_PROPOSAL_MISMATCH' },
    });
    expect(source.resolve).toHaveBeenCalledWith(f.tx, 't1', 's1', 'evidence-1');
    expect(f.tables.audit_logs).toHaveLength(0);
  });

  it('leaves counsel-owned holds and retention explicitly unavailable', () => {
    const service = new LmsDiscussionPolicyLifecycleService(fixture().writer);
    expect(() => service.unavailable('holds')).toThrow('Not available.');
    expect(() => service.unavailable('retention')).toThrow('Not available.');
    expect(() => nextEvidenceVersion(1, null)).toThrow('Not available.');
  });
});
