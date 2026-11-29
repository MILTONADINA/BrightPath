import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AlumniMentorshipRelationshipController } from './alumni-mentorship-relationship.controller';
import { AlumniMentorshipRelationshipService } from './alumni-mentorship-relationship.service';
import { ALUMNI_COLUMNS } from './alumni-shape-columns.spec-helper';
import { shapeDb } from './alumni-shape.spec-helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/** INV-CONTRACT-023: a relationship check-in and exit publish the stored row the service returns. */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const MENTOR = '44444444-4444-4444-8444-444444444444';
const MENTEE = '55555555-5555-4555-8555-555555555555';
const SCOPE = { tenantId: TENANT, organizationId: SCHOOL, actorId: MENTOR };

describe('INV-CONTRACT-023 alumni mentorship relationship responses match their published DTOs', () => {
  it('checkIn, first write and replay', async () => {
    const db = shapeDb(ALUMNI_COLUMNS);
    const relationship = db.seed('mentorship_relationships', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      mentor_user_id: MENTOR,
      mentee_user_id: MENTEE,
      state: 'ACTIVE',
    });
    const service = new AlumniMentorshipRelationshipService(db.prisma, {
      holds: async () => false,
    } as never);
    const body = {
      intent_id: 'b6666666-6666-4666-8666-666666666666',
      status: 'OK' as const,
      occurred_at: '2026-06-15T10:00:00Z',
    };
    const id = relationship.id as string;
    const checkedIn = await service.checkIn(SCOPE, id, body);
    const replay = await service.checkIn(SCOPE, id, body);
    expect(replay).toEqual(checkedIn);
    for (const value of [checkedIn, replay]) {
      expect(
        routeResponseMismatches(
          AlumniMentorshipRelationshipController,
          'checkIn',
          value,
        ),
      ).toEqual([]);
    }
  });
  it('complain: the intent replay answers the first write byte for byte and writes nothing', async () => {
    const db = shapeDb(ALUMNI_COLUMNS);
    const relationship = db.seed('mentorship_relationships', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      mentor_user_id: MENTOR,
      mentee_user_id: MENTEE,
      state: 'ACTIVE',
    });
    const service = new AlumniMentorshipRelationshipService(db.prisma, {
      holds: async () => false,
    } as never);
    const body = {
      intent_id: 'b8888888-8888-4888-8888-888888888888',
      category: 'CONDUCT',
      summary: 'Free text that must never be echoed back',
    };
    const id = relationship.id as string;
    const raised = await service.complain(SCOPE, id, body);
    const replay = await service.complain(SCOPE, id, body);
    expect(JSON.stringify(replay)).toBe(JSON.stringify(raised));
    expect(JSON.stringify(replay)).not.toContain(body.summary);
    expect(db.rows('mentorship_complaints')).toHaveLength(1);
    expect(relationship.state).toBe('SUSPENDED');
    for (const value of [raised, replay]) {
      expect(
        routeResponseMismatches(
          AlumniMentorshipRelationshipController,
          'complain',
          value,
        ),
      ).toEqual([]);
    }
  });
  it('complain: the same intent from another participant or another relationship is the reused-intent 409, never the first answer', async () => {
    const db = shapeDb(ALUMNI_COLUMNS);
    const relationship = db.seed('mentorship_relationships', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      mentor_user_id: MENTOR,
      mentee_user_id: MENTEE,
      state: 'ACTIVE',
    });
    const otherMentor = '66666666-6666-4666-8666-666666666666';
    const otherMentee = '77777777-7777-4777-8777-777777777777';
    const sibling = db.seed('mentorship_relationships', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      mentor_user_id: otherMentor,
      mentee_user_id: otherMentee,
      state: 'ACTIVE',
    });
    const service = new AlumniMentorshipRelationshipService(db.prisma, {
      holds: async () => false,
    } as never);
    const body = {
      intent_id: 'b9999999-9999-4999-8999-999999999999',
      category: 'CONDUCT',
      summary: 'Free text that must never be echoed back',
    };
    const raised = await service.complain(
      SCOPE,
      relationship.id as string,
      body,
    );
    const reuses = [
      // the other participant of the same relationship (another actor)
      () =>
        service.complain(
          { ...SCOPE, actorId: MENTEE },
          relationship.id as string,
          body,
        ),
      // a participant of another relationship in the same school
      () =>
        service.complain(
          { ...SCOPE, actorId: otherMentor },
          sibling.id as string,
          body,
        ),
      // the raiser again, with another effect-defining payload
      () =>
        service.complain(SCOPE, relationship.id as string, {
          ...body,
          summary: 'A different complaint under the same intent',
        }),
    ];
    for (const reuse of reuses) {
      const error = await reuse().then(
        () => null,
        (caught: unknown) => caught,
      );
      expect(error).toBeInstanceOf(DomainException);
      expect((error as DomainException).code).toBe(
        ErrorCode.ALUMNI_INTENT_REUSED,
      );
      expect((error as DomainException).getStatus()).toBe(409);
      expect(JSON.stringify(error)).not.toContain(raised.id);
    }
    expect(db.rows('mentorship_complaints')).toHaveLength(1);
    expect(sibling.state).toBe('ACTIVE');
  });
  it.each(['EXIT', 'REASSIGN'] as const)(
    'exit (%s), first write and replay',
    async (mode) => {
      const db = shapeDb(ALUMNI_COLUMNS);
      const relationship = db.seed('mentorship_relationships', {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        mentor_user_id: MENTOR,
        mentee_user_id: MENTEE,
        state: 'ACTIVE',
      });
      const service = new AlumniMentorshipRelationshipService(db.prisma, {
        holds: async () => false,
      } as never);
      const body = {
        intent_id: 'b7777777-7777-4777-8777-777777777777',
        mode,
        reason_code: 'PARTICIPANT_WITHDREW',
      };
      const id = relationship.id as string;
      const ended = await service.exit(SCOPE, id, body);
      const replay = await service.exit(SCOPE, id, body);
      expect(relationship.state).toBe('ENDED');
      expect(replay).toEqual(ended);
      for (const value of [ended, replay]) {
        expect(
          routeResponseMismatches(
            AlumniMentorshipRelationshipController,
            'exit',
            value,
          ),
        ).toEqual([]);
      }
    },
  );
});
