/**
 * J142 (feature 60 FR-022 to FR-024, feature 30 FR-090/FR-091): a grant-only
 * school administrator names a grant-only colleague for safety or retention
 * appointments, and the colleague appoints, revokes and reinstates through the
 * real routes and guards.
 */
import {
  ADMIN,
  API,
  APPROVER,
  ceremony,
  ConductJourney,
  conductJourney,
  RECIPIENT,
  SIBLING,
  SIBLING_PERSON,
} from './conduct-connect.spec-helper';

const ASSIGNMENTS = `${API}/safety-assignments`;

describe.each([
  ['conduct.safety_appointments', 'conduct_safety_authority'],
  ['conduct.retention_appointments', 'conduct_retention_operator'],
])('J142 name, then act: %s', (family, capability) => {
  let j: ConductJourney;
  beforeEach(async () => {
    j = await conductJourney();
  });
  afterEach(() => j.app.close());

  const answer = (response: { status: number; body: { code?: string } }) => ({
    status: response.status,
    code: response.body.code,
  });
  const nameApprover = async () => {
    j.as(ADMIN);
    const named = await j.name(family, APPROVER);
    expect(answer(named)).toEqual({ status: 201, code: undefined });
    j.as(APPROVER);
    return named.body.id as string;
  };
  const appoint = (desk: Parameters<typeof ceremony>[0], subject: string) =>
    j.post(ASSIGNMENTS, {
      ...ceremony(desk, family, 0),
      principal_id: subject,
      capability,
    });

  it('appoints, revokes and reinstates from what the named approver reads', async () => {
    await nameApprover();
    const desk = (await j.desk('rose').expect(200)).body;
    const appointed = await appoint(desk, RECIPIENT);
    expect(answer(appointed)).toEqual({ status: 201, code: undefined });

    const listed = (await j.desk().expect(200)).body;
    expect(listed.purpose_grants).toEqual([]);
    expect(listed.assignments).toEqual([
      expect.objectContaining({
        id: appointed.body.id,
        principal_id: RECIPIENT,
        principal_name: 'Rose Recipient',
        capability,
        version: 1,
        revoked: false,
      }),
    ]);
    const step = (name: string, version: number) =>
      j.post(
        `${ASSIGNMENTS}/${appointed.body.id}/${name}`,
        ceremony(listed, family, version),
      );
    expect(answer(await step('revocations', 1))).toEqual({
      status: 201,
      code: undefined,
    });
    expect((await j.desk()).body.assignments[0].revoked).toBe(true);
    expect(answer(await step('reinstatements', 2))).toEqual({
      status: 201,
      code: undefined,
    });
  });

  it('refuses the approver on themselves and the issuer who is not named', async () => {
    await nameApprover();
    const desk = (await j.desk().expect(200)).body;
    expect(answer(await appoint(desk, APPROVER))).toEqual({
      status: 403,
      code: 'CONDUCT.AUTHORITY.DENIED',
    });
    j.as(ADMIN);
    expect(answer(await appoint(desk, RECIPIENT))).toEqual({
      status: 403,
      code: 'APPROVER_NOT_NAMED',
    });
    expect(j.db.rows('conduct_safety_assignments')).toHaveLength(0);
  });

  it('refuses a sibling school: its person, and its school', async () => {
    await nameApprover();
    const desk = (await j.desk().expect(200)).body;
    expect((await appoint(desk, SIBLING_PERSON)).status).toBe(404);
    expect((await j.desk(undefined, SIBLING)).status).toBe(403);
    expect(j.db.rows('conduct_safety_assignments')).toHaveLength(0);
  });

  it('refuses a withdrawn nomination', async () => {
    const nomination = await nameApprover();
    const desk = (await j.desk().expect(200)).body;
    j.as(ADMIN);
    await j.withdraw(family, nomination).expect(201);
    j.as(APPROVER);
    expect((await appoint(desk, RECIPIENT)).status).toBe(403);
    expect((await j.desk()).status).toBe(403);
    expect(j.db.rows('conduct_safety_assignments')).toHaveLength(0);
  });
});
