import { ConflictException, NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { assertSiteInTenant, recordPlacementEvidence } from './tvet-placement-evidence-write.helper';

const base = {
  owner_user_id: null,
  owner_role: 'site',
  subject_kind: 'site',
  subject_id: 'site-1',
  evidence_class: 'licence',
  valid_from: '2026-01-01',
  valid_until: '2026-02-01',
  digest: 'new',
  version: 1,
};

describe('placement evidence writes', () => {
  it('404s a missing site and refuses an ownerless or inverted window', async () => {
    const prisma = { industry_partners: { findFirst: jest.fn().mockResolvedValue(null) } };
    await expect(assertSiteInTenant(prisma as never, 'tenant-1', 'site-1')).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      recordPlacementEvidence(prisma as never, {} as never, {
        tenantId: 'tenant-1',
        actorId: 'actor-1',
        input: { ...base, owner_role: null } as never,
      }),
    ).rejects.toBeInstanceOf(DomainException);
    await expect(
      recordPlacementEvidence(prisma as never, {} as never, {
        tenantId: 'tenant-1',
        actorId: 'actor-1',
        input: { ...base, valid_until: '2025-01-01' } as never,
      }),
    ).rejects.toBeInstanceOf(DomainException);
  });

  it('conflicts when the same version has a different digest', async () => {
    const prisma = {
      industry_partners: { findFirst: jest.fn().mockResolvedValue({ id: 'site-1' }) },
      placement_evidence_records: { findFirst: jest.fn().mockResolvedValue({ digest: 'old', version: 1 }) },
    };
    await expect(
      recordPlacementEvidence(prisma as never, {} as never, {
        tenantId: 'tenant-1',
        actorId: 'actor-1',
        input: base as never,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
