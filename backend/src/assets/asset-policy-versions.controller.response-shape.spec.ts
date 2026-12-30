import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AssetPolicyVersionsController } from './asset-policy-versions.controller';
import { AssetPolicyVersionsService } from './asset-policy-versions.service';
import { policyVersionDigest } from './asset-policy-version.helper';
import {
  AssetApprovalDeclarationDto,
  AssetPolicyVersionDto,
} from './dto/asset-policy-versions.dto';
import { fakePrisma, uuid } from './asset-response-shape.spec-helper';

jest.mock('./asset-capability.helper', () => ({
  resolveAssetCapability: jest.fn(),
}));
jest.mock('./asset-policy-scope.helper', () => ({
  ...jest.requireActual<object>('./asset-policy-scope.helper'),
  assertPolicySchool: jest.fn(),
}));

import { resolveAssetCapability } from './asset-capability.helper';

/** INV-CONTRACT-023: policy-version and approval-declaration writes publish what their helpers return. */
const TENANT = uuid(1);
const ADMIN = uuid(2);
const SCHOOL = uuid(3);
const CATEGORY = uuid(4);

function service() {
  jest.mocked(resolveAssetCapability).mockResolvedValue({
    tenantId: TENANT,
    scope: { tenantWide: false, organizationIds: [SCHOOL] },
  } as never);
  const prisma = fakePrisma();
  return { prisma, svc: new AssetPolicyVersionsService(prisma as never) };
}

describe('INV-CONTRACT-023 asset policy write responses match their published DTOs', () => {
  it.each([
    ['open-ended, no accounting version', {}],
    [
      'bounded, linked to an accounting version',
      { effectiveTo: '2027-01-01', accountingPolicyVersionId: uuid(9) },
    ],
  ])('publishVersion (%s): first write and replay', async (_l, extra) => {
    const { prisma, svc } = service();
    prisma.asset_categories.findFirst.mockResolvedValue({
      id: CATEGORY,
      organization_id: SCHOOL,
      asset_class_code: 'ORDINARY_FURNITURE',
    });
    prisma.accounting_policy_versions.findFirst.mockResolvedValue({
      id: uuid(9),
    });
    const body = Object.assign(new AssetPolicyVersionDto(), {
      intent_id: uuid(5),
      organizationId: SCHOOL,
      measureUnit: 'each',
      valuationCurrency: 'KES',
      maintenanceRule: 'annual',
      dataClass: 'internal',
      accountingPolicyRef: 'IPSAS-17',
      effectiveFrom: '2026-07-01',
      ...extra,
    });
    const first = await svc.publishVersion(ADMIN, CATEGORY, body);
    prisma.asset_class_policy_versions.findFirst.mockResolvedValueOnce({
      ...first.version,
      intent_digest: policyVersionDigest(CATEGORY, body),
    });
    const replay = await svc.publishVersion(ADMIN, CATEGORY, body);
    expect([first.replayed, replay.replayed]).toEqual([false, true]);
    for (const value of [first, replay]) {
      expect(
        routeResponseMismatches(
          AssetPolicyVersionsController,
          'publishVersion',
          value,
        ),
      ).toEqual([]);
    }
  });

  it('declareApproval: first write and replay', async () => {
    const { prisma, svc } = service();
    const body = Object.assign(new AssetApprovalDeclarationDto(), {
      intent_id: uuid(6),
      organizationId: SCHOOL,
      approverActors: ['bursar', 'head'],
      statuses: ['REQUESTED', 'APPROVED'],
      separationOfDuties: true,
      offlineSemantics: 'online-only',
      safetySemantics: 'none',
      accountingSemantics: 'capitalise',
    });
    const first = await svc.declareApproval(ADMIN, 'ORDINARY_FURNITURE', body);
    // The stored row carries the digest the first write computed.
    prisma.asset_class_approval_declarations.findFirst.mockResolvedValueOnce(
      first.declaration,
    );
    const replay = await svc.declareApproval(ADMIN, 'ORDINARY_FURNITURE', body);
    expect([first.replayed, replay.replayed]).toEqual([false, true]);
    for (const value of [first, replay]) {
      expect(
        routeResponseMismatches(
          AssetPolicyVersionsController,
          'declareApproval',
          value,
        ),
      ).toEqual([]);
    }
  });
});
