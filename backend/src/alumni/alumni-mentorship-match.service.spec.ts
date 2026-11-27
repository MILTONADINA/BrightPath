import { ErrorCode } from '../common/errors/error-codes';
import { AlumniMentorshipMatchService } from './alumni-mentorship-match.service';

const scope = { tenantId: 't1', organizationId: 'org-1', actorId: 'u1' };
const leaf = { tenant_id: 't1', organization_id: 'org-1' };

function build() {
  const tx = {
    mentor_offers: { create: jest.fn().mockResolvedValue({ id: 'off-1' }) },
    mentorship_requests: {
      create: jest.fn().mockResolvedValue({ id: 'req-1' }),
    },
    mentorship_proposals: {
      create: jest.fn().mockResolvedValue({ id: 'prop-1' }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    mentor_offers: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
    },
    mentorship_requests: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
    },
    mentorship_proposals: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const grants = {
    currentPurposeGrant: jest.fn().mockResolvedValue('grant-1'),
  };
  const identity = {
    boundAlumniId: jest.fn().mockResolvedValue('al-1'),
    learnerEligibility: jest
      .fn()
      .mockResolvedValue({
        learnerId: 'l1',
        basis: 'ADULT',
        guardianConsentId: null,
      }),
  };
  const svc = new AlumniMentorshipMatchService(
    prisma as never,
    grants as never,
    identity as never,
  );
  return { svc, prisma, tx, grants, identity };
}

describe('AlumniMentorshipMatchService', () => {
  describe('createOffer', () => {
    const dto = {
      intent_id: 'i1',
      expertise: 'math',
      availability: 'weekends',
    } as never;

    it('creates a scoped offer bound to the purpose grant and audits it', async () => {
      const { svc, tx, grants } = build();
      await expect(svc.createOffer(scope, dto)).resolves.toEqual({
        id: 'off-1',
      });
      expect(grants.currentPurposeGrant).toHaveBeenCalledWith(
        't1',
        'org-1',
        'al-1',
        'MENTORSHIP',
        expect.any(Date),
      );
      expect(tx.mentor_offers.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          ...leaf,
          alumni_id: 'al-1',
          mentor_user_id: 'u1',
          programme: null,
          industry: null,
          purpose_grant_ref: 'grant-1',
        }),
      });
      expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
        'mentorship.offer.created',
      );
    });

    it('passes provided programme/industry', async () => {
      const { svc, tx } = build();
      await svc.createOffer(scope, {
        ...(dto as object),
        programme: 'P',
        industry: 'I',
      } as never);
      expect(tx.mentor_offers.create.mock.calls[0][0].data).toMatchObject({
        programme: 'P',
        industry: 'I',
      });
    });

    it('replays an existing intent', async () => {
      const { svc, prisma, tx } = build();
      prisma.mentor_offers.findFirst.mockResolvedValue({ id: 'old' });
      await expect(svc.createOffer(scope, dto)).resolves.toEqual({ id: 'old' });
      expect(prisma.mentor_offers.findFirst).toHaveBeenCalledWith({
        where: { ...leaf, intent_id: 'i1' },
      });
      expect(tx.mentor_offers.create).not.toHaveBeenCalled();
    });

    it('denies without a bound alumni profile', async () => {
      const { svc, identity, grants } = build();
      identity.boundAlumniId.mockResolvedValue(null);
      await expect(svc.createOffer(scope, dto)).rejects.toMatchObject({
        code: ErrorCode.MENTORSHIP_NOT_FOUND,
      });
      expect(grants.currentPurposeGrant).not.toHaveBeenCalled();
    });

    it('denies without a purpose grant', async () => {
      const { svc, grants, tx } = build();
      grants.currentPurposeGrant.mockResolvedValue(null);
      await expect(svc.createOffer(scope, dto)).rejects.toMatchObject({
        code: ErrorCode.MENTORSHIP_PURPOSE_GRANT_MISSING,
      });
      expect(tx.mentor_offers.create).not.toHaveBeenCalled();
    });
  });

  describe('createRequest', () => {
    const dto = { intent_id: 'i2' } as never;

    it('fails closed when the learner is ineligible', async () => {
      const { svc, identity, tx } = build();
      identity.learnerEligibility.mockResolvedValue(null);
      await expect(svc.createRequest(scope, dto)).rejects.toMatchObject({
        code: ErrorCode.MENTORSHIP_LEARNER_INELIGIBLE,
      });
      expect(tx.mentorship_requests.create).not.toHaveBeenCalled();
    });

    it('creates an eligible request with its basis', async () => {
      const { svc, tx } = build();
      await expect(
        svc.createRequest(scope, {
          ...(dto as object),
          programme: 'P',
          industry: 'I',
        } as never),
      ).resolves.toEqual({ id: 'req-1' });
      expect(tx.mentorship_requests.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          ...leaf,
          learner_id: 'l1',
          learner_user_id: 'u1',
          eligibility_basis: 'ADULT',
          programme: 'P',
          industry: 'I',
        }),
      });
    });

    it('defaults optional fields to null and replays', async () => {
      const { svc, tx, prisma } = build();
      await svc.createRequest(scope, dto);
      expect(tx.mentorship_requests.create.mock.calls[0][0].data).toMatchObject(
        { programme: null, industry: null },
      );
      prisma.mentorship_requests.findFirst.mockResolvedValue({ id: 'old' });
      await expect(svc.createRequest(scope, dto)).resolves.toEqual({
        id: 'old',
      });
    });
  });

  describe('createProposal', () => {
    const dto = { request_id: 'req-1', offer_id: 'off-1' } as never;

    it('denies when the request or offer is not open/active in scope', async () => {
      const { svc, prisma } = build();
      prisma.mentor_offers.findFirst.mockResolvedValue({ id: 'off-1' });
      await expect(svc.createProposal(scope, dto)).rejects.toMatchObject({
        code: ErrorCode.MENTORSHIP_NOT_FOUND,
      });
      expect(prisma.mentorship_requests.findFirst).toHaveBeenCalledWith({
        where: { ...leaf, id: 'req-1', state: 'OPEN' },
      });
    });

    it('creates a proposal with explainable factors only', async () => {
      const { svc, prisma, tx } = build();
      prisma.mentorship_requests.findFirst.mockResolvedValue({
        id: 'req-1',
        programme: 'Eng',
        industry: 'Oil',
      });
      prisma.mentor_offers.findFirst
        .mockResolvedValueOnce({
          id: 'off-1',
          programme: ' eng ',
          industry: 'Tech',
          availability: 'x',
        })
        .mockResolvedValueOnce(null);
      await expect(svc.createProposal(scope, dto)).resolves.toEqual({
        id: 'prop-1',
      });
      expect(tx.mentorship_proposals.create).toHaveBeenCalledWith({
        data: {
          ...leaf,
          request_id: 'req-1',
          offer_id: 'off-1',
          factors: {
            programme: 'MATCH',
            industry: 'NO_MATCH',
            availability: 'STATED',
          },
        },
      });
    });
  });

  describe('listProposals', () => {
    it('excludes own offers/requests and clamps the page', async () => {
      const { svc, prisma } = build();
      prisma.mentor_offers.findMany.mockResolvedValue([{ id: 'o1' }]);
      prisma.mentorship_requests.findMany.mockResolvedValue([{ id: 'r1' }]);
      prisma.mentorship_proposals.findMany.mockResolvedValue([{ id: 'a' }]);
      await expect(svc.listProposals(scope, 500)).resolves.toEqual({
        data: [{ id: 'a' }],
        nextCursor: null,
      });
      const arg = prisma.mentorship_proposals.findMany.mock.calls[0][0];
      expect(arg.take).toBe(101);
      expect(arg.where).toEqual({
        ...leaf,
        state: 'PENDING_REVIEW',
        offer_id: { notIn: ['o1'] },
        request_id: { notIn: ['r1'] },
      });
      expect(prisma.mentorship_proposals.findFirst).not.toHaveBeenCalled();
    });

    it('applies the keyset cursor and returns nextCursor when more rows exist', async () => {
      const { svc, prisma } = build();
      const at = new Date('2026-01-01');
      prisma.mentorship_proposals.findFirst.mockResolvedValue({
        id: 'c',
        created_at: at,
      });
      prisma.mentorship_proposals.findMany.mockResolvedValue([
        { id: 'a' },
        { id: 'b' },
      ]);
      await expect(svc.listProposals(scope, 0, 'c')).resolves.toEqual({
        data: [{ id: 'a' }],
        nextCursor: 'a',
      });
      const arg = prisma.mentorship_proposals.findMany.mock.calls[0][0];
      expect(arg.take).toBe(2);
      expect(arg.where.OR).toEqual([
        { created_at: { gt: at } },
        { created_at: at, id: { gt: 'c' } },
      ]);
    });

    it('ignores an unknown cursor and handles empty results', async () => {
      const { svc } = build();
      await expect(
        svc.listProposals(scope, undefined, 'missing'),
      ).resolves.toEqual({ data: [], nextCursor: null });
    });
  });
});
