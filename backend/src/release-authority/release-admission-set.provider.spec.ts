import { Test } from '@nestjs/testing';
import {
  ReleaseAdmissionSetModule,
  RELEASE_ADMISSION_SET,
} from './release-admission-set.provider';
import * as loader from './staging-boot-policy.loader';
import { PlatformInvitationGate } from '../identity/platform-administrator-invitations.controller';
import { EMPTY_FINANCE_RELEASE_ADMISSION } from '../finance-collection/applicability/finance-collection-release-admission.helper';

import { RelationshipReleaseGate } from '../identity/learner-relationships-release.guard';

describe('INV-AUTHZ-045 singleton startup provider', () => {
  afterEach(() => jest.restoreAllMocks());
  test('INV-AUTHZ-045 resolves once and injects the snapshot into a real invitation guard', async () => {
    const snapshot: loader.ReleaseAdmissionSet = {
      admitted: new Set(['BP-INVITATION-ISSUE-001']),
      cellOverrides: { 'BP-INVITATION-ISSUE-001': { '005': 'APPLIES' } },
      finance: EMPTY_FINANCE_RELEASE_ADMISSION,
    };
    const resolve = jest
      .spyOn(loader, 'resolveStagingReleaseAdmission')
      .mockReturnValue(snapshot);
    const module = await Test.createTestingModule({
      imports: [ReleaseAdmissionSetModule],
      providers: [PlatformInvitationGate],
    }).compile();
    try {
      expect(module.get(RELEASE_ADMISSION_SET)).toBe(snapshot);
      const guard = module.get(PlatformInvitationGate);
      expect(guard.canActivate()).toBe(true);
      resolve.mockReturnValue(loader.EMPTY_RELEASE_ADMISSION);
      expect(module.get(RELEASE_ADMISSION_SET)).toBe(snapshot);
      expect(resolve).toHaveBeenCalledTimes(1);
      expect(guard.canActivate()).toBe(true);
    } finally {
      await module.close();
    }
  });
  test('INV-AUTHZ-045 refuses Nest bootstrap when startup resolution fails', async () => {
    jest
      .spyOn(loader, 'resolveStagingReleaseAdmission')
      .mockImplementation(() => {
        throw new Error(
          'Staging release authority refused in restricted runtime',
        );
      });
    await expect(
      Test.createTestingModule({
        imports: [ReleaseAdmissionSetModule],
      }).compile(),
    ).rejects.toThrow(
      'Staging release authority refused in restricted runtime',
    );
  });
  test('INV-AUTHZ-045 injected relationship admission uses overrides but default remains denied', () => {
    const gate = new RelationshipReleaseGate({
      admitted: new Set(['BP-GUARDIAN-LINK-001']),
      cellOverrides: {
        'BP-GUARDIAN-LINK-001': { '005': 'APPLIES', '006': 'APPLIES' },
      },
      finance: EMPTY_FINANCE_RELEASE_ADMISSION,
    });
    expect(() => gate.any()).not.toThrow();
    expect(() => new RelationshipReleaseGate().any()).toThrow();
    expect(() => new PlatformInvitationGate().canActivate()).toThrow();
  });
});
