import { AlumniMentorshipRelationshipService } from './alumni-mentorship-relationship.service';
import { ErrorCode } from '../common/errors/error-codes';

const SCOPE = { tenantId: 't-1', organizationId: 'o-1', actorId: 'mentee-1' };
const INTENT = '22222222-2222-4222-8222-222222222222';

function build(state = 'ACTIVE', holdsReview = false) {
  const rel = {
    id: 'rel-1',
    mentor_user_id: 'mentor-1',
    mentee_user_id: 'mentee-1',
    state,
    version: 3,
    request_id: 'req-1',
  };
  const tx = {
    mentorship_check_ins: {
      create: jest.fn((a) => Promise.resolve({ id: 'ci-1', ...a.data })),
    },
    mentorship_complaints: {
      create: jest.fn((a) =>
        Promise.resolve({
          id: 'c-1',
          routed_to: 'SAFEGUARDING',
          state: 'OPEN',
          ...a.data,
        }),
      ),
    },
    mentorship_relationship_exits: {
      create: jest.fn((a) => Promise.resolve({ id: 'x-1', ...a.data })),
    },
    mentorship_relationships: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    mentorship_requests: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    mentorship_relationships: { findFirst: jest.fn().mockResolvedValue(rel) },
    mentorship_check_ins: { findFirst: jest.fn().mockResolvedValue(null) },
    mentorship_complaints: { findFirst: jest.fn().mockResolvedValue(null) },
    mentorship_relationship_exits: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const scopes = { holds: jest.fn().mockResolvedValue(holdsReview) };

  const svc = new AlumniMentorshipRelationshipService(
    prisma as any,
    scopes as any,
  );
  return { svc, prisma, tx, scopes };
}

describe('AlumniMentorshipRelationshipService (feature 45)', () => {
  it('FR-006 a complaint is retained, routed to safeguarding and suspends the relationship', async () => {
    const { svc, tx } = build();
    const out = await svc.complain(SCOPE, 'rel-1', {
      intent_id: INTENT,
      category: 'SAFETY',
      summary: 'Concern raised',
    });
    expect(out).toEqual({
      id: 'c-1',
      routed_to: 'SAFEGUARDING',
      state: 'OPEN',
    });
    expect(
      tx.mentorship_relationships.updateMany.mock.calls[0][0],
    ).toMatchObject({
      where: {
        tenant_id: 't-1',
        organization_id: 'o-1',
        id: 'rel-1',
        state: 'ACTIVE',
      },
      data: { state: 'SUSPENDED' },
    });
    expect(JSON.stringify(out)).not.toMatch(/mentor-1|email|phone/);
  });

  it('FR-006 reassignment ends the pair and reopens the learner request', async () => {
    const { svc, tx } = build('SUSPENDED');
    await svc.exit(SCOPE, 'rel-1', {
      intent_id: INTENT,
      mode: 'REASSIGN',
      reason_code: 'CONFLICT_FOUND',
    });
    expect(
      tx.mentorship_relationships.updateMany.mock.calls[0][0].data.state,
    ).toBe('ENDED');
    expect(tx.mentorship_requests.updateMany.mock.calls[0][0].data.state).toBe(
      'OPEN',
    );
    expect(tx.audit_logs.create).toHaveBeenCalled();
  });

  it('FR-006 check-ins need an active relationship and a party or reviewer', async () => {
    await expect(
      build('ENDED').svc.checkIn(SCOPE, 'rel-1', {
        intent_id: INTENT,
        status: 'OK',
        occurred_at: new Date().toISOString(),
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.MENTORSHIP_RELATIONSHIP_INACTIVE,
    });
    await expect(
      build().svc.checkIn({ ...SCOPE, actorId: 'stranger' }, 'rel-1', {
        intent_id: INTENT,
        status: 'OK',
        occurred_at: new Date().toISOString(),
      }),
    ).rejects.toMatchObject({ code: ErrorCode.MENTORSHIP_NOT_FOUND });
    const reviewer = build('ACTIVE', true);
    await expect(
      reviewer.svc.checkIn({ ...SCOPE, actorId: 'reviewer-1' }, 'rel-1', {
        intent_id: INTENT,
        status: 'CONCERN',
        occurred_at: new Date().toISOString(),
      }),
    ).resolves.toMatchObject({ status: 'CONCERN' });
  });

  it('FR-006 only a participant may raise a complaint', async () => {
    const { svc } = build('ACTIVE', true);
    await expect(
      svc.complain({ ...SCOPE, actorId: 'reviewer-1' }, 'rel-1', {
        intent_id: INTENT,
        category: 'OTHER',
        summary: 'x y z',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.MENTORSHIP_NOT_FOUND });
  });
});

describe('AlumniMentorshipRelationshipService spec rows (feature 45)', () => {
  it('BP-BLUEPRINT-0717-001 FR-006 an exit by either party is retained with audit and exposes no contact details', async () => {
    const mentor = build('ACTIVE');
    const out = await mentor.svc.exit(
      { ...SCOPE, actorId: 'mentor-1' },
      'rel-1',
      {
        intent_id: INTENT,
        mode: 'WITHDRAW',
        reason_code: 'AVAILABILITY',
      } as never,
    );
    expect(
      mentor.tx.mentorship_relationship_exits.create,
    ).toHaveBeenCalledTimes(1);
    expect(mentor.tx.audit_logs.create).toHaveBeenCalled();
    expect(JSON.stringify(out)).not.toMatch(/email|phone|mentee-1/);
    await expect(
      build().svc.exit({ ...SCOPE, actorId: 'stranger' }, 'rel-1', {
        intent_id: INTENT,
        mode: 'WITHDRAW',
        reason_code: 'AVAILABILITY',
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.MENTORSHIP_NOT_FOUND });
  });

  it('BP-BLUEPRINT-0717-001 FR-006 relationship lookups carry tenant and school scope and a complaint on an ended pair is refused', async () => {
    const { svc, prisma } = build('ENDED');
    await expect(
      svc.complain(SCOPE, 'rel-1', {
        intent_id: INTENT,
        category: 'SAFETY',
        summary: 'Concern raised',
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.MENTORSHIP_RELATIONSHIP_INACTIVE,
    });
    expect(
      prisma.mentorship_relationships.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 't-1',
      organization_id: 'o-1',
      id: 'rel-1',
    });
  });
});
