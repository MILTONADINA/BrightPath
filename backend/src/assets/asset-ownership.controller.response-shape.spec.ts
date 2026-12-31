import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AssetOwnershipController } from './asset-ownership.controller';
import { AssetOwnershipService } from './asset-ownership.service';
import { ownershipRequestDigest } from './asset-intent-digest.helper';
import {
  OwnershipApprovalDto,
  OwnershipRequestDto,
} from './dto/asset-ownership.dto';
import { fakePrisma, modelRow, uuid } from './asset-response-shape.spec-helper';

jest.mock('../common/organization-scope.helper', () => ({
  ...jest.requireActual<object>('../common/organization-scope.helper'),
  assertActorScopedToOrganization: jest.fn(),
}));

/** INV-CONTRACT-023: ownership request and approval publish what their helpers return. */
const TENANT = uuid(1);
const REQUESTER = uuid(2);
const APPROVER = uuid(3);
const OWNER = uuid(4);
const TARGET = uuid(5);
const ASSET = uuid(6);

function service() {
  const prisma = fakePrisma();
  const categories = { getUserTenant: jest.fn().mockResolvedValue(TENANT) };
  // The new owner is a school of the tenant.
  prisma.organizations.findFirst.mockResolvedValue({ id: TARGET });
  return {
    prisma,
    svc: new AssetOwnershipService(prisma as never, categories as never),
  };
}

describe('INV-CONTRACT-023 asset ownership responses match their published DTOs', () => {
  it('request: first write and replay', async () => {
    const { prisma, svc } = service();
    prisma.assets.findFirst.mockResolvedValue({
      organization_id: OWNER,
      legal_owner_organization_id: null,
    });
    const body = Object.assign(new OwnershipRequestDto(), {
      intent_id: uuid(7),
      assetId: ASSET,
      toOrganizationId: TARGET,
    });
    const first = await svc.request(REQUESTER, body);
    prisma.asset_ownership_requests.findFirst.mockResolvedValue(
      modelRow('asset_ownership_requests', {
        ...first.request,
        intent_digest: ownershipRequestDigest(body),
      }),
    );
    const replay = await svc.request(REQUESTER, body);
    expect([first.replayed, replay.replayed]).toEqual([false, true]);
    for (const value of [first, replay]) {
      expect(
        routeResponseMismatches(AssetOwnershipController, 'request', value),
      ).toEqual([]);
    }
  });

  it('approve: first write and replay', async () => {
    const { prisma, svc } = service();
    const requestId = uuid(8);
    const request = modelRow('asset_ownership_requests', {
      id: requestId,
      tenant_id: TENANT,
      asset_id: ASSET,
      from_organization_id: OWNER,
      to_organization_id: TARGET,
      requested_by: REQUESTER,
    });
    prisma.asset_ownership_requests.findFirst.mockResolvedValue(request);
    const body = Object.assign(new OwnershipApprovalDto(), {
      intent_id: uuid(9),
    });
    const first = await svc.approve(APPROVER, requestId, body);
    prisma.asset_ownership_transactions.findFirst.mockResolvedValue(
      first.transaction,
    );
    const replay = await svc.approve(APPROVER, requestId, body);
    expect([first.replayed, replay.replayed]).toEqual([false, true]);
    for (const value of [first, replay]) {
      expect(
        routeResponseMismatches(AssetOwnershipController, 'approve', value),
      ).toEqual([]);
    }
  });
});
