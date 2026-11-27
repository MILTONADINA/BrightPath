import { LmsOfflineClaimsService } from './lms-offline-claims.service';

jest.mock('../common/graph-lms-offline-experience-policy-helper', () => ({
  activationBlockers: jest.fn(() => ['pending']),
  registerCells: jest.fn(() => []),
  LMS_OFFLINE_OPERATIONS: ['release.lms.claims.read'],
}));
jest.mock('../common/graph-lms-offline-evidence-policy-helper', () => ({
  evaluateCapabilityClaim: jest.fn(() => ({
    verified: false,
    enabled: false,
    productionReady: false,
    blockers: ['pending'],
  })),
  evaluateJourneyMeasurement: jest.fn(() => ({
    verified: false,
    breachSignal: true,
    failures: ['budget'],
  })),
}));
jest.mock('./lms-offline-claims.helper', () => ({
  evidenceFacts: jest.fn(() => ({ journey: 'read', artifactHash: 'h' })),
}));
jest.mock('./lms-offline-experience.helper', () => ({
  deniedAudit: jest.fn(() => ({ action: 'denied' })),
  resourceNotFound: jest.fn(() =>
    Object.assign(new Error('missing'), { code: 'RESOURCE.NOT_FOUND' }),
  ),
}));

describe('LmsOfflineClaimsService', () => {
  const actor = { tenantId: 'tenant-1', actorId: 'actor-1' };
  const audit = { log: jest.fn() };
  const profile = {
    id: 'profile-1',
    enabledOperations: new Set(['release.lms.claims.read']),
    cohort: 'c',
    journeyThresholds: {},
  };

  it('denies a caller without the claims capability', async () => {
    const service = new LmsOfflineClaimsService(
      {} as never,
      audit as never,
      { has: jest.fn().mockResolvedValue(false) } as never,
      profile as never,
      { forProfile: jest.fn() } as never,
    );
    await expect(service.claims(actor, 'org-1')).rejects.toMatchObject({
      code: 'RESOURCE.NOT_FOUND',
    });
    expect(audit.log).toHaveBeenCalled();
  });

  it('returns claims and warns on a measured journey breach', async () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const prisma = {
      lms_measurement_evidence: {
        findMany: jest.fn().mockResolvedValue([{ id: 'e1' }]),
      },
    };
    const service = new LmsOfflineClaimsService(
      prisma as never,
      audit as never,
      { has: jest.fn().mockResolvedValue(true) } as never,
      profile as never,
      { forProfile: jest.fn().mockResolvedValue([]) } as never,
    );
    const body = await service.claims(actor, 'org-1');
    expect(body.profile_id).toBe('profile-1');
    expect(body.claims[0].blockers).toEqual(['pending']);
    expect(body.journeys[0]).toEqual({
      journey: 'read',
      verified: false,
      failures: ['budget'],
    });
    expect(prisma.lms_measurement_evidence.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { profile_id: 'profile-1' } }),
    );
    warn.mockRestore();
  });
});
