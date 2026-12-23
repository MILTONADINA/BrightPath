/**
 * INV-AUTHZ-190: one runtime admission term for every controller- or
 * helper-level release gate. In a release-restricted runtime the ADR-007
 * decision for the request's own route decides; a staging admission set or a
 * static flag neither enables nor vetoes. Elsewhere the legacy term is
 * unchanged. Register cells stay a separate deny-only term.
 *
 * (a) restricted + manifest names this route -> admitted (admission term);
 * (b) restricted + no or another route's decision -> the existing refusal;
 * (c) development/test (the staging boot-policy schema) -> the staging set and
 *     the static flags are honoured exactly as before.
 */
import { NotFoundException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import * as identityGate from '../identity/identity-requirement-gate';
import {
  InvitationIssueGate,
  InvitationRevokeGate,
} from '../identity/identity-invitation-gates.guard';
import { PlatformInvitationGate } from '../identity/platform-administrator-invitations.controller';
import { LocalePolicyAdmissionGuard } from '../locale-policy/locale-policy-admission.guard';
import * as localeCatalogue from '../locale-policy/locale-policy-operations.catalogue';
import { EMPTY_FINANCE_RELEASE_ADMISSION } from '../finance-collection/applicability/finance-collection-release-admission.helper';
import {
  EMPTY_RELEASE_ADMISSION,
  type ReleaseAdmissionSet,
} from './staging-boot-policy.loader';
import { RELEASE_AUTHORITY_ADMISSION } from './release-authority-gate.helper';
import {
  manifestAdmitsRoute,
  releaseTermAdmits,
} from './runtime-operation-admission.helper';

const PLATFORM = '/api/v1/platform/tenants/:tenantId/administrator-invitations';
const ISSUE = '/api/v1/identity/invitations';
const REVOKE = '/api/v1/identity/invitations/:id/revoke';
const LEVEL = '/api/v1/academic/level-structures';

/** A request ReleaseAdmissionGuard admitted for `admitted` (null: no decision). */
function request(
  route: string,
  admitted: string | null,
): Record<string | symbol, unknown> {
  return {
    method: 'POST',
    route: { path: route },
    ...(admitted === null
      ? {}
      : {
          [RELEASE_AUTHORITY_ADMISSION]: {
            target_key: 'test-target',
            manifest_digest: null,
            generation: 1n,
            operation_id: `backend:POST ${admitted}`,
            stream_bound: null,
          },
        }),
  };
}

function http(req: Record<string | symbol, unknown>): ExecutionContext {
  const getRequest = jest.fn(() => req);
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest }),
  } as unknown as ExecutionContext;
}

/** A staging admission set that names the invitation row and settles its cell. */
const STAGING_ADMITS_ISSUE: ReleaseAdmissionSet = {
  ...EMPTY_RELEASE_ADMISSION,
  admitted: identityGate.immutableSet(['BP-INVITATION-ISSUE-001'] as const),
  cellOverrides: { 'BP-INVITATION-ISSUE-001': { '005': 'APPLIES' } },
  finance: EMPTY_FINANCE_RELEASE_ADMISSION,
};

function refusal(run: () => unknown): string | null {
  try {
    run();
    return null;
  } catch (error) {
    if (error instanceof DomainException) return error.code;
    if (error instanceof NotFoundException)
      return (error.getResponse() as { code: string }).code;
    throw error;
  }
}

const saved = process.env;
const restricted = () => {
  process.env = { ...saved, NODE_ENV: 'production' };
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
};
const development = () => {
  process.env = { ...saved, NODE_ENV: 'test' };
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
};
afterEach(() => {
  process.env = saved;
  jest.restoreAllMocks();
});

