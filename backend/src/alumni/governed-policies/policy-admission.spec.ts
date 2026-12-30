/** Feature 45 DP-1..DP-3 and feature 47 CO-1..CO-3: the policy port binding. */
import * as holding from '../../auth/role-grants/school-capability-holding.helper';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { alumniPolicyPorts } from './governed-policy-approver.binding';
import { policyActorFrom } from './governed-policy-http.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const PERSON = '22222222-2222-4222-8222-222222222222';
const SCHOOL = '33333333-3333-4333-8333-333333333333';
const SIBLING = '44444444-4444-4444-8444-444444444444';
const FAMILIES = [
  ['alumni.directory_disclosure', 'alumni.directory_disclosure.propose'],
  ['alumni.cost_owner', 'alumni.cost_owner.request'],
] as const;

const actor = { tenantId: TENANT, organizationId: SCHOOL, userId: PERSON };

function ports(
  env: Record<string, string> = { NODE_ENV: 'test' },
  schools = [SCHOOL, SIBLING],
) {
  const named = { isNamedApprover: jest.fn().mockResolvedValue(false) };
  const prisma = {
    access_grants: {
      findMany: jest
        .fn()
        .mockResolvedValue(schools.map((id) => ({ organization_id: id }))),
    },
  };
  return {
    named,
    bound: alumniPolicyPorts(named, prisma as never, env),
  };
}

const holdsAt = (schools: string[], capability: string) =>
  jest
    .spyOn(holding, 'holdsCapability')
    .mockImplementation((_tenant, school, asked) =>
      Promise.resolve(asked === capability && schools.includes(school)),
    );

afterEach(() => jest.restoreAllMocks());

describe.each(FAMILIES)('%s', (family, capability) => {
  it('admits only its own operations outside a restricted runtime', async () => {
    const open = ports().bound;
    await expect(open.admitted(actor, `${family}.read`)).resolves.toBe(true);
    await expect(
      open.admitted(actor, 'alumni.event.feedback.grant.change'),
    ).resolves.toBe(false);
    await expect(
      open.admitted(actor, 'alumni.quiet_hours.propose'),
    ).resolves.toBe(true);
    await expect(
      ports({ NODE_ENV: 'production' }).bound.admitted(actor, `${family}.read`),
    ).resolves.toBe(false);
  });

  it('gives the one school where the capability is stored', async () => {
    holdsAt([SCHOOL], capability);
    const { bound } = ports();
    await expect(
      bound.actingOrganizationId(TENANT, PERSON, family),
    ).resolves.toBe(SCHOOL);
    await expect(bound.canPreparePolicy(actor, family)).resolves.toBe(true);
    await expect(
      bound.canPreparePolicy({ ...actor, organizationId: SIBLING }, family),
    ).resolves.toBe(false);
  });

  it('gives the named approver their school, and none for two schools or no grant', async () => {
    holdsAt([], capability);
    const { bound, named } = ports();
    await expect(
      bound.actingOrganizationId(TENANT, PERSON, family),
    ).resolves.toBeNull();
    named.isNamedApprover.mockImplementation((school: string) =>
      Promise.resolve(school === SIBLING),
    );
    await expect(
      bound.actingOrganizationId(TENANT, PERSON, family),
    ).resolves.toBe(SIBLING);
    named.isNamedApprover.mockResolvedValue(true);
    await expect(
      bound.actingOrganizationId(TENANT, PERSON, family),
    ).resolves.toBeNull();
  });

  it('treats a grant that needs a second factor as not held', async () => {
    jest
      .spyOn(holding, 'holdsCapability')
      .mockRejectedValue(
        new DomainException(ErrorCode.SECURITY_STEP_UP_REQUIRED, 'step up'),
      );
    const { bound } = ports();
    await expect(bound.canPreparePolicy(actor, family)).resolves.toBe(false);
    await expect(
      bound.actingOrganizationId(TENANT, PERSON, family),
    ).resolves.toBeNull();
  });

  it('refuses an impersonated request before any grant is read', async () => {
    const read = holdsAt([SCHOOL], capability);
    await expect(
      policyActorFrom(
        { user: { tenant_id: TENANT, sub: PERSON, actorSub: SIBLING } },
        ports().bound,
        family,
      ),
    ).rejects.toMatchObject({ status: 403 });
    expect(read).not.toHaveBeenCalled();
  });
});

it('J173 quiet hours has no preparer: only a school-named approver acts', async () => {
  const { bound, named } = ports();
  await expect(
    bound.actingOrganizationId(TENANT, PERSON, 'alumni.quiet_hours'),
  ).resolves.toBeNull();
  await expect(
    bound.canPreparePolicy(actor, 'alumni.quiet_hours'),
  ).resolves.toBe(false);
  named.isNamedApprover.mockImplementation((school: string) =>
    Promise.resolve(school === SCHOOL),
  );
  await expect(
    bound.actingOrganizationId(TENANT, PERSON, 'alumni.quiet_hours'),
  ).resolves.toBe(SCHOOL);
  await expect(
    bound.canPreparePolicy(actor, 'alumni.quiet_hours'),
  ).resolves.toBe(true);
  await expect(
    ports({ NODE_ENV: 'production' }).bound.admitted(
      actor,
      'alumni.quiet_hours.propose',
    ),
  ).resolves.toBe(false);
});
