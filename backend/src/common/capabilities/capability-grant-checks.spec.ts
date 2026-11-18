import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';

import {
  ALUMNI_CONTRIBUTION_CAPABILITY_LIST,
  alumniContributionCapabilityGranted,
} from './alumni-contribution.capabilities';
import {
  AlumniContributionCapabilityGuard,
  alumniContributionPrincipalGrantKeys,
} from './alumni-contribution-capability.guard';
import {
  assertAlumniProfileConsentCapability,
  assertAlumniSubjectSurfaceEnabled,
  hasAlumniProfileConsentCapability,
} from './alumni-profile-consent.capabilities';
import { assertCohortExportCapability } from './api-cohort-export.capabilities';
import {
  apiProviderObservabilityGrantRoles,
  holdsApiProviderObservabilityCapability,
} from './api-provider-observability.capabilities';
import { isAuthCeremoniesCapability } from './auth-ceremonies.capabilities';
import { isDurableProcessFilesIntakeGranted } from './durable-process-files-intake.capabilities';
import {
  DURABLE_PROCESS_RELEASE_COMMS_CAPABILITIES,
  holdsDurableProcessCapability,
} from './durable-process-release-comms.capabilities';
import {
  FEATURE96_CAPABILITIES,
  feature96RoleHasCapability,
} from './feature96.capabilities';
import { financeAdjustmentsCapabilitiesForRole } from './finance-adjustments.capabilities';
import {
  assertIdentityCapability,
  relationshipWriteCapability,
  rolesGrantIdentityCapability,
} from './identity.capabilities';
import { holdsOfflineRecoveryCapability } from './offline-recovery.capabilities';
import { hasProviderCustodyCapability } from './provider-custody.capabilities';
import { holdsTertiaryAttendanceCapability } from './tertiary-attendance.capabilities';