describe('INV-AUTHZ-190 manifestAdmitsRoute / releaseTermAdmits', () => {
  it('admits only the decision that names this exact route', () => {
    expect(manifestAdmitsRoute(undefined)).toBe(false);
    expect(manifestAdmitsRoute(request(ISSUE, null))).toBe(false);
    expect(manifestAdmitsRoute(request(ISSUE, REVOKE))).toBe(false);
    expect(manifestAdmitsRoute({ ...request(ISSUE, ISSUE), route: {} })).toBe(
      false,
    );
    expect(manifestAdmitsRoute(request(ISSUE, ISSUE))).toBe(true);
  });

  it('restricted: the manifest decides and a static list neither enables nor vetoes', () => {
    const env = { NODE_ENV: 'production' };
    const legacyYes = jest.fn(() => true);
    const legacyNo = jest.fn(() => false);
    expect(releaseTermAdmits(http(request(ISSUE, null)), legacyYes, env)).toBe(
      false,
    );
    expect(releaseTermAdmits(undefined, legacyYes, env)).toBe(false);
    expect(releaseTermAdmits(http(request(ISSUE, ISSUE)), legacyNo, env)).toBe(
      true,
    );
    expect(legacyYes).not.toHaveBeenCalled();
    expect(legacyNo).not.toHaveBeenCalled();
    for (const deployed of [
      { NODE_ENV: 'test', VERCEL: '1' },
      { NODE_ENV: 'development', VERCEL_ENV: 'preview' },
    ])
      expect(
        releaseTermAdmits(http(request(ISSUE, null)), legacyYes, deployed),
      ).toBe(false);
  });

  it('development/test: the legacy term alone; the request is not read', () => {
    const context = http(request(ISSUE, ISSUE));
    expect(releaseTermAdmits(context, () => false, { NODE_ENV: 'test' })).toBe(
      false,
    );
    expect(
      releaseTermAdmits(context, () => true, { NODE_ENV: 'development' }),
    ).toBe(true);
    expect(context.switchToHttp().getRequest).not.toHaveBeenCalled();
  });
});

describe('INV-AUTHZ-190 feature-21 invitation gates', () => {
  const gates: [
    string,
    () => { canActivate(c: ExecutionContext): boolean },
    string,
  ][] = [
    ['PlatformInvitationGate', () => new PlatformInvitationGate(), PLATFORM],
    ['InvitationIssueGate', () => new InvitationIssueGate(), ISSUE],
    ['InvitationRevokeGate', () => new InvitationRevokeGate(), REVOKE],
  ];

  it.each(gates)(
    '(a) %s: restricted, manifest names the route -> the requirement is admitted, with no cell override',
    (_name, make, route) => {
      restricted();
      const seen = jest.spyOn(identityGate, 'assertRequirementAdmitted');
      // Register cell 005 of BP-INVITATION-ISSUE-001 is APPLIES since the
      // owner's signed receipt OWNER-CELLS-FIRST-SCHOOL-20261218: the cell term
      // (unchanged, deny-only) now passes and the decision admits.
      expect(
        refusal(() => make().canActivate(http(request(route, route)))),
      ).toBeNull();
      expect(seen).toHaveBeenCalledTimes(1);
      const [requirement, admitted, overrides] = seen.mock.calls[0];
      expect(requirement).toBe('BP-INVITATION-ISSUE-001');
      expect([...admitted]).toEqual(['BP-INVITATION-ISSUE-001']);
      expect(overrides).toEqual({});
      // With only the admission term evaluated, the gate admits.
      seen.mockImplementation((id, set) => {
        if (!set?.has(id)) throw identityGate.operationDisabled();
      });
      expect(make().canActivate(http(request(route, route)))).toBe(true);
    },
  );

  it.each(gates)(
    '(b) %s: restricted, no decision or another route -> 404 RELEASE.OPERATION.DISABLED, even with the admission term isolated',
    (_name, make, route) => {
      restricted();
      jest
        .spyOn(identityGate, 'assertRequirementAdmitted')
        .mockImplementation((id, set) => {
          if (!set?.has(id)) throw identityGate.operationDisabled();
        });
      for (const req of [request(route, null), request(route, LEVEL)])
        expect(refusal(() => make().canActivate(http(req)))).toBe(
          ErrorCode.RELEASE_OPERATION_DISABLED,
        );
    },
  );

  it('(b) restricted: a staging admission set never enables the platform invitation', () => {
    restricted();
    const gate = new PlatformInvitationGate(STAGING_ADMITS_ISSUE);
    expect(refusal(() => gate.canActivate(http(request(PLATFORM, null))))).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
    // Nor do its signed cell overrides apply there: the cell term receives none.
    // (Cell 005 is APPLIES in the register since the owner receipt
    // OWNER-CELLS-FIRST-SCHOOL-20261218, so the decision alone now admits.)
    const seen = jest.spyOn(identityGate, 'assertRequirementAdmitted');
    expect(
      refusal(() => gate.canActivate(http(request(PLATFORM, PLATFORM)))),
    ).toBeNull();
    expect(seen).toHaveBeenCalledTimes(1);
    expect(seen.mock.calls[0][2]).toEqual({});
  });

  it.each(gates)(
    '(c) %s: development/test honours the staging admission set and its overrides, ignoring the request',
    (_name, make, route) => {
      development();
      expect(
        refusal(() => make().canActivate(http(request(route, route)))),
      ).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    },
  );

  it('(c) development/test: a staging set that admits the row (cell settled) admits all three gates', () => {
    development();
    const context = http(request(ISSUE, null));
    expect(
      new PlatformInvitationGate(STAGING_ADMITS_ISSUE).canActivate(context),
    ).toBe(true);
    expect(
      new InvitationIssueGate(STAGING_ADMITS_ISSUE).canActivate(context),
    ).toBe(true);
    expect(
      new InvitationRevokeGate(STAGING_ADMITS_ISSUE).canActivate(context),
    ).toBe(true);
    expect(context.switchToHttp().getRequest).not.toHaveBeenCalled();
  });
});

