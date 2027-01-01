import { TertiaryAdmissionReadController } from './tertiary-admission-read.controller';
import { TertiaryAdmissionController } from './tertiary-admission.controller';
import { TertiaryAwardController } from './tertiary-award.controller';
import { TertiaryCeremonyController } from './tertiary-ceremony.controller';
import { TertiaryCertificateVerificationController } from './tertiary-certificate-verification.controller';
import { TertiaryCertificateController } from './tertiary-certificate.controller';
import { TertiaryDeferralController } from './tertiary-deferral.controller';
import { TertiaryEnrolmentController } from './tertiary-enrolment.controller';
import { TertiaryEquivalencyController } from './tertiary-equivalency.controller';
import { TertiaryGraduationReadController } from './tertiary-graduation-read.controller';
import { TertiaryInvitationController } from './tertiary-invitation.controller';
import { TertiaryPolicyController } from './tertiary-policy.controller';
import { TertiaryProgrammeController } from './tertiary-programme.controller';
import { TertiaryProgressionReadController } from './tertiary-progression-read.controller';
import { TertiaryProgressionController } from './tertiary-progression.controller';
import { TertiaryWaitlistController } from './tertiary-waitlist.controller';
import { ACTOR, SCHOOL, SIBLING_SCHOOL, TENANT } from './tertiary.spec-helper';

/**
 * Every tertiary controller derives the actor from the authenticated request
 * (JWT tenant + subject + the guard's school scope), never from the body or
 * query, and returns exactly what its service answers.
 */
type Calls = Array<{ method: string; args: unknown[] }>;

function serviceStub(calls: Calls, result: unknown) {
  return new Proxy(
    {},
    {
      get:
        (_t, method: string) =>
        (...args: unknown[]) => {
          calls.push({ method, args });
          return result;
        },
    },
  );
}

const scope = { tenantWide: false, organizationIds: [SCHOOL] };
const req = {
  user: { sub: ACTOR, tenant_id: TENANT },
  organizationScope: scope,
  roleRows: [],
};
const expectedActor = {
  tenantId: TENANT,
  actorId: ACTOR,
  scope,
  secondFactorVerified: false,
};
const body = {
  organization_id: SCHOOL,
  tenant_id: 'client-supplied-tenant',
  actor_id: 'client-supplied-actor',
};

const CONTROLLERS: Array<[string, new (...a: never[]) => object, number]> = [
  ['admission-read', TertiaryAdmissionReadController, 1],
  ['admission', TertiaryAdmissionController, 3],
  ['award', TertiaryAwardController, 2],
  ['ceremony', TertiaryCeremonyController, 4],
  ['certificate', TertiaryCertificateController, 2],
  ['deferral', TertiaryDeferralController, 3],
  ['enrolment', TertiaryEnrolmentController, 2],
  ['equivalency', TertiaryEquivalencyController, 1],
  ['graduation-read', TertiaryGraduationReadController, 1],
  ['invitation', TertiaryInvitationController, 3],
  ['policy', TertiaryPolicyController, 1],
  ['programme', TertiaryProgrammeController, 1],
  ['progression-read', TertiaryProgressionReadController, 1],
  ['progression', TertiaryProgressionController, 2],
  ['waitlist', TertiaryWaitlistController, 3],
];

function methodsOf(ctrl: object): string[] {
  return Object.getOwnPropertyNames(Object.getPrototypeOf(ctrl)).filter(
    (m) => m !== 'constructor',
  );
}

describe('tertiary controllers delegate with the request-derived actor', () => {
  it.each(CONTROLLERS)('%s', (_name, Ctrl, deps) => {
    const calls: Calls = [];
    const sentinel = { answered: true };
    const services = Array.from({ length: deps }, () =>
      serviceStub(calls, sentinel),
    );
    const ctrl = new Ctrl(...(services as never[])) as Record<
      string,
      (...a: unknown[]) => unknown
    >;
    const methods = methodsOf(ctrl);
    expect(methods.length).toBeGreaterThan(0);
    // The one-person publish routes refuse; their own specs prove it.
    for (const m of methods.filter(
      (name) => name !== 'publish' || !/^(policy|programme)$/.test(_name),
    )) {
      calls.length = 0;
      const out = ctrl[m](req, 'id-1', 'id-2', body);
      expect(out).toBe(sentinel);
      expect(calls).toHaveLength(1);
      expect(calls[0].args[0]).toEqual(expectedActor);
    }
  });

  it('rejects a request without an authenticated tenant', () => {
    const calls: Calls = [];
    const ctrl = new TertiaryPolicyController(serviceStub(calls, 1) as never);
    expect(() =>
      ctrl.list({ user: { sub: ACTOR } } as never, body as never),
    ).toThrow();
    expect(calls).toHaveLength(0);
  });

  it('an absent guard scope grants no school', () => {
    const calls: Calls = [];
    const ctrl = new TertiaryPolicyController(serviceStub(calls, 1) as never);
    ctrl.list(
      { user: { sub: ACTOR, tenant_id: TENANT } } as never,
      body as never,
    );
    expect(calls[0].args[0]).toEqual({
      tenantId: TENANT,
      actorId: ACTOR,
      secondFactorVerified: false,
      scope: { tenantWide: false, organizationIds: [] },
    });
  });

  it('progression decide and discontinue pass their own outcome sets', () => {
    const calls: Calls = [];
    const ctrl = new TertiaryProgressionController(
      serviceStub(calls, 1) as never,
      serviceStub(calls, 1) as never,
    );
    ctrl.decide(req as never, body as never);
    ctrl.discontinue(req as never, body as never);
    expect(calls[0].args[2]).toEqual(['STANDING', 'PROBATION']);
    expect(calls[1].args[2]).toEqual(['DISCONTINUATION']);
  });

  it('invitation withdraw and decline close with distinct states', () => {
    const calls: Calls = [];
    const s = () => serviceStub(calls, 1) as never;
    const ctrl = new TertiaryInvitationController(s(), s(), s());
    ctrl.withdraw(req as never, 'inv', body as never);
    ctrl.decline(req as never, 'inv', body as never);
    expect(calls.map((c) => c.args[3])).toEqual(['WITHDRAWN', 'DECLINED']);
  });

  it('progression reads compute visibility from the role rows of that school only', () => {
    const calls: Calls = [];
    const ctrl = new TertiaryProgressionReadController(
      serviceStub(calls, 1) as never,
    );
    const withRows = {
      ...req,
      roleRows: [{ role: 'principal', organization_id: SIBLING_SCHOOL }],
    };
    ctrl.decisions(withRows as never, body as never);
    ctrl.deferrals(withRows as never, body as never);
    expect(calls[0].args[2]).toEqual({ decide: false, discontinue: false });
    expect(calls[1].args[2]).toEqual({ decide: false, read_reason: false });
  });

  it('public certificate verification passes query tenant, school and hash', () => {
    const calls: Calls = [];
    const ctrl = new TertiaryCertificateVerificationController(
      serviceStub(calls, 'valid') as never,
    );
    expect(
      ctrl.verify('hash-1', {
        tenant_id: TENANT,
        organization_id: SCHOOL,
      } as never),
    ).toBe('valid');
    expect(calls[0].args).toEqual([TENANT, SCHOOL, 'hash-1']);
  });
});
