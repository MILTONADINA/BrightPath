/**
 * AC-J166-5 (feature 27 FR-015): a queued record needs a published offline
 * version on top of the compiled profile. Judged at the function with an
 * admitting profile: no compiled profile admits a native operation yet.
 */
import {
  ANY_TEACHER_CAPTURE,
  captureGrantStore,
} from '../attendance/attendance-capture-grant.spec-helper';
import { table } from '../auth/role-grants/role-grants.spec-helper';
import { FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY } from '../common/graph-offline-boundaries-policy.helper';
import {
  OFFLINE_NAMEABLE_OPERATIONS,
  versionKey,
} from '../offline/offline-nameable-operations';
import { OfflineBoundariesHelper } from '../offline/offline-boundaries.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { assertSyncReplayPublished } from './offline-published-version.helper';
import { assertSyncOperationAdmissible } from './sync-operation-admission.helper';
import type { SyncOperationDescriptor } from './sync-operation-catalogue';

const DISABLED = { code: 'RELEASE.OPERATION.DISABLED' };
const CAPTURE = { table: 'attendance_records', action: 'upsert' } as const;

const ADMITTED_PROFILE_FOR_TEST = {
  ...FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
  nativeOperations: [
    {
      catalogueOperationId: 'attendance.capture.commit',
      offline: true,
      effectfulProvider: false,
    },
  ],
};

const version = (over: Record<string, unknown> = {}) => ({
  id: 'v1',
  ...versionKey(OFFLINE_NAMEABLE_OPERATIONS[0]),
  custody_class: OFFLINE_NAMEABLE_OPERATIONS[0].custody_class,
  retention_rule: 'r',
  purge_rule: 'p',
  effective_from: new Date(Date.now() - 1000),
  effective_to: null,
  ...over,
});

function db(...rows: Record<string, unknown>[]) {
  const versions = table(rows, []);
  return { versions, client: { surface_offline_boundary: versions } as never };
}

describe('AC-J166-5 a queued record needs a published version', () => {
  it.each([
    ['nothing is published', []],
    ['the version is withdrawn', [version({ effective_to: new Date(0) })]],
    ['the row has another custody class', [version({ custody_class: 'x' })]],
  ])('refuses when %s', async (_name, rows) => {
    await expect(
      assertSyncReplayPublished(
        CAPTURE,
        db(...rows).client,
        ADMITTED_PROFILE_FOR_TEST,
      ),
    ).rejects.toMatchObject(DISABLED);
  });

  it('is asked by sync admission after the capture grant', async () => {
    const admit = (...rows: Record<string, unknown>[]) =>
      assertSyncOperationAdmissible(
        CAPTURE as SyncOperationDescriptor,
        undefined,
        'tenant-1',
        'teacher-1',
        {
          ...captureGrantStore(ANY_TEACHER_CAPTURE),
          surface_offline_boundary: db(...rows).versions,
        } as never,
        ADMITTED_PROFILE_FOR_TEST,
      );
    await expect(admit()).rejects.toMatchObject(DISABLED);
    await expect(admit(version())).resolves.toBeUndefined();
  });

  it('passes a published operation on to the existing checks', async () => {
    await expect(
      assertSyncReplayPublished(
        CAPTURE,
        db(version()).client,
        ADMITTED_PROFILE_FOR_TEST,
      ),
    ).resolves.toBeUndefined();
  });

  it('reads nothing and admits nothing under the compiled profile', async () => {
    const { versions, client } = db(version());
    await assertSyncReplayPublished(CAPTURE, client);
    expect(versions.findFirst).not.toHaveBeenCalled();
  });

  it('drops a withdrawn version from the manifest at once', async () => {
    const rows = [version()];
    const helper = new OfflineBoundariesHelper(
      db(...rows).client as PrismaService,
    );
    const read = () =>
      helper.manifest('native', new Date(), ADMITTED_PROFILE_FOR_TEST);
    expect((await read()).journeys).toHaveLength(1);
    Object.assign(rows[0], { effective_to: new Date() });
    expect((await read()).journeys).toHaveLength(0);
  });
});