describe('INV-AUTHZ-190 feature-24 LocalePolicyAdmissionGuard', () => {
  const guard = () =>
    new LocalePolicyAdmissionGuard({
      getAllAndOverride: () => 'LOCALE_LEVEL_STRUCTURE_CREATE',
    } as unknown as Reflector);

  it('(a) restricted, manifest names the route -> admitted once the register term passes; refused by its PENDING cells today', () => {
    restricted();
    // BP-ACADEMIC-LEVEL-001 has no PENDING cell since the owner receipt
    // OWNER-CELLS-FIRST-SCHOOL-20261218: the level-structure create is admitted.
    expect(
      refusal(() => guard().canActivate(http(request(LEVEL, LEVEL)))),
    ).toBeNull();
    // BP-ACADEMIC-SUBJECT-001 still has PENDING 005..006: refused by its cells.
    const SUBJECT = '/api/v1/academic/subject-versions';
    const subject = () =>
      new LocalePolicyAdmissionGuard({
        getAllAndOverride: () => 'LOCALE_SUBJECT_CREATE',
      } as unknown as Reflector);
    expect(
      refusal(() => subject().canActivate(http(request(SUBJECT, SUBJECT)))),
    ).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    jest.spyOn(localeCatalogue, 'requirementActivatable').mockReturnValue(true);
    expect(subject().canActivate(http(request(SUBJECT, SUBJECT)))).toBe(true);
    expect(guard().canActivate(http(request(LEVEL, LEVEL)))).toBe(true);
  });

  it('(b) restricted, no decision or another route -> 404 RELEASE.OPERATION.DISABLED', () => {
    restricted();
    jest.spyOn(localeCatalogue, 'requirementActivatable').mockReturnValue(true);
    for (const req of [request(LEVEL, null), request(LEVEL, ISSUE)])
      expect(refusal(() => guard().canActivate(http(req)))).toBe(
        ErrorCode.RELEASE_OPERATION_DISABLED,
      );
  });

  it('(c) development/test: the request is not read; ADM-1 admits a row with no PENDING cell and the register term still refuses one with', () => {
    development();
    const context = http(request(LEVEL, null));
    expect(guard().canActivate(context)).toBe(true);
    const subject = new LocalePolicyAdmissionGuard({
      getAllAndOverride: () => 'LOCALE_SUBJECT_CREATE',
    } as unknown as Reflector);
    expect(refusal(() => subject.canActivate(context))).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
    expect(context.switchToHttp().getRequest).not.toHaveBeenCalled();
  });
});
