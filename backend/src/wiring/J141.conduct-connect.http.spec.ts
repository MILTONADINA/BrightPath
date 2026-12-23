/**
 * J141 (feature 60 FR-022 to FR-024, feature 30 FR-090/FR-091): a grant-only
 * school administrator names a grant-only colleague through the naming route,
 * and the colleague issues, renews and withdraws a purpose grant through the
 * real routes and guards.
 */
import { ExecutionContext, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ConductAuthorityDeskController } from '../disciplinary/conduct/conduct-authority-desk.controller';
import { uid } from '../disciplinary/conduct/conduct-authority-db.spec-helper';
import {
  ADMIN,
  API,
  APPROVER,
  ceremony,
  ConductJourney,
  conductJourney,
  RECIPIENT,
  SCHOOL,
  SIBLING,
  SIBLING_PERSON,
} from './conduct-connect.spec-helper';

const FAMILY = 'conduct.purpose_grants';
const tomorrow = () => new Date(Date.now() + 86_400_000).toISOString();

describe('J141 name, then act: conduct purpose grants', () => {
  let j: ConductJourney;
  beforeEach(async () => {
    j = await conductJourney();
  });
  afterEach(() => j.app.close());

  const nameApprover = async () => {
    j.as(ADMIN);
    const named = await j.name(FAMILY, APPROVER);
    expect({ status: named.status, code: named.body.code }).toEqual({
      status: 201,
      code: undefined,
    });
    j.as(APPROVER);
    return named.body.id as string;
  };
  const issue = (desk: Parameters<typeof ceremony>[0], subject: string) =>
    j.post(`${API}/purpose-grants`, {
      ...ceremony(desk, FAMILY, 0),
      principal_id: subject,
      partition: 'witness',
      expires_at: tomorrow(),
    });
  const answer = (response: { status: number; body: { code?: string } }) => ({
    status: response.status,
    code: response.body.code,
  });

  it('issues, renews and withdraws from what the named approver reads', async () => {
    await nameApprover();
    const mine = await j.mine().expect(200);
    expect(mine.body.items).toEqual([
      expect.objectContaining({
        family: FAMILY,
        organization_id: SCHOOL,
        school_name: 'Hill School',
      }),
    ]);
    const desk = (await j.desk('rose').expect(200)).body;
    // Only staff of this school are offered.
    expect(desk.people).toEqual([
      { id: RECIPIENT, display_name: 'Rose Recipient' },
    ]);
    const issued = await issue(desk, RECIPIENT);
    expect(answer(issued)).toEqual({ status: 201, code: undefined });

    const listed = (await j.desk().expect(200)).body;
    expect(listed.purpose_grants).toEqual([
      expect.objectContaining({
        id: issued.body.id,
        principal_id: RECIPIENT,
        principal_name: 'Rose Recipient',
        partition: 'witness',
        version: 1,
        withdrawn: false,
      }),
    ]);
    const renewed = await j.post(
      `${API}/purpose-grants/${issued.body.id}/renewals`,
      { ...ceremony(listed, FAMILY, 1), expires_at: tomorrow() },
    );
    expect(answer(renewed)).toEqual({ status: 201, code: undefined });
    const withdrawn = await j.post(
      `${API}/purpose-grants/${renewed.body.id}/withdrawals`,
      ceremony(listed, FAMILY, 2),
    );
    expect(answer(withdrawn)).toEqual({ status: 201, code: undefined });
  });

  it('refuses the approver on their own access and the issuer who is not named', async () => {
    await nameApprover();
    const desk = (await j.desk().expect(200)).body;
    expect(answer(await issue(desk, APPROVER))).toEqual({
      status: 403,
      code: 'CONDUCT.AUTHORITY.DENIED',
    });
    j.as(ADMIN);
    expect(answer(await issue(desk, RECIPIENT))).toEqual({
      status: 403,
      code: 'APPROVER_NOT_NAMED',
    });
    expect(answer(await j.desk())).toEqual({
      status: 403,
      code: 'APPROVER_NOT_NAMED',
    });
    expect(answer(await j.name(FAMILY, ADMIN))).toEqual({
      status: 403,
      code: 'APPROVER_SELF_NAMING',
    });
    expect(j.db.rows('conduct_purpose_grants')).toHaveLength(0);
  });

  it('refuses a sibling school: its person, and its school', async () => {
    j.as(ADMIN);
    expect(answer(await j.name(FAMILY, SIBLING_PERSON))).toEqual({
      status: 403,
      code: 'APPROVER_PERSON_NOT_IN_SCHOOL',
    });
    await nameApprover();
    const desk = (await j.desk().expect(200)).body;
    expect((await issue(desk, SIBLING_PERSON)).status).toBe(404);
    expect(answer(await j.desk(undefined, SIBLING))).toEqual({
      status: 403,
      code: 'APPROVER_NOT_NAMED_YET',
    });
    expect(j.db.rows('conduct_purpose_grants')).toHaveLength(0);
  });

  it.each(['withdrawn', 'ended'])('refuses a %s nomination', async (ending) => {
    const nomination = await nameApprover();
    const desk = (await j.desk().expect(200)).body;
    if (ending === 'withdrawn') {
      j.as(ADMIN);
      await j.withdraw(FAMILY, nomination).expect(201);
      j.as(APPROVER);
    } else {
      const row = j.db
        .rows('access_grants')
        .find((grant) => grant.id === nomination);
      if (row) row.effective_to = new Date(Date.now() - 1000);
    }
    expect((await issue(desk, RECIPIENT)).status).toBe(403);
    expect((await j.desk()).status).toBe(403);
    expect((await j.mine().expect(200)).body.items).toEqual([]);
    expect(j.db.rows('conduct_purpose_grants')).toHaveLength(0);
  });

  it('refuses a person whose school role grant has ended', async () => {
    const row = j.db
      .rows('access_grants')
      .find((grant) => grant.principal_id === APPROVER);
    j.db.seed('access_grant_revocations', {
      id: uid(400),
      tenant_id: row?.tenant_id,
      organization_id: SCHOOL,
      grant_id: row?.id,
    });
    j.as(ADMIN);
    expect(answer(await j.name(FAMILY, APPROVER))).toEqual({
      status: 403,
      code: 'APPROVER_PERSON_NOT_IN_SCHOOL',
    });
  });
});

it('keeps the desk read behind the release fence of its ceremonies (FR-023)', () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  const handler: unknown = Reflect.get(
    ConductAuthorityDeskController.prototype,
    'read',
  );
  const context = Object.assign(Object.create(null) as ExecutionContext, {
    getHandler: () => handler,
    getClass: () => ConductAuthorityDeskController,
    switchToHttp: () => ({
      getRequest: () => ({ method: 'GET', headers: {} }),
    }),
  });
  const guard = new ReleaseAdmissionGuard(new Reflector());
  expect(() => guard.canActivate(context)).toThrow();
});
