import { Logger } from '@nestjs/common';
import { ApproverGrantsService } from './approver-grants.service';
import {
  endNominations,
  type NominationEnding,
} from './approver-grants-ending.helper';
import {
  activePerson,
  nominations,
  schoolMember,
} from './approver-grants-read.helper';
import { NamedApproverService } from './named-approver.service';
import {
  actor,
  ADMIN,
  FAMILY,
  input,
  NOW,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from './approver-grants.spec-helper';

/** feature-30 FR-034: one spelling per id, and no id means no answer. The ids
 * here carry hex letters so that capitals differ.
 */
type World = ReturnType<typeof world>;
const LETTERS = 'abcdefab-cdef-4abc-8def-abcdefabcdef';
const ADMIN_LETTERS = 'fedcbafe-dcba-4fed-8cba-fedcbafedcba';
const up = (id: string) => id.toUpperCase();

/** A world whose administrator and nominee ids contain letters. */
function lettered() {
  const w = world();
  for (const [from, to] of [
    [PERSON, LETTERS],
    [ADMIN, ADMIN_LETTERS],
  ]) {
    for (const row of w.db.profiles.rows) if (row.id === from) row.id = to;
    for (const row of w.db.user_roles.rows)
      if (row.user_id === from) row.user_id = to;
    for (const row of w.db.access_grants.rows)
      if (row.principal_id === from) row.principal_id = to;
  }
  return w;
}
const admin = () => actor(ADMIN_LETTERS);
const nominee = (over: Parameters<typeof input>[0] = {}) =>
  input({ personId: LETTERS, ...over });
const named = (w: World) =>
  w.db.access_grants.rows.filter((row) => row.role === null);
const issue = (w: World, over: Parameters<typeof input>[0] = {}) =>
  new ApproverGrantsService(w.prisma).issue(admin(), nominee(over));
const checker = (w: World, tenant: string = TENANT) =>
  new NamedApproverService(w.prisma, { user: { tenant_id: tenant } });
const absent: unknown[] = [undefined, null, '', 'school-a', 42];
/** Calls a method with a value its types would refuse, as a consumer bug would. */
const loose = (
  target: object,
  method: string,
  args: unknown[],
): Promise<unknown> => Reflect.apply(Reflect.get(target, method), target, args);
/** The check for a request whose session carries this tenant value. */
function checkerWithSessionTenant(w: World, value: unknown) {
  const request = { user: { tenant_id: TENANT } };
  Reflect.set(request.user, 'tenant_id', value);
  return new NamedApproverService(w.prisma, request);
}

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

describe('one spelling for every id (FR-034)', () => {
  it('writes no second nomination for the same person in capitals', async () => {
    const w = world();
    const made = lettered();
    w.db.access_grants.rows.length = 0;
    const first = await issue(made);
    await expect(issue(made, { personId: up(LETTERS) })).rejects.toMatchObject({
      response: { code: 'APPROVER_ALREADY_NAMED' },
    });
    expect(named(made)).toHaveLength(1);
    await new ApproverGrantsService(made.prisma).revoke(admin(), {
      organizationId: up(SCHOOL),
      family: FAMILY,
      grantId: up(first.id),
      intentId: 'intent-revoke-1',
      reason: 'Ended',
    });
    await expect(
      checker(made).isNamedApprover(SCHOOL, FAMILY, LETTERS),
    ).resolves.toBe(false);
  });

  it('refuses self-naming in capitals with its own code', async () => {
    const w = lettered();
    await expect(
      issue(w, { personId: up(ADMIN_LETTERS) }),
    ).rejects.toMatchObject({ response: { code: 'APPROVER_SELF_NAMING' } });
    expect(named(w).filter((row) => row.scope_kind === 'SCHOOL')).toHaveLength(
      0,
    );
  });

  it('answers a retry sent in capitals with the first nomination', async () => {
    const w = lettered();
    const sent = nominee({ intentId: LETTERS });
    const service = new ApproverGrantsService(w.prisma);
    const first = await service.issue(admin(), sent);
    const again = await service.issue(
      { ...admin(), principalId: up(ADMIN_LETTERS), tenantId: up(TENANT) },
      {
        ...sent,
        intentId: up(LETTERS),
        personId: up(LETTERS),
        organizationId: up(SCHOOL),
      },
    );
    expect(again.id).toBe(first.id);
    expect(named(w)).toHaveLength(1);
  });

  it('admits the named person whatever the case of the ids asked about', async () => {
    const w = lettered();
    await issue(w);
    await expect(
      checker(w, up(TENANT)).isNamedApprover(up(SCHOOL), FAMILY, up(LETTERS)),
    ).resolves.toBe(true);
  });
});

describe('an id that is no id refuses and widens nothing (FR-034)', () => {
  it.each(absent)(
    'the check never admits for a school of %p',
    async (school) => {
      const w = lettered();
      await issue(w, { organizationId: SCHOOL });
      const check = checker(w);
      await expect(
        loose(check, 'decision', [school, FAMILY, LETTERS]),
      ).resolves.toBe('APPROVER_NOT_NAMED');
      await expect(
        loose(check, 'requireNamedApprover', [school, FAMILY, LETTERS]),
      ).rejects.toMatchObject({ response: { code: 'APPROVER_NOT_NAMED' } });
      await expect(
        loose(check, 'requireNamedApproverForWork', [
          school,
          FAMILY,
          LETTERS,
          [ADMIN_LETTERS],
        ]),
      ).rejects.toMatchObject({ response: { code: 'APPROVER_NOT_NAMED' } });
    },
  );

  it.each(absent)(
    'the check never admits for a person or tenant of %p',
    async (value) => {
      const w = lettered();
      await issue(w);
      await expect(
        loose(checker(w), 'decision', [SCHOOL, FAMILY, value]),
      ).resolves.toBe('APPROVER_NOT_NAMED');
      await expect(
        checkerWithSessionTenant(w, value).isNamedApprover(
          SCHOOL,
          FAMILY,
          LETTERS,
        ),
      ).resolves.toBe(false);
    },
  );

  it.each(absent)(
    'naming and withdrawing refuse an id of %p and write nothing',
    async (value) => {
      const w = lettered();
      const service = new ApproverGrantsService(w.prisma);
      for (const change of [{ organizationId: value }, { personId: value }])
        await expect(
          loose(service, 'issue', [admin(), { ...nominee(), ...change }]),
        ).rejects.toMatchObject({
          response: { code: 'APPROVER_SCOPE_INVALID' },
        });
      await service.issue(admin(), nominee());
      const revocation = {
        organizationId: SCHOOL,
        family: FAMILY,
        grantId: named(w)[0].id,
        intentId: 'intent-revoke-1',
        reason: 'Ended',
      };
      for (const change of [{ organizationId: value }, { grantId: value }])
        await expect(
          loose(service, 'revoke', [admin(), { ...revocation, ...change }]),
        ).rejects.toMatchObject({
          response: { code: 'APPROVER_SCOPE_INVALID' },
        });
      expect(w.db.access_grant_revocations.rows).toHaveLength(0);
    },
  );

  const exitReason: NominationEnding['reason'] = 'EXIT_FENCE';
  const ending = (over: Record<string, unknown>) => ({
    tenantId: TENANT,
    personId: LETTERS,
    actorId: ADMIN_LETTERS,
    organizationId: SCHOOL,
    reason: exitReason,
    intent: (grant: { id: string }) => ({
      intentId: `exit-${grant.id}`,
      digest: 'digest',
    }),
    ...over,
  });

  it.each([
    ['an empty school', { organizationId: '' }],
    ['no school on an exit', { organizationId: undefined }],
    ['no person', { personId: undefined, reason: 'gdpr_erasure' }],
    ['no tenant', { tenantId: '' }],
    ['no actor', { actorId: undefined }],
  ])('an ending with %s refuses before any read', async (_label, over) => {
    const w = lettered();
    await issue(w);
    await issue(w, { organizationId: SCHOOL, family: 'quiz.policy' });
    w.db.access_grants.findMany.mockClear();
    await expect(
      loose({ endNominations }, 'endNominations', [w.tx, ending(over)]),
    ).rejects.toMatchObject({ response: { code: 'APPROVER_SCOPE_INVALID' } });
    expect(w.db.access_grants.findMany).not.toHaveBeenCalled();
    expect(w.db.access_grant_revocations.rows).toHaveLength(0);
  });

  it('a long withdrawn history stops neither the check nor a new naming (FR-036)', async () => {
    const w = lettered();
    for (let index = 0; index < 401; index++) {
      const id = `a-${String(index).padStart(3, '0')}`;
      w.nominated({ id, principal_id: LETTERS });
      w.db.access_grant_revocations.rows.push({
        id: `w-${index}`,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        grant_id: id,
      });
    }
    await expect(
      checker(w).isNamedApprover(SCHOOL, FAMILY, LETTERS),
    ).resolves.toBe(false);
    await issue(w);
    await expect(
      checker(w).isNamedApprover(SCHOOL, FAMILY, LETTERS),
    ).resolves.toBe(true);
  });

  it('the shared reads refuse an absent id instead of dropping the filter', async () => {
    const w = lettered();
    await issue(w);
    const read = (over: Record<string, unknown>) =>
      loose({ nominations }, 'nominations', [
        w.tx,
        {
          tenantId: TENANT,
          organizationId: SCHOOL,
          family: FAMILY,
          at: NOW,
          ...over,
        },
      ]);
    for (const change of [{ organizationId: undefined }, { tenantId: '' }])
      await expect(read(change)).rejects.toMatchObject({
        response: { code: 'APPROVER_SCOPE_INVALID' },
      });
    const lookups: [string, unknown[]][] = [
      ['activePerson', [w.tx, TENANT, undefined]],
      ['schoolMember', [w.tx, TENANT, SCHOOL, undefined]],
      ['schoolMember', [w.tx, TENANT, undefined, LETTERS]],
      ['schoolMember', [w.tx, TENANT, SIBLING, '']],
    ];
    for (const [method, args] of lookups)
      await expect(
        loose({ activePerson, schoolMember }, method, args),
      ).resolves.toBe(false);
  });
});
