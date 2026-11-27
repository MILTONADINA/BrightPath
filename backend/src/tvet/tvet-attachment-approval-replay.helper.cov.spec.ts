import { NotFoundException } from '@nestjs/common';
import {
  sameApprovalRequest,
  withPlacement,
} from './tvet-attachment-approval-replay.helper';

describe('attachment approval replay', () => {
  it('hides a placement outside the caller scope', async () => {
    const prisma = {
      industry_attachments: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    await expect(
      withPlacement(prisma as never, { id: 'ap-1' }, 'pl-1', 'tenant-1', {
        organization_id: 'org-1',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.industry_attachments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'pl-1', tenant_id: 'tenant-1' }),
      }),
    );
  });

  it('matches an approval only when the reviewed snapshot is identical', () => {
    const stored = {
      actor_id: 'actor-1',
      base_version: 2,
      reason: 'ok',
      evidence_versions: { site: 1 },
    };
    const input = {
      base_version: 2,
      reason: 'ok',
      evidence_versions: { site: 1 },
    };
    expect(sameApprovalRequest(stored, 'actor-1', input as never)).toBe(true);
    expect(sameApprovalRequest(stored, 'actor-2', input as never)).toBe(false);
    expect(
      sameApprovalRequest(
        { ...stored, evidence_versions: null },
        'actor-1',
        input as never,
      ),
    ).toBe(false);
  });
});
