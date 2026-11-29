import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AlumniMentorshipRelationshipService } from './alumni-mentorship-relationship.service';
import { ALUMNI_COLUMNS } from './alumni-shape-columns.spec-helper';
import { shapeDb } from './alumni-shape.spec-helper';

/**
 * API_DESIGN_SPEC.md:38: the key is bound to the actor. The other participant
 * of the same relationship presenting the raiser's intent with the identical
 * body (same relationship, category and summary: every field but the actor)
 * is the reused-intent 409 and learns nothing of the first answer.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const MENTOR = '44444444-4444-4444-8444-444444444444';
const MENTEE = '55555555-5555-4555-8555-555555555555';
const SCOPE = { tenantId: TENANT, organizationId: SCHOOL, actorId: MENTOR };
const body = {
  intent_id: 'b7777777-7777-4777-8777-777777777777',
  category: 'CONDUCT',
  summary: 'Free text that must never be echoed back',
};

function setup() {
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
  return { db, id: relationship.id as string, service };
}

describe('feature 45 complaint intent replay is bound to the raising participant', () => {
  it('the other participant replaying the raiser intent gets the reused-intent 409 and no first answer', async () => {
    const { db, id, service } = setup();
    const raised = await service.complain(SCOPE, id, body);
    const error = await service
      .complain({ ...SCOPE, actorId: MENTEE }, id, body)
      .then(
        () => null,
        (caught: unknown) => caught,
      );
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.ALUMNI_INTENT_REUSED,
    );
    expect((error as DomainException).getStatus()).toBe(409);
    expect(JSON.stringify(error)).not.toContain(raised.id);
    expect(db.rows('mentorship_complaints')).toHaveLength(1);
  });

  it('the raiser replaying the same body still gets the first answer', async () => {
    const { id, service } = setup();
    const raised = await service.complain(SCOPE, id, body);
    const replay = await service.complain(SCOPE, id, body);
    expect(JSON.stringify(replay)).toBe(JSON.stringify(raised));
  });
});
