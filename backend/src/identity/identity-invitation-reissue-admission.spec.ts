import { ForbiddenException } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { DomainException } from '../common/errors/domain.exception';
import {
  grantPrisma,
  grantStoreFake,
  ADMIN,
  SCHOOL_A,
  SCHOOL_A2,
  TENANT_A,
} from '../auth/role-grants/role-grants.spec-helper';
import * as requestGrants from '../auth/role-grants/request-school-capability-grants.helper';
import type { SchoolCapabilityGrant } from '../auth/role-grants/school-capability-grants.helper';
import { EMPTY_RELEASE_ADMISSION } from '../release-authority/staging-boot-policy.loader';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import {
  GLOBAL_CRITERIA,
  IDENTITY_REQUIREMENT_APPLICABILITY,
  immutableSet,
  type IdentityRequirementId,
} from './identity-requirement-gate';
import {
  InvitationReissueCapabilityGuard,
  InvitationReissueGate,
} from './identity-invitation-gates.guard';
import { RecoveryAssistGate } from './identity-recovery-assist.gate';

const REQUIREMENT = 'BP-INVITATION-REISSUE-001';
const resolvedCells = Object.fromEntries(
  GLOBAL_CRITERIA.map((criterion) => [criterion, 'APPLIES' as const]),
);

describe('INV-AUTHZ-154 recovery-assist release gate', () => {
  const requirement = 'BP-IDENTITY-RECOVERY-ASSIST-001';

  it('refuses without a release admission', () => {
    expect(() => new RecoveryAssistGate().canActivate()).toThrow(
      DomainException,
    );
  });

  it('refuses pending cells even when the exact requirement is admitted', () => {
    const gate = new RecoveryAssistGate({
      ...EMPTY_RELEASE_ADMISSION,
      admitted: immutableSet([requirement]),
    });
    expect(() => gate.canActivate()).toThrow(DomainException);
  });

  it('admits the exact requirement only with every cell resolved', () => {
    const gate = new RecoveryAssistGate({
      ...EMPTY_RELEASE_ADMISSION,
      admitted: immutableSet([requirement]),
      cellOverrides: { [requirement]: resolvedCells },
    });
    expect(gate.canActivate()).toBe(true);
  });
});

// INV-SEC-221: the non-list-A reissue has independent release admission, while
// its authorization still requires BOTH original capabilities at the same school.
describe('BP-INVITATION-REISSUE-001 independent release admission', () => {
  it('has its own catalogue requirement and acceptance id, never row 12', () => {
    const entry = RELEASE_CATALOGUE_ENTRIES.find(
      (e) => e.catalogue_operation_id === 'identity.invitation.reissue',
    );
    expect(entry?.requirement_id).toBe(REQUIREMENT);
    expect(entry?.acceptance_ids).toEqual(['BP-INVITATION-REISSUE-AC-001']);
    expect(IDENTITY_REQUIREMENT_APPLICABILITY[REQUIREMENT].position).toBe(
      'NOT_LISTED_DISABLED',
    );
  });

  it('ships disabled without a signed admission', () => {
    expect(() => new InvitationReissueGate().canActivate()).toThrow(
      DomainException,
    );
  });

  it.each<IdentityRequirementId>([
    'BP-INVITATION-ISSUE-001',
    'BP-IDENTITY-RECOVERY-ASSIST-001',
  ])(
    'admitting %s with resolved reissue cells does not enable reissue',
    (id) => {
      const gate = new InvitationReissueGate({
        ...EMPTY_RELEASE_ADMISSION,
        admitted: immutableSet([id]),
        cellOverrides: { [REQUIREMENT]: resolvedCells, [id]: resolvedCells },
      });
      expect(() => gate.canActivate()).toThrow(DomainException);
    },
  );

  it('admission of the exact requirement still refuses pending cells', () => {
    const gate = new InvitationReissueGate({
      ...EMPTY_RELEASE_ADMISSION,
      admitted: immutableSet([REQUIREMENT]),
    });
    expect(() => gate.canActivate()).toThrow(DomainException);
  });

  it('admits only the exact requirement with every applicability cell resolved', () => {
    const gate = new InvitationReissueGate({
      ...EMPTY_RELEASE_ADMISSION,
      admitted: immutableSet([REQUIREMENT]),
      cellOverrides: { [REQUIREMENT]: resolvedCells },
    });
    expect(gate.canActivate()).toBe(true);
  });
});

describe('INV-SEC-221 reissue capability retains issue AND revoke', () => {
  afterEach(() => jest.restoreAllMocks());

  const issue = (organizationId: string): SchoolCapabilityGrant => ({
    organizationId,
    role: 'school_administrator',
    capability: 'BP-INVITATION-ISSUE-001',
  });
  const revoke = (organizationId: string): SchoolCapabilityGrant => ({
    organizationId,
    role: 'school_administrator',
    capability: 'BP-INVITATION-REVOKE-001',
  });

  async function run(grants: SchoolCapabilityGrant[], schools = [SCHOOL_A]) {
    const read = jest
      .spyOn(requestGrants, 'requestSchoolCapabilityGrants')
      .mockResolvedValue(grants);
    const guard = new InvitationReissueCapabilityGuard(
      grantPrisma(grantStoreFake()),
    );
    const req = {
      user: { sub: ADMIN, tenant_id: TENANT_A },
      organizationScope: { tenantWide: false, organizationIds: schools },
    };
    try {
      await guard.canActivate(new ExecutionContextHost([req]));
      return req.organizationScope;
    } finally {
      expect(read).toHaveBeenCalledWith(expect.anything(), req, {
        tenantId: TENANT_A,
        principalId: ADMIN,
        capabilities: ['BP-INVITATION-ISSUE-001', 'BP-INVITATION-REVOKE-001'],
      });
    }
  }

  it.each([
    ['neither capability', []],
    ['issue only', [issue(SCHOOL_A)]],
    ['revoke only', [revoke(SCHOOL_A)]],
    ['different schools', [issue(SCHOOL_A), revoke(SCHOOL_A2)]],
    ['both outside the reissue scope', [issue(SCHOOL_A2), revoke(SCHOOL_A2)]],
  ] as const)('refuses %s', async (_name, grants) => {
    await expect(run([...grants])).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('narrows the reissue scope to schools holding both original capabilities', async () => {
    await expect(
      run(
        [issue(SCHOOL_A), revoke(SCHOOL_A), issue(SCHOOL_A2)],
        [SCHOOL_A, SCHOOL_A2],
      ),
    ).resolves.toEqual({ tenantWide: false, organizationIds: [SCHOOL_A] });
  });
});
