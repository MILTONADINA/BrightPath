jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));
import { resolveJourneyScope } from './asj-context.helper';
import { AssetJourneyScanIntentsService } from './asj-scan-intents.service';
import {
  ACTOR,
  SCHOOL,
  SCOPE,
  makeFakePrisma,
} from './asj-test-fixtures.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';

const item = {
  schemaVersion: 1,
  principalId: ACTOR,
  deviceId: 'dev-1',
  deviceSequence: 3,
  identityHint: 'code-1',
  baseVersion: 1,
  quantity: '1',
  unit: 'each',
  capturedAt: '2026-01-01T00:00:00.000Z',
};

describe('scan intent unique-race branch', () => {
  beforeEach(() => (resolveJourneyScope as jest.Mock).mockResolvedValue(SCOPE));

  it('returns the winner decision when a concurrent insert took the sequence', async () => {
    const prisma = makeFakePrisma();
    prisma.asset_scan_intents.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ request_digest: 'other-digest' });
    prisma.$transaction.mockRejectedValue({ code: 'P2002' });
    const service = new AssetJourneyScanIntentsService(
      prisma as unknown as PrismaService,
    );
    const out = await service.ingest(ACTOR, {
      organizationId: SCHOOL,
      items: [item],
    } as never);
    expect(out.results).toEqual([
      { result: 'CONFLICT', reason: 'SEQUENCE_REUSED', deviceSequence: 3 },
    ]);
  });

  it('rethrows a unique violation when the winner row is gone', async () => {
    const prisma = makeFakePrisma();
    prisma.asset_scan_intents.findFirst.mockResolvedValue(null);
    prisma.$transaction.mockRejectedValue({ code: 'P2002' });
    const service = new AssetJourneyScanIntentsService(
      prisma as unknown as PrismaService,
    );
    await expect(
      service.ingest(ACTOR, { organizationId: SCHOOL, items: [item] } as never),
    ).rejects.toMatchObject({ code: 'P2002' });
  });
});
