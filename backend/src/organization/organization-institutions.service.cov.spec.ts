jest.mock('../common/pending-schema.helper', () => ({
  requireAppliedSchema: jest.fn(
    async (_f: string, _m: string, fn: () => unknown) => fn(),
  ),
}));
jest.mock('./organization-activation-applicability.helper', () => ({
  INSTITUTION_ACTIVATION_SOURCE: 'INSTITUTION_ACTIVATION_SOURCE',
  assertInstitutionOperationAdmitted: jest.fn(),
}));
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { semanticDigest } from './organization-institutions-scope.helper';
import { OrganizationInstitutionsService } from './organization-institutions.service';

const actor = { tenantId: 'tenant-1', userId: 'user-1' };
const authority = { assert: jest.fn().mockResolvedValue(undefined) };
const dto = {
  intent_id: 'idem-test-1',
  name: 'North',
  institution_type: 'PRIMARY',
  local_label: null,
};
const digest = semanticDigest('institution_model.institution.create', {
  name: dto.name,
  institution_type: dto.institution_type,
  local_label: null,
  parent_organization_id: null,
});

describe('institution create race', () => {
  it('rethrows a unique violation when the prior intent row is gone', async () => {
    const prisma = {
      institution_taxonomy_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest.fn().mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('unique', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      ),
    };
    const svc = new OrganizationInstitutionsService(
      prisma as never,
      authority,
      {} as never,
    );
    await expect(
      svc.create(actor as never, dto as never, 'idem-key'),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('refuses a replay whose school profile is missing', async () => {
    const prisma = {
      institution_taxonomy_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ intent_digest: digest, organization_id: 'sch' }),
      },
      schools: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const svc = new OrganizationInstitutionsService(
      prisma as never,
      authority,
      {} as never,
    );
    await expect(
      svc.create(actor as never, dto as never, 'idem-key'),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
  });
});
