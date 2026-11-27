import { ForbiddenException } from '@nestjs/common';
import { IDENTITY_CAPABILITY_GRANTS } from '../common/capabilities/identity.capabilities';
import {
  EMPTY_RELEASE_ADMISSION,
  resolveStagingReleaseAdmission,
} from '../release-authority/staging-boot-policy.loader';
import { STAGING_IDENTITY_CAPABILITY_GRANTS } from '../release-authority/staging-identity-grants.helper';
import { RelationshipReleaseGate } from './learner-relationships-release.guard';

/**
 * P3 matrix Q-09 / OWNER-GRANT-001 (delegated decision 2026-11-24):
 * feature 21 US-21.8 / US-21.9 relationship writes are granted on LOCAL
 * STAGING ONLY. Production grants stay empty; a restricted runtime never
 * carries the staging map.
 */
describe('Feature 21 Q-09 staging identity grants', () => {
  const staging = new RelationshipReleaseGate({
    ...EMPTY_RELEASE_ADMISSION,
    identityGrants: STAGING_IDENTITY_CAPABILITY_GRANTS,
  });
  const production = new RelationshipReleaseGate(EMPTY_RELEASE_ADMISSION);

  it('keeps the production grant map empty until OWNER-GRANT-001', () => {
    expect(Object.keys(IDENTITY_CAPABILITY_GRANTS)).toEqual([]);
    expect(EMPTY_RELEASE_ADMISSION.identityGrants).toEqual({});
  });

  it('refuses every relationship capability without a staging admission set', () => {
    for (const cap of [
      'relationship.guardian.write',
      'relationship.payer.write',
      'relationship.read',
    ] as const) {
      expect(() => production.capability(['admin'], cap)).toThrow(
        ForbiddenException,
      );
    }
    expect(() =>
      new RelationshipReleaseGate().capability(['admin'], 'relationship.read'),
    ).toThrow(ForbiddenException);
  });

  it('grants the school administrator guardian, payer and read on staging', () => {
    expect(() =>
      staging.capability(['admin'], 'relationship.guardian.write'),
    ).not.toThrow();
    expect(() =>
      staging.capability(['admin'], 'relationship.payer.write'),
    ).not.toThrow();
    expect(() =>
      staging.capability(['admin'], 'relationship.read'),
    ).not.toThrow();
  });

  it('never grants another purpose or another role on staging', () => {
    for (const cap of [
      'relationship.sponsor.write',
      'relationship.pickup.write',
      'relationship.emergency_contact.write',
      'relationship.communication.write',
    ] as const) {
      expect(() => staging.capability(['admin'], cap)).toThrow(
        ForbiddenException,
      );
    }
    for (const role of ['principal', 'teacher', 'finance', 'parent']) {
      expect(() =>
        staging.capability([role], 'relationship.guardian.write'),
      ).toThrow(ForbiddenException);
    }
  });

  it('a restricted runtime refuses a staging configuration instead of carrying its grants', () => {
    expect(() =>
      resolveStagingReleaseAdmission({
        NODE_ENV: 'production',
        RELEASE_PROFILE_MANIFEST_FILE: '/nonexistent',
      }),
    ).toThrow();
    expect(
      resolveStagingReleaseAdmission({ NODE_ENV: 'production' }).identityGrants,
    ).toEqual({});
  });
});
