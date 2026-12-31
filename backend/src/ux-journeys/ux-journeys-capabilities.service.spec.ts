import { UxJourneysCapabilitiesService } from './ux-journeys-capabilities.service';
import {
  DenyAllUxOperationGrants,
  UnsignedUxReleaseCatalogue,
  type UxReleaseCatalogue,
} from './release-catalogue.port';

const TENANT = '11111111-1111-4111-8111-111111111111';
const USER = '33333333-3333-4333-8333-333333333333';

function service(catalogue: UxReleaseCatalogue, granted: string[]) {
  return new UxJourneysCapabilitiesService(
    {
      current: () => Promise.resolve(catalogue),
      currentPlatform: () => Promise.resolve(catalogue),
    },
    {
      grantedOperations: () => Promise.resolve(new Set(granted)),
      grantedPlatformOperations: () => Promise.resolve(new Set()),
    },
  );
}

/**
 * A tenant-less principal: the tenant catalogue must never be read for it, and
 * the platform scope answers only what the release catalogue publishes there.
 */
function platformService(
  platform: {
    releaseState: 'ADMITTED' | 'AUTHORITY_UNAVAILABLE';
    published: string[];
  },
  platformGranted: string[],
) {
  const grants = {
    grantedOperations: () => {
      throw new Error('no tenant grant read exists without a tenant');
    },
    grantedPlatformOperations: jest
      .fn()
      .mockResolvedValue(new Set(platformGranted)),
  };
  const svc = new UxJourneysCapabilitiesService(
    {
      current: () => {
        throw new Error('the platform scope has no tenant release profile');
      },
      currentPlatform: () =>
        Promise.resolve({
          releaseState: platform.releaseState,
          published: platform.published.map((operationId) => ({
            operationId,
            surfaces: ['portal' as const],
          })),
        }),
    },
    grants,
  );
  return { svc, grants };
}

