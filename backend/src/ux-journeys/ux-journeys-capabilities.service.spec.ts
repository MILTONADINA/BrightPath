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
    { current: () => Promise.resolve(catalogue) },
    { grantedOperations: () => Promise.resolve(new Set(granted)) },
  );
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

  it('BP-UX-SURFACE-AUTHORITY-001 FR-009 pages the projection by keyset with at most the requested limit', async () => {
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
});
