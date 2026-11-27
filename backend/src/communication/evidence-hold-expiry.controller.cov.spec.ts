import { EvidenceHoldExpiryController } from './evidence-hold-expiry.controller';
import {
  expireDueEvidenceHolds,
  EVIDENCE_EXPIRY_BATCH_LIMIT,
} from './evidence-hold-rules.helper';

jest.mock('./evidence-hold-rules.helper', () => ({
  EVIDENCE_EXPIRY_BATCH_LIMIT: 25,
  expireDueEvidenceHolds: jest.fn(async () => ({ expired: 2 })),
}));

describe('EvidenceHoldExpiryController', () => {
  it('expires due holds with the batch limit and the current instant', async () => {
    const prisma = { name: 'prisma' };
    const controller = new EvidenceHoldExpiryController(prisma as never);
    await expect(controller.run()).resolves.toEqual({ expired: 2 });
    expect(expireDueEvidenceHolds).toHaveBeenCalledWith(
      prisma,
      expect.any(Date),
      EVIDENCE_EXPIRY_BATCH_LIMIT,
    );
  });
});