describe('UxJourneysCapabilitiesService', () => {
  it('BP-UX-SURFACE-AUTHORITY-001 FR-009 projects nothing while no signed release profile exists', async () => {
    const svc = new UxJourneysCapabilitiesService(
      new UnsignedUxReleaseCatalogue(),
      new DenyAllUxOperationGrants(),
    );
    await expect(
      svc.project(TENANT, USER, { surface: 'portal' }),
    ).resolves.toEqual({
      release_state: 'AUTHORITY_UNAVAILABLE',
      reason_code: 'release_authority_unavailable',
      surface: 'portal',
      items: [],
      meta: { limit: 25, has_more: false, next_cursor: null, complete: true },
      pagination: 'LIVE_KEYSET',
    });
  });

  it('US-41.5 is the intersection of published operations and live grants for the exact surface', async () => {
    const svc = service(
      {
        releaseState: 'ADMITTED',
        published: [
          { operationId: 'A_SETUP', surfaces: ['portal'] },
          { operationId: 'B_REPORT', surfaces: ['portal'] },
          { operationId: 'C_ATTEND', surfaces: ['native'] },
          { operationId: 'D_HR', surfaces: ['portal'], module: 'hr' },
        ],
      },
      ['A_SETUP', 'C_ATTEND', 'D_HR'],
    );
    const portal = await svc.project(TENANT, USER, { surface: 'portal' });
    expect(portal.items.map((i) => i.operation_id)).toEqual(['A_SETUP']);
    const native = await svc.project(TENANT, USER, { surface: 'native' });
    expect(native.items.map((i) => i.operation_id)).toEqual(['C_ATTEND']);
  });

  it('US-41.5 pages the projection by keyset with at most the requested limit', async () => {
    const ops = ['OP_1', 'OP_2', 'OP_3'];
    const svc = service(
      {
        releaseState: 'ADMITTED',
        published: ops.map((operationId) => ({
          operationId,
          surfaces: ['portal' as const],
        })),
      },
      ops,
    );
    const first = await svc.project(TENANT, USER, {
      surface: 'portal',
      limit: 2,
    });
    expect(first.items.map((i) => i.operation_id)).toEqual(['OP_1', 'OP_2']);
    expect(first.meta).toMatchObject({
      has_more: true,
      next_cursor: 'OP_2',
      complete: false,
    });
    const second = await svc.project(TENANT, USER, {
      surface: 'portal',
      limit: 2,
      after: 'OP_2',
    });
    expect(second.items.map((i) => i.operation_id)).toEqual(['OP_3']);
  });

  it('BP-GRANT-ISSUE-001 / BP-GRANT-REVOKE-001 operator scope: a tenant-less operator projects exactly its live platform-operator operations', async () => {
    const { svc, grants } = platformService(
      {
        releaseState: 'ADMITTED',
        published: ['BP-GRANT-ISSUE-001', 'BP-GRANT-REVOKE-001'],
      },
      ['BP-GRANT-REVOKE-001', 'BP-GRANT-ISSUE-001'],
    );
    await expect(
      svc.project(null, USER, { surface: 'portal' }),
    ).resolves.toEqual({
      release_state: 'ADMITTED',
      reason_code: 'admitted',
      surface: 'portal',
      items: [
        {
          operation_id: 'BP-GRANT-ISSUE-001',
          release_state: 'ADMITTED',
          reason_code: 'admitted',
        },
        {
          operation_id: 'BP-GRANT-REVOKE-001',
          release_state: 'ADMITTED',
          reason_code: 'admitted',
        },
      ],
      meta: { limit: 25, has_more: false, next_cursor: null, complete: true },
      pagination: 'LIVE_KEYSET',
    });
    // The grant read is bounded by exactly the published set, not the catalogue.
    expect(grants.grantedPlatformOperations).toHaveBeenCalledWith(
      USER,
      'portal',
      new Set(['BP-GRANT-ISSUE-001', 'BP-GRANT-REVOKE-001']),
    );
  });

  it('BP-GRANT-ISSUE-001 operator scope: a live grant for an operation the installed profile does not publish is never projected', async () => {
    const { svc } = platformService(
      { releaseState: 'ADMITTED', published: ['BP-GRANT-ISSUE-001'] },
      ['BP-GRANT-ISSUE-001', 'BP-GRANT-REVOKE-001'],
    );
    const projection = await svc.project(null, USER, { surface: 'portal' });
    expect(projection.items.map((i) => i.operation_id)).toEqual([
      'BP-GRANT-ISSUE-001',
    ]);
  });

  it('ADR-007: with no installed profile the platform scope is not ADMITTED and reads no grant', async () => {
    const { svc, grants } = platformService(
      { releaseState: 'AUTHORITY_UNAVAILABLE', published: [] },
      ['BP-GRANT-ISSUE-001', 'BP-GRANT-REVOKE-001'],
    );
    await expect(
      svc.project(null, USER, { surface: 'portal' }),
    ).resolves.toEqual({
      release_state: 'AUTHORITY_UNAVAILABLE',
      reason_code: 'release_authority_unavailable',
      surface: 'portal',
      items: [],
      meta: { limit: 25, has_more: false, next_cursor: null, complete: true },
      pagination: 'LIVE_KEYSET',
    });
    expect(grants.grantedPlatformOperations).not.toHaveBeenCalled();
  });

  it('BP-GRANT-ISSUE-001 operator scope: a tenant-less principal without a live platform grant reads an empty complete projection, never a refusal', async () => {
    const { svc } = platformService(
      { releaseState: 'ADMITTED', published: ['BP-GRANT-ISSUE-001'] },
      [],
    );
    const projection = await svc.project(null, USER, {
      surface: 'portal',
    });
    expect(projection).toMatchObject({
      release_state: 'ADMITTED',
      items: [],
      meta: { has_more: false, complete: true },
    });
  });

  it('feature-30 LB-21: the platform projection never admits a school-content operation', async () => {
    const { svc } = platformService(
      { releaseState: 'ADMITTED', published: ['BP-GRANT-ISSUE-001'] },
      ['BP-GRANT-ISSUE-001', 'BP-ATTENDANCE-POLICY-001'],
    );
    const projection = await svc.project(null, USER, { surface: 'portal' });
    expect(projection.items.map((i) => i.operation_id)).toEqual([
      'BP-GRANT-ISSUE-001',
    ]);
  });

  it('the platform operations are portal-only: no other surface publishes them', async () => {
    const { svc } = platformService(
      { releaseState: 'ADMITTED', published: ['BP-GRANT-ISSUE-001'] },
      ['BP-GRANT-ISSUE-001'],
    );
    await expect(
      svc.project(null, USER, { surface: 'native' }),
    ).resolves.toMatchObject({ items: [] });
  });
});