describe('capability grant checks (deny by default)', () => {
  it('alumni profile consent: denies by default, grants only via explicit grants', () => {
    const cap = 'alumni.profile_consent.history.read' as const;
    expect(hasAlumniProfileConsentCapability(['admin'], cap)).toBe(false);
    expect(hasAlumniProfileConsentCapability(undefined, cap)).toBe(false);
    const grants = { registrar: [cap] };
    expect(
      hasAlumniProfileConsentCapability(['x', 'registrar'], cap, grants),
    ).toBe(true);
    expect(() => assertAlumniProfileConsentCapability(['admin'], cap)).toThrow(
      ForbiddenException,
    );
    expect(() =>
      assertAlumniProfileConsentCapability(['registrar'], cap, grants),
    ).not.toThrow();
    expect(() => assertAlumniSubjectSurfaceEnabled()).toThrow(
      NotFoundException,
    );
    expect(() => assertAlumniSubjectSurfaceEnabled(true)).not.toThrow();
  });

  it('cohort export: asserts through explicit grants only', () => {
    expect(() =>
      assertCohortExportCapability(['admin'], 'cohort.export'),
    ).toThrow(ForbiddenException);
    expect(() =>
      assertCohortExportCapability(['ops'], 'cohort.export', {
        'cohort.export': ['ops'],
      }),
    ).not.toThrow();
  });

  it('api provider observability grants nobody until approved', () => {
    expect(apiProviderObservabilityGrantRoles('ops.signals.read')).toEqual([]);
    expect(
      apiProviderObservabilityGrantRoles('unknown' as 'ops.signals.read'),
    ).toEqual([]);
    expect(
      holdsApiProviderObservabilityCapability(
        ['platform_admin'],
        'ops.evidence.read',
      ),
    ).toBe(false);
  });

  it('auth ceremony capability vocabulary is closed', () => {
    expect(isAuthCeremoniesCapability('identity.link')).toBe(true);
    expect(isAuthCeremoniesCapability('identity.*')).toBe(false);
    expect(isAuthCeremoniesCapability(42)).toBe(false);
  });

  it('durable process grants are empty', () => {
    expect(isDurableProcessFilesIntakeGranted('file.reserve', ['admin'])).toBe(
      false,
    );
    expect(isDurableProcessFilesIntakeGranted('file.confirm', [])).toBe(false);
    for (const cap of Object.values(
      DURABLE_PROCESS_RELEASE_COMMS_CAPABILITIES,
    )) {
      expect(holdsDurableProcessCapability(cap, ['admin'])).toBe(false);
      expect(holdsDurableProcessCapability(cap, undefined)).toBe(false);
    }
  });

  it('feature 96 grants follow the explicit role table', () => {
    expect(
      feature96RoleHasCapability(
        'admin',
        FEATURE96_CAPABILITIES.LEARNER_BATCH_COMMIT,
      ),
    ).toBe(true);
    expect(
      feature96RoleHasCapability(
        'admin',
        FEATURE96_CAPABILITIES.INVITATION_REVOKE_ADMINISTRATOR,
      ),
    ).toBe(false);
    expect(
      feature96RoleHasCapability(
        'teacher',
        FEATURE96_CAPABILITIES.LEARNER_BATCH_READ,
      ),
    ).toBe(false);
  });

  it('finance adjustments read only own-property grants', () => {
    expect(financeAdjustmentsCapabilitiesForRole('bursar')).toEqual([]);
    expect(financeAdjustmentsCapabilitiesForRole('toString')).toEqual([]);
    expect(
      financeAdjustmentsCapabilitiesForRole('bursar', {
        bursar: ['finance.report.view'],
      }),
    ).toEqual(['finance.report.view']);
  });

  it('identity capabilities: purpose mapping and own-property grants', () => {
    expect(relationshipWriteCapability('guardian')).toBe(
      'relationship.guardian.write',
    );
    expect(rolesGrantIdentityCapability(['admin'], 'invitation.issue')).toBe(
      false,
    );
    expect(
      rolesGrantIdentityCapability(['constructor'], 'invitation.issue'),
    ).toBe(false);
    const grants = { registrar: ['invitation.issue' as const] };
    expect(
      rolesGrantIdentityCapability(['registrar'], 'invitation.issue', grants),
    ).toBe(true);
    expect(() =>
      assertIdentityCapability(['admin'], 'invitation.revoke'),
    ).toThrow(ForbiddenException);
    expect(() =>
      assertIdentityCapability(['registrar'], 'invitation.issue', grants),
    ).not.toThrow();
  });

  it('offline recovery: no roles, unknown roles and inherited keys are denied', () => {
    const cap = 'offline_recovery.admission.read' as const;
    expect(holdsOfflineRecoveryCapability(undefined, cap)).toBe(false);
    expect(holdsOfflineRecoveryCapability([], cap)).toBe(false);
    expect(holdsOfflineRecoveryCapability(['admin', 'toString'], cap)).toBe(
      false,
    );
    expect(holdsOfflineRecoveryCapability(['ops'], cap, { ops: [cap] })).toBe(
      true,
    );
  });

  it('provider custody grants only explicit roles', () => {
    expect(hasProviderCustodyCapability(['admin'], 'file.lifecycle.scan')).toBe(
      false,
    );
    expect(
      hasProviderCustodyCapability(['ops'], 'file.lifecycle.scan', {
        ops: ['file.lifecycle.scan'],
      }),
    ).toBe(true);
  });

  it('tertiary attendance grants nobody yet', () => {
    expect(holdsTertiaryAttendanceCapability(['admin'], 'anything')).toBe(
      false,
    );
  });

  describe('AlumniContributionCapabilityGuard', () => {
    const ctx = {
      getHandler: () => () => undefined,
      getClass: () => class {},
      switchToHttp: () => ({ getRequest: () => ({ user: { id: 'u' } }) }),
    } as unknown as ExecutionContext;
    const guardFor = (capability: string | undefined) => {
      const reflector = new Reflector();
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(capability);
      return new AlumniContributionCapabilityGuard(reflector);
    };

    it('the principal carries no grant keys yet', () => {
      expect(alumniContributionPrincipalGrantKeys({})).toBeUndefined();
      expect(
        alumniContributionCapabilityGranted(
          ALUMNI_CONTRIBUTION_CAPABILITY_LIST[0],
          ['k'],
        ),
      ).toBe(false);
      expect(
        alumniContributionCapabilityGranted('not.a.capability', ['k']),
      ).toBe(false);
    });

    it.each([[undefined], [ALUMNI_CONTRIBUTION_CAPABILITY_LIST[0]]])(
      'denies capability %p with a domain error',
      (capability) => {
        expect(() => guardFor(capability).canActivate(ctx)).toThrow(
          /alumni contribution operation capability is not granted/,
        );
      },
    );
  });
});
