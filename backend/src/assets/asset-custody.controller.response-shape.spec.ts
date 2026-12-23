import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AssetCustodyController } from './asset-custody.controller';
import { AssetCustodyService } from './asset-custody.service';
import { custodyHandoverDigest } from './asset-intent-digest.helper';
import { CustodyHandoverDto } from './dto/asset-custody.dto';
import { fakePrisma, modelRow, uuid } from './asset-response-shape.spec-helper';

jest.mock('../common/organization-scope.helper', () => ({
  ...jest.requireActual<object>('../common/organization-scope.helper'),
  assertActorScopedToOrganization: jest.fn(),
}));

/** INV-CONTRACT-023: the custody handover route publishes what executeCustodyHandover returns. */
const TENANT = uuid(1);
const ACTOR = uuid(2);
const SRC = uuid(3);
const DST = uuid(4);

const dto = (receiverRef?: string): CustodyHandoverDto =>
  Object.assign(new CustodyHandoverDto(), {
    intent_id: uuid(5),
    assetId: uuid(6),
    baseCustodyVersion: 1,
    sourceOrganizationId: SRC,
    destinationOrganizationId: DST,
    ...(receiverRef ? { receiverRef, reservationId: 'RES-1' } : {}),
  });

function service() {
  const prisma = fakePrisma();
  const categories = { getUserTenant: jest.fn().mockResolvedValue(TENANT) };
  prisma.profiles.findFirst.mockResolvedValue({ id: uuid(7) });
  // The destination is a school of the tenant that the caller covers.
  prisma.organizations.findFirst.mockResolvedValue({ id: DST });
  prisma.user_roles.findMany.mockResolvedValue([
    { role: 'admin', organization_id: null },
  ]);
  return {
    prisma,
    svc: new AssetCustodyService(prisma as never, categories as never),
  };
}

describe('INV-CONTRACT-023 asset custody responses match their published DTOs', () => {
  it.each([
    ['without a receiver', undefined],
    ['with a receiver and reservation', uuid(7)],
  ])('handover first write (%s) and its replay', async (_label, receiver) => {
    const { prisma, svc } = service();
    prisma.assets.findFirst.mockResolvedValueOnce({
      organization_id: SRC,
      custody_version: 1,
      asset_code: null,
      barcode: null,
      serial_number: null,
    });
    const body = dto(receiver);
    const first = await svc.handover(ACTOR, body);
    expect(first.replayed).toBe(false);
    expect(
      routeResponseMismatches(AssetCustodyController, 'handover', first),
    ).toEqual([]);
    prisma.asset_custody_handovers.findFirst.mockResolvedValue(
      modelRow('asset_custody_handovers', {
        ...first.handover,
        intent_digest: custodyHandoverDigest(body),
      }),
    );
    const replay = await svc.handover(ACTOR, body);
    expect(replay.replayed).toBe(true);
    expect(
      routeResponseMismatches(AssetCustodyController, 'handover', replay),
    ).toEqual([]);
  });
});
