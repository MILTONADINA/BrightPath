import { ErrorCode } from '../../common/errors/error-codes';

jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));
import { resolveJourneyScope } from './asj-context.helper';
import { AssetJourneyTransitionsService } from './asj-transitions.service';
import {
  ACTOR,
  ASSET,
  INTENT,
  SCHOOL,
  SCOPE,
  makeFakePrisma,
} from './asj-test-fixtures.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';

describe('transition custody race', () => {
  it('rejects when the custody compare-and-set loses', async () => {
    (resolveJourneyScope as jest.Mock).mockResolvedValue(SCOPE);
    const prisma = makeFakePrisma();
    prisma.assets.findFirst.mockResolvedValue({
      custody_version: 4,
      assigned_to: 'holder',
    });
    prisma.asset_reservations.findFirst.mockResolvedValue({
      id: 'r1',
      state: 'ACKNOWLEDGED',
    });
    prisma.assets.updateMany.mockResolvedValue({ count: 0 });
    const service = new AssetJourneyTransitionsService(
      prisma as unknown as PrismaService,
    );
    await expect(
      service.transition(ACTOR, ASSET, {
        organizationId: SCHOOL,
        intent_id: INTENT,
        kind: 'RETURN',
        baseCustodyVersion: 4,
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_STALE_CUSTODY });
    expect(prisma.asset_reservations.updateMany).not.toHaveBeenCalled();
  });
});
