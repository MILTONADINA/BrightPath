import { Logger } from '@nestjs/common';
import { ApproverGrantsService } from './approver-grants.service';
import { NamedApproverService } from './named-approver.service';
import {
  ADMIN,
  END,
  FAMILY,
  FOREIGN,
  NOW,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  actor,
  input,
  world,
} from './approver-grants.spec-helper';

/** feature-30 FR-019..FR-028: each refusal has a test of its own. */
const checker = (w: ReturnType<typeof world>) =>
  new NamedApproverService(w.prisma, { user: { tenant_id: TENANT } });
const leave = (w: ReturnType<typeof world>, person: string) => {
  const at = w.db.user_roles.rows.findIndex((row) => row.user_id === person);
  w.db.user_roles.rows.splice(at, 1);
};

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

describe('nobody approves their own work (FR-028)', () => {
  it('refuses a named approver on work they authored, alone or with others', async () => {
    const w = world();
    w.nominated();
    for (const authors of [[PERSON], [OTHER, PERSON]])
      await expect(
        checker(w).requireNamedApproverForWork(SCHOOL, FAMILY, PERSON, authors),
      ).rejects.toMatchObject({ response: { code: 'APPROVER_OWN_WORK' } });
  });

  it('refuses own work when the identifiers differ only in letter case', async () => {
    const w = world();
    const id = 'abcdefab-0000-4000-8000-00000000000a';
    await expect(
      checker(w).requireNamedApproverForWork(SCHOOL, FAMILY, id, [
        id.toUpperCase(),
      ]),
    ).rejects.toMatchObject({ response: { code: 'APPROVER_OWN_WORK' } });
  });

  it('refuses work whose author is unknown', async () => {
    const w = world();
    w.nominated();
    for (const authors of [[], [''], [OTHER, '  ']])
      await expect(
        checker(w).requireNamedApproverForWork(SCHOOL, FAMILY, PERSON, authors),
      ).rejects.toMatchObject({
        response: { code: 'APPROVER_WORK_AUTHOR_UNKNOWN' },
      });
  });

  it("allows a named approver on another person's work and still refuses the unnamed", async () => {
    const w = world();
    w.nominated();
    await expect(
      checker(w).requireNamedApproverForWork(SCHOOL, FAMILY, PERSON, [OTHER]),
    ).resolves.toBeUndefined();
    await expect(
      checker(w).requireNamedApproverForWork(SCHOOL, FAMILY, ADMIN, [OTHER]),
    ).rejects.toMatchObject({ response: { code: 'APPROVER_NOT_NAMED' } });
  });
});

describe('a nomination confers nothing once the person leaves the school (FR-022)', () => {
  it.each([
    ['no membership', () => ({})],
    ['sibling school only', () => ({ organization_id: SIBLING })],
    ['another tenant only', () => ({ tenant_id: FOREIGN })],
  ])('refuses a named person with %s', async (label, moved) => {
    const w = world();
    w.nominated();
    const at = w.db.user_roles.rows.findIndex((row) => row.user_id === PERSON);
    if (label === 'no membership') w.db.user_roles.rows.splice(at, 1);
    else Object.assign(w.db.user_roles.rows[at], moved());
    expect(await checker(w).isNamedApprover(SCHOOL, FAMILY, PERSON)).toBe(
      false,
    );
  });
});

describe('a departed nominee leaves the school with nobody named (FR-027)', () => {
  const prompted = {
    response: {
      code: 'APPROVER_NOT_NAMED_YET',
      message:
        'No approver named yet. Invite a person and name them as an approver.',
      details: { prompt: 'INVITE_AND_NAME_APPROVER', family: FAMILY },
    },
  };

  it.each([
    ['has left the school', (w: ReturnType<typeof world>) => leave(w, PERSON)],
    [
      'is no longer active',
      (w: ReturnType<typeof world>) => {
        w.db.profiles.rows[1].status = 'suspended';
      },
    ],
  ])(
    'asks others to invite and name an approver when the only nominee %s',
    async (_label, depart) => {
      const w = world();
      w.nominated();
      depart(w);
      await expect(
        checker(w).requireNamedApprover(SCHOOL, FAMILY, OTHER),
      ).rejects.toMatchObject(prompted);
    },
  );

  it('answers the plain not-named code while another usable nominee remains', async () => {
    const w = world();
    w.nominated();
    w.nominated({ principal_id: ADMIN, granted_by: OTHER });
    leave(w, PERSON);
    expect(await checker(w).decision(SCHOOL, FAMILY, OTHER)).toBe(
      'APPROVER_NOT_NAMED',
    );
  });

  it('looks for usable nominees under the exact tenant and school', async () => {
    const w = world();
    w.nominated();
    leave(w, PERSON);
    w.db.user_roles.rows.push(
      { user_id: PERSON, tenant_id: TENANT, organization_id: SIBLING },
      { user_id: PERSON, tenant_id: FOREIGN, organization_id: SCHOOL },
    );
    expect(await checker(w).decision(SCHOOL, FAMILY, OTHER)).toBe(
      'APPROVER_NOT_NAMED_YET',
    );
  });

  it('keeps the plain refusal for the departed nominee themself while another is usable', async () => {
    const w = world();
    w.nominated();
    w.nominated({ principal_id: OTHER });
    leave(w, PERSON);
    expect(await checker(w).decision(SCHOOL, FAMILY, PERSON)).toBe(
      'APPROVER_NOT_NAMED',
    );
  });
});

