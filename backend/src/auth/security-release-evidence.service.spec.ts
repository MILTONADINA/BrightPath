jest.mock('./security-keys-supply-chain.helper', () => ({
  ...jest.requireActual('./security-keys-supply-chain.helper'),
  requireCapability: jest.fn(),
}));

import { DomainException } from '../common/errors/domain.exception';
import { requireCapability } from './security-keys-supply-chain.helper';
import { SecurityReleaseEvidenceService } from './security-release-evidence.service';

const at = new Date('2026-01-01T00:00:00Z');
const row = (kind: string, result: string, digest = 'sha-a') => ({
  artifact_digest: digest,
  tree_hash: 'tree',
  catalogue_digest: 'cat',
  kind,
  result,
  population_count: 3,
  captured_at: at,
});
const req = { user: { sub: 'op', tenant_id: 't-1' } } as never;

function svc(rows: unknown[]) {
  const prisma = {
    release_evidence: { findMany: jest.fn().mockResolvedValue(rows) },
  };
  return {
    prisma,
    service: new SecurityReleaseEvidenceService(prisma as never),
  };
}

describe('SecurityReleaseEvidenceService.latest', () => {
  beforeEach(() => (requireCapability as jest.Mock).mockReset());

  it('reports the artifact digest only from a passing deployment of the newest artifact', async () => {
    const { prisma, service } = svc([
      row('DEPLOYMENT', 'PASS'),
      row('SBOM', 'PASS'),
    ]);
    const out = await service.latest(req, { surface: 'backend' } as never);
    expect(out.verified_artifact_digest).toBe('sha-a');
    expect(requireCapability).toHaveBeenCalledWith(
      { userId: 'op', tenantId: 't-1', sessionId: '' },
      'security.release_evidence.read',
    );
    expect(prisma.release_evidence.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { surface: 'backend' }, take: 100 }),
    );
  });

  it('reports a failing deployment with a null digest', async () => {
    const { service } = svc([row('DEPLOYMENT', 'FAIL')]);
    await expect(
      service.latest(req, { surface: 'backend' } as never),
    ).resolves.toMatchObject({ verified_artifact_digest: null });
  });

  it('is EVIDENCE_MISSING when the newest artifact has no deployment row', async () => {
    const { service } = svc([
      row('SBOM', 'PASS'),
      row('DEPLOYMENT', 'PASS', 'sha-old'),
    ]);
    await expect(
      service.latest(req, { surface: 'backend' } as never),
    ).rejects.toBeInstanceOf(DomainException);
  });

  it('denies without capability before reading evidence', async () => {
    (requireCapability as jest.Mock).mockImplementationOnce(() => {
      throw new DomainException(
        'SECURITY.CAPABILITY.DENIED' as never,
        'Not permitted',
      );
    });
    const { prisma, service } = svc([]);
    await expect(
      service.latest(req, { surface: 'backend' } as never),
    ).rejects.toBeInstanceOf(DomainException);
    expect(prisma.release_evidence.findMany).not.toHaveBeenCalled();
  });
});
