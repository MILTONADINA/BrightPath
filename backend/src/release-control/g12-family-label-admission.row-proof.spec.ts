import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { RELEASE_MANIFEST_SCHEMA_VERSION } from '../common/release-manifest-validation.helper';
import { ReleaseControlService } from './release-control.service';
import { ReleaseDisableStateService } from './release-disable-state.service';

/**
 * Preflight G1.2, one half of "parent family labels are not release switches":
 * PRODUCT_SPEC BP-BLUEPRINT-0071-R01-AC-001 (owner BP-RELEASE-ACTIVATION-001),
 * "a family label cannot authorize columns or operations". The real admission
 * command and validator run; the operation catalogue port answers from the
 * real catalogue entries. The HTTP route is not used: its capability check
 * refuses every caller before the validator runs.
 *
 * The runtime has no signer key or approved release set, so it refuses every
 * manifest. The proof is therefore the difference in typed reasons between a
 * family label and a catalogued operation id. It says nothing about the
 * requirement_id field and does not prove the G1.2 row.
 */

const TENANT = '9a1c2b4a-5d6e-4f70-8a9b-0c1d2e3f4a5b';
const FAMILY_LABEL = 'BP-DEPT-LIBRARY-001';
const CATALOGUED = 'access.role_grant.issue';

function manifest(operationId: string) {
  return {
    schema_version: RELEASE_MANIFEST_SCHEMA_VERSION,
    manifest_id: 'm-g12',
    generation: 1,
    environment: 'test',
    tenant_ids: [TENANT],
    artifact_digest: 'sha256:artifact',
    catalogue_digest: 'sha256:catalogue',
    requirements: [
      {
        requirement_id: 'BP-GRANT-ISSUE-001',
        operation_ids: [operationId],
        dependencies: [],
        evidence: [],
      },
    ],
    activate_operation_ids: [operationId],
    profile: {
      jurisdiction: 'test',
      institution: 'test',
      locale: 'test',
      device: 'test',
      identity: 'test',
      provider: 'test',
      journey_owner: 'test',
      data_owner: 'test',
    },
    effective_from: '2026-01-01T00:00:00Z',
    effective_to: '2099-01-01T00:00:00Z',
    authority: {
      authority_id: 'test-authority',
      expires_at: '2099-01-01T00:00:00Z',
    },
    signatures: [{ key_id: 'test-key', signature: 'test-signature' }],
  };
}

async function admit(operationId: string) {
  const receipts: { result: string; reasons: string[] }[] = [];
  const storeManifest = jest.fn();
  const prisma = {
    release_admission_receipts: {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn(
        ({ data }: { data: { result: string; reasons: string[] } }) => {
          receipts.push(data);
          return Promise.resolve({
            id: 'r-1',
            ...data,
            manifest_id: null,
            generation: null,
            created_at: new Date('2026-12-23T00:00:00Z'),
          });
        },
      ),
    },
    release_operation_catalogue: {
      findMany: jest.fn(
        ({ where }: { where: { catalogue_operation_id: { in: string[] } } }) =>
          Promise.resolve(
            RELEASE_CATALOGUE_ENTRIES.filter((entry) =>
              where.catalogue_operation_id.in.includes(
                entry.catalogue_operation_id,
              ),
            ),
          ),
      ),
    },
    release_control_state: {
      findUnique: jest.fn().mockResolvedValue({ active_generation: 0 }),
    },
    release_profile_manifests: {
      findUnique: jest.fn().mockResolvedValue(null),
      create: storeManifest,
    },
  };
  const service = new ReleaseControlService(
    prisma as never,
    new ReleaseDisableStateService(prisma as never),
  );
  await expect(
    service.admit(
      {
        intent_id: '3f1c2b4a-5d6e-4f70-8a9b-0c1d2e3f4a5b',
        target_tenant_id: TENANT,
        manifest: manifest(operationId),
      },
      'operator-1',
    ),
  ).rejects.toMatchObject({
    response: expect.objectContaining({ code: 'RELEASE.MANIFEST.REFUSED' }),
  });
  return { receipts, storeManifest };
}

describe('a family label is not an operation switch', () => {
  it('BP-RELEASE-ACTIVATION-001 a family label given as an operation id is refused at manifest admission with UNKNOWN_OPERATION, which a catalogued operation id does not get, and neither is stored', async () => {
    const family = await admit(FAMILY_LABEL);
    const atomic = await admit(CATALOGUED);

    for (const attempt of [family, atomic]) {
      expect(attempt.receipts).toHaveLength(1);
      expect(attempt.receipts[0].result).toBe('REFUSED');
      expect(attempt.receipts[0].reasons).not.toContain(
        'MACHINE_SCHEMA_VIOLATION',
      );
      expect(attempt.storeManifest).not.toHaveBeenCalled();
    }
    expect(family.receipts[0].reasons).toContain('UNKNOWN_OPERATION');
    expect(atomic.receipts[0].reasons).not.toContain('UNKNOWN_OPERATION');
  });
});
