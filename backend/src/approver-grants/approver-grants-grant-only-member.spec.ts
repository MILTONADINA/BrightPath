import { Logger } from '@nestjs/common';
import { assertNominee } from './approver-grants-store.helper';
import { NamedApproverService } from './named-approver.service';
import {
  NOW,
  OTHER,
  PERSON,
  SCHOOL,
  TENANT,
  actor,
  world,
} from './approver-grants.spec-helper';
import { approverOperation } from './approver-families';

/** feature-30 FR-022: membership of a person who holds only access grants. */
const FAMILY = 'tertiary_attendance_rule';
const CHECK = { family: FAMILY, at: NOW };

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

function grantOnly() {
  const w = world();
  w.db.user_roles.rows.splice(0);
  const roleGrant = w.seed({ principal_id: PERSON, role: 'teacher' });
  w.nominated({ operations: [approverOperation(FAMILY)] });
  const named = new NamedApproverService(w.prisma, {
    user: { tenant_id: TENANT },
  });
  return { w, roleGrant, named };
}

it('names a grant-only member for an attendance family until the role grant is revoked', async () => {
  const { w, roleGrant, named } = grantOnly();
  await expect(
    assertNominee(w.tx, actor(), SCHOOL, PERSON, CHECK),
  ).resolves.toBeUndefined();
  await expect(named.isNamedApprover(SCHOOL, FAMILY, PERSON)).resolves.toBe(
    true,
  );

  w.db.access_grant_revocations.rows.push({
    id: 'revocation-1',
    tenant_id: TENANT,
    grant_id: roleGrant.id,
  });
  await expect(named.isNamedApprover(SCHOOL, FAMILY, PERSON)).resolves.toBe(
    false,
  );
});

it('does not count a nomination as membership', async () => {
  const { w, roleGrant, named } = grantOnly();
  w.db.access_grants.rows.splice(w.db.access_grants.rows.indexOf(roleGrant), 1);
  await expect(
    assertNominee(w.tx, actor(), SCHOOL, PERSON, CHECK),
  ).rejects.toMatchObject({
    response: { code: 'APPROVER_PERSON_NOT_IN_SCHOOL' },
  });
  await expect(named.isNamedApprover(SCHOOL, FAMILY, PERSON)).resolves.toBe(
    false,
  );
});

it('keeps the role row requirement for every other family', async () => {
  const { w } = grantOnly();
  await expect(
    assertNominee(w.tx, actor(), SCHOOL, PERSON, {
      family: 'university.research_panels',
      at: NOW,
    }),
  ).rejects.toMatchObject({
    response: { code: 'APPROVER_PERSON_NOT_IN_SCHOOL' },
  });
  await expect(
    assertNominee(w.tx, actor(), SCHOOL, OTHER, CHECK),
  ).rejects.toMatchObject({
    response: { code: 'APPROVER_PERSON_NOT_IN_SCHOOL' },
  });
});