describe('only a nomination row counts as a nomination (FR-026)', () => {
  it.each([
    ['a role-bearing grant', { role: 'platform_operator' }],
    ['a delegable grant', { delegable: true }],
    ['a superseded grant', { status: 'SUPERSEDED' }],
  ])('ignores %s that lists the family operation', async (_label, shape) => {
    const w = world();
    w.nominated(shape);
    expect(await checker(w).isNamedApprover(SCHOOL, FAMILY, PERSON)).toBe(
      false,
    );
  });

  it('refuses a check against an inactive school or a non-school organization', async () => {
    const w = world();
    w.nominated();
    const school = w.db.organizations.rows[0];
    school.is_active = false;
    expect(await checker(w).isNamedApprover(SCHOOL, FAMILY, PERSON)).toBe(
      false,
    );
    school.is_active = true;
    school.type = 'group';
    expect(await checker(w).isNamedApprover(SCHOOL, FAMILY, PERSON)).toBe(
      false,
    );
  });
});

describe('issue and withdrawal refusals (FR-021, FR-023, FR-025)', () => {
  const service = (w: ReturnType<typeof world>) =>
    new ApproverGrantsService(w.prisma);
  const refused = async (change: Parameters<typeof input>[0], code: string) => {
    const w = world();
    await expect(
      service(w).issue(actor(), input(change)),
    ).rejects.toMatchObject({ response: { code } });
    expect(w.db.access_grants.rows).toHaveLength(1);
    expect(w.db.access_grant_events.rows).toHaveLength(0);
    expect(w.db.audit_logs.rows).toHaveLength(0);
  };

  it.each([
    ['ends at its start', { effectiveTo: NOW }],
    ['has no real start', { effectiveFrom: new Date('invalid') }],
    ['has no real end', { effectiveTo: new Date('invalid') }],
  ])('refuses a window that %s with its own code', async (_label, change) => {
    await refused(change, 'APPROVER_WINDOW_INVALID');
  });

  it.each([
    ['blank', '   '],
    ['over 500 characters', 'x'.repeat(501)],
  ])('refuses a %s reason on issue and revoke', async (_label, reason) => {
    await refused({ reason }, 'APPROVER_REASON_REQUIRED');
    const w = world();
    const grant = w.nominated();
    await expect(
      service(w).revoke(actor(), {
        organizationId: SCHOOL,
        family: FAMILY,
        grantId: String(grant.id),
        intentId: 'intent-revoke-1',
        reason,
      }),
    ).rejects.toMatchObject({ response: { code: 'APPROVER_REASON_REQUIRED' } });
    expect(w.db.access_grant_revocations.rows).toHaveLength(0);
  });

  it('refuses a backdated start with its own code', async () => {
    await refused(
      { effectiveFrom: new Date('2026-12-22T09:59:59.000Z'), effectiveTo: END },
      'APPROVER_BACKDATE_REFUSED',
    );
  });

  it('a person who is not an administrator cannot withdraw a nomination', async () => {
    const w = world();
    const grant = w.nominated();
    await expect(
      service(w).revoke(actor(OTHER), {
        organizationId: SCHOOL,
        family: FAMILY,
        grantId: String(grant.id),
        intentId: 'intent-revoke-1',
        reason: 'Ended',
      }),
    ).rejects.toMatchObject({ response: { code: 'APPROVER_ISSUER_REQUIRED' } });
    expect(w.db.access_grant_revocations.rows).toHaveLength(0);
    expect(w.db.access_grant_events.rows).toHaveLength(0);
  });
});
