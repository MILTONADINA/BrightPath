import { TvetGovernedProducersService } from './tvet-governed-producers.service';
import {
  makeTvetPrisma,
  tvetActor,
} from './tvet-competency-prisma-mock.spec-helper';
import {
  producerContext as ctx,
  producerFixture,
} from './tvet-producer.spec-helper';
import * as submissions from './tvet-producer-submission.helper';
import * as rules from './tvet-rule-publication-history.helper';
import * as invalidations from './tvet-invalidation-review.helper';
import { submissionInput } from './tvet-producer-submission.spec-helper';

function fixture() {
  const prisma = makeTvetPrisma();
  prisma.organizations.findFirst.mockResolvedValue({ id: ctx.organizationId });
  prisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
  const actor = tvetActor({
    userId: ctx.actorId,
    scope: { tenantWide: false, organizationIds: [ctx.organizationId] },
  });
  const { approvers } = producerFixture();
  const service = new TvetGovernedProducersService(prisma, approvers);
  return { prisma, actor, approvers, service };
}
describe('J160/J162 server-scoped creator/reviewer handoff', () => {
  afterEach(() => jest.restoreAllMocks());
  it('resolves the operational leaf and staff before forwarding exact creator fields', async () => {
    const f = fixture();
    const input = submissionInput('competency_rule_versions');
    const downstream = jest
      .spyOn(submissions, 'submitProducerRequest')
      .mockResolvedValue({ id: 'receipt-1' } as Awaited<
        ReturnType<typeof submissions.submitProducerRequest>
      >);
    await expect(
      f.service.submit(ctx.tenantId, ctx.organizationId, input, f.actor),
    ).resolves.toEqual({ id: 'receipt-1' });
    expect(downstream).toHaveBeenCalledWith(f.prisma, ctx, input);
    expect(f.prisma.staff.findFirst).toHaveBeenCalledWith({
      where: {
        user_id: ctx.actorId,
        tenant_id: ctx.tenantId,
        organization_id: ctx.organizationId,
        deleted_at: null,
      },
      select: { id: true },
    });
    expect(f.prisma.organizations.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: ctx.organizationId,
          tenant_id: ctx.tenantId,
          is_active: true,
        }),
      }),
    );
  });
  it('forwards independent review identity and exact immutable request reference', async () => {
    const f = fixture();
    const input = {
      intentId: 'review-1',
      submissionId: 'request-1',
      decision: 'reject' as const,
      reason: 'Not supported',
      evidenceRef: 'evidence-1',
    };
    const downstream = jest
      .spyOn(submissions, 'reviewProducerRequest')
      .mockResolvedValue({
        id: input.intentId,
        submission_id: input.submissionId,
        decision: input.decision,
        request_digest: 'digest-1',
      });
    await expect(
      f.service.review(ctx.tenantId, ctx.organizationId, input, f.actor),
    ).resolves.toMatchObject({ id: input.intentId });
    expect(downstream).toHaveBeenCalledWith(f.prisma, ctx, input, f.approvers);
    expect(f.prisma.staff.findFirst).not.toHaveBeenCalled();
    // A route bound to one family hands that family on (FR-022).
    await f.service.review(
      ctx.tenantId,
      ctx.organizationId,
      input,
      f.actor,
      'placement_records',
    );
    expect(downstream).toHaveBeenLastCalledWith(
      f.prisma,
      ctx,
      input,
      f.approvers,
      'placement_records',
    );
  });
  it('forwards each bounded read and downstream review through the same resolved context and approver port', async () => {
    const f = fixture();
    const requests = jest
      .spyOn(submissions, 'listProducerRequests')
      .mockResolvedValue({ data: [], next_cursor: null });
    const query = { afterId: 'cursor-1', limit: 1, own: true };
    await expect(
      f.service.requests(
        ctx.tenantId,
        ctx.organizationId,
        'competency_outcome_invalidations',
        query,
        f.actor,
      ),
    ).resolves.toEqual({ data: [], next_cursor: null });
    expect(requests).toHaveBeenCalledWith(
      f.prisma,
      ctx,
      'competency_outcome_invalidations',
      query,
      f.approvers,
    );
    const history = jest
      .spyOn(rules, 'listCompetencyRulePublications')
      .mockResolvedValue({ data: [], next_cursor: null });
    const ruleQuery = {
      programmeId: 'programme-1',
      ruleKey: 'rule-1',
      beforeVersion: 2,
    };
    await f.service.rules(ctx.tenantId, ctx.organizationId, ruleQuery, f.actor);
    expect(history).toHaveBeenCalledWith(f.prisma, ctx, ruleQuery, f.approvers);
    const read = jest
      .spyOn(invalidations, 'readInvalidationReview')
      .mockRejectedValue(new Error('source unavailable'));
    await expect(
      f.service.invalidation(
        ctx.tenantId,
        ctx.organizationId,
        'invalidation-1',
        f.actor,
      ),
    ).rejects.toThrow('source unavailable');
    expect(read).toHaveBeenCalledWith(
      f.prisma,
      ctx,
      'invalidation-1',
      f.approvers,
      undefined,
    );
    const write = jest
      .spyOn(invalidations, 'recordInvalidationReview')
      .mockResolvedValue({ id: 'review-1', invalidation_id: 'invalidation-1' });
    const input = {
      intentId: 'review-1',
      invalidationId: 'invalidation-1',
      reason: 'Checked source',
      evidenceRef: 'evidence-1',
      followUpRef: 'follow-up-1',
    };
    await f.service.recordReview(
      ctx.tenantId,
      ctx.organizationId,
      input,
      f.actor,
    );
    expect(write).toHaveBeenCalledWith(f.prisma, ctx, input, f.approvers);
  });
  it('refuses uncovered, inactive and non-staff creators before the producer handoff', async () => {
    const f = fixture();
    const input = submissionInput('competency_rule_versions');
    const downstream = jest.spyOn(submissions, 'submitProducerRequest');
    await expect(
      f.service.submit(ctx.tenantId, 'other-school', input, f.actor),
    ).rejects.toThrow('Not found');
    f.prisma.organizations.findFirst.mockResolvedValueOnce(null);
    await expect(
      f.service.submit(ctx.tenantId, ctx.organizationId, input, f.actor),
    ).rejects.toThrow('Not found');
    f.prisma.staff.findFirst.mockResolvedValueOnce(null);
    await expect(
      f.service.submit(ctx.tenantId, ctx.organizationId, input, f.actor),
    ).rejects.toThrow('Not found');
    expect(downstream).not.toHaveBeenCalled();
  });
  it.each([
    'review',
    'requests',
    'rules',
    'invalidation',
    'recordReview',
  ] as const)(
    'BP-BLUEPRINT-0612-001 FR-017: %s of a school outside the actor scope answers not found before any handoff',
    async (method) => {
      const f = fixture();
      const handoffs = [
        jest.spyOn(submissions, 'reviewProducerRequest'),
        jest.spyOn(submissions, 'listProducerRequests'),
        jest.spyOn(rules, 'listCompetencyRulePublications'),
        jest.spyOn(invalidations, 'readInvalidationReview'),
        jest.spyOn(invalidations, 'recordInvalidationReview'),
      ];
      // A handoff that is reached answers differently from the scope refusal.
      for (const handoff of handoffs)
        handoff.mockRejectedValue(new Error('handoff reached'));
      const [tenant, school] = [ctx.tenantId, 'other-school'];
      const calls = {
        review: () =>
          f.service.review(
            tenant,
            school,
            {
              intentId: 'review-1',
              submissionId: 'request-1',
              decision: 'approve',
              reason: 'r',
              evidenceRef: 'e',
            },
            f.actor,
          ),
        requests: () =>
          f.service.requests(
            tenant,
            school,
            'competency_rule_versions',
            {},
            f.actor,
          ),
        rules: () =>
          f.service.rules(
            tenant,
            school,
            { programmeId: 'programme-1', ruleKey: 'rule-1' },
            f.actor,
          ),
        invalidation: () =>
          f.service.invalidation(tenant, school, 'invalidation-1', f.actor),
        recordReview: () =>
          f.service.recordReview(
            tenant,
            school,
            {
              intentId: 'review-1',
              invalidationId: 'invalidation-1',
              reason: 'r',
              evidenceRef: 'e',
              followUpRef: 'f',
            },
            f.actor,
          ),
      };
      await expect(calls[method]()).rejects.toThrow('Not found');
      for (const handoff of handoffs) expect(handoff).not.toHaveBeenCalled();
    },
  );
  it('keeps the optional default binding refusing even for an administrator', async () => {
    const f = fixture();
    const query = { programmeId: 'programme-1', ruleKey: 'rule-1' };
    const service = new TvetGovernedProducersService(f.prisma);
    await expect(
      service.rules(ctx.tenantId, ctx.organizationId, query, {
        ...f.actor,
        roles: ['admin', 'platform_admin'],
      }),
    ).rejects.toMatchObject({
      response: { code: 'PRODUCER.NAMED_APPROVER.REQUIRED' },
    });
  });
});
