import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AlumniMentorshipRelationshipService } from './alumni-mentorship-relationship.service';
import { ALUMNI_COLUMNS } from './alumni-shape-columns.spec-helper';
import { shapeDb } from './alumni-shape.spec-helper';

/**
 * API_DESIGN_SPEC.md:38: an idempotency key is bound to the actor, the scope
 * and the effect-defining digest. A check-in or exit intent is answered only to
 * the participant who recorded it, on the same relationship, with the same
 * body; anything else is the reused-intent 409 and never the stored row.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const MENTOR = '44444444-4444-4444-8444-444444444444';
const MENTEE = '55555555-5555-4555-8555-555555555555';
const OTHER_MENTOR = '66666666-6666-4666-8666-666666666666';
const OTHER_MENTEE = '77777777-7777-4777-8777-777777777777';
const SCOPE = { tenantId: TENANT, organizationId: SCHOOL, actorId: MENTOR };
const asMentee = { ...SCOPE, actorId: MENTEE };

function setup() {
  const db = shapeDb(ALUMNI_COLUMNS);
  const seed = (mentor: string, mentee: string) =>
    db.seed('mentorship_relationships', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      mentor_user_id: mentor,
      mentee_user_id: mentee,
      state: 'ACTIVE',
    }).id as string;
  const id = seed(MENTOR, MENTEE);
  const sibling = seed(OTHER_MENTOR, OTHER_MENTEE);
  const service = new AlumniMentorshipRelationshipService(db.prisma, {
    holds: async () => false,
  } as never);
  return { db, id, sibling, service };
}

async function refusalOf(promise: Promise<unknown>) {
  const error = await promise.then(
    () => null,
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(DomainException);
  expect((error as DomainException).code).toBe(ErrorCode.ALUMNI_INTENT_REUSED);
  expect((error as DomainException).getStatus()).toBe(409);
  return error;
}

describe('feature 45 check-in intent replay is bound to actor, relationship and body', () => {
  const body = {
    intent_id: 'b1111111-1111-4111-8111-111111111111',
    status: 'OK' as const,
    occurred_at: '2026-11-20T10:00:00.000Z',
  };

  it('the recording actor with the same body replays the first row', async () => {
    const { id, service, db } = setup();
    const first = await service.checkIn(SCOPE, id, body);
    expect(await service.checkIn(SCOPE, id, body)).toEqual(first);
    expect(db.rows('mentorship_check_ins')).toHaveLength(1);
  });

  it.each([
    ['the other participant', () => asMentee, body],
    ['another status', () => SCOPE, { ...body, status: 'CONCERN' as const }],
    [
      'another occurred_at',
      () => SCOPE,
      { ...body, occurred_at: '2026-11-21T10:00:00.000Z' },
    ],
  ])('%s gets the reused-intent 409', async (_name, scope, dto) => {
    const { id, service, db } = setup();
    const first = await service.checkIn(SCOPE, id, body);
    const error = await refusalOf(service.checkIn(scope(), id, dto));
    expect(JSON.stringify(error)).not.toContain(first.id);
    expect(db.rows('mentorship_check_ins')).toHaveLength(1);
  });

  it('the same intent on another relationship is the reused-intent 409', async () => {
    const { id, sibling, service } = setup();
    await service.checkIn(SCOPE, id, body);
    await refusalOf(
      service.checkIn({ ...SCOPE, actorId: OTHER_MENTOR }, sibling, body),
    );
  });
});

describe('feature 45 exit intent replay is bound to actor, relationship and body', () => {
  const body = {
    intent_id: 'b2222222-2222-4222-8222-222222222222',
    mode: 'EXIT' as const,
    reason_code: 'PARTICIPANT_WITHDREW',
  };

  it('the recording actor with the same body replays the first row', async () => {
    const { id, service, db } = setup();
    const first = await service.exit(SCOPE, id, body);
    expect(await service.exit(SCOPE, id, body)).toEqual(first);
    expect(db.rows('mentorship_relationship_exits')).toHaveLength(1);
  });

  it.each([
    ['the other participant', () => asMentee, body],
    ['another mode', () => SCOPE, { ...body, mode: 'REASSIGN' as const }],
    ['another reason_code', () => SCOPE, { ...body, reason_code: 'OTHER' }],
  ])('%s gets the reused-intent 409', async (_name, scope, dto) => {
    const { id, service, db } = setup();
    const first = await service.exit(SCOPE, id, body);
    const error = await refusalOf(service.exit(scope(), id, dto));
    expect(JSON.stringify(error)).not.toContain(first.id);
    expect(db.rows('mentorship_relationship_exits')).toHaveLength(1);
  });

  it('a school colleague outside the relationship gets the reused-intent 409, never the stored row', async () => {
    const { id, service } = setup();
    await service.exit(SCOPE, id, body);
    await refusalOf(
      service.exit({ ...SCOPE, actorId: OTHER_MENTOR }, id, body),
    );
  });
});
