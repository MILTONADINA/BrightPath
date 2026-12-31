import { actor, command, fixture, intent } from './lms-evidence.spec-helper';
import {
  LmsMediaRepresentationLifecycleService,
  type MediaCommand,
  type MeasuredRepresentation,
} from './lms-media-representation-lifecycle.service';

const request: MediaCommand = {
  ...command,
  materialId: 'material',
  profileId: 'profile-1',
  artifactHash: 'a'.repeat(64),
  measurementId: 'measurement-1',
};
const representation = (): MeasuredRepresentation => ({
  ...request,
  tenantId: 't1',
  codec: 'measured-audio',
  container: 'measured',
  byteSize: 1000n,
  decodeCostOk: true,
  compatible: true,
  alternativeRef: 'accessible-text-1',
  licenceDownloadAllowed: false,
  privacyDownloadAllowed: false,
  downloadExpiresAt: null,
  storageAuthorityRef: null,
});
function setup() {
  const f = fixture();
  f.tables.lms_measurement_evidence.push({
    id: 'measurement-1',
    profile_id: 'profile-1',
    artifact_hash: 'a'.repeat(64),
    passed: true,
    bytes: 1000n,
    journey: 'read',
    version_no: 1,
  });
  const resolve = jest.fn(async () => representation());
  return {
    ...f,
    resolve,
    service: new LmsMediaRepresentationLifecycleService(f.writer, { resolve }),
  };
}

describe('J189 measured media lifecycle; video not available', () => {
  it('refuses the preparer recording their own representation', async () => {
    const f = setup();
    const own = { preparedBy: actor.personId };
    f.resolve.mockResolvedValueOnce({ ...representation(), ...own });
    await expect(
      f.service.record(actor, { ...request, ...own }),
    ).rejects.toMatchObject({
      response: { code: 'LMS_EVIDENCE_SELF_APPROVAL' },
    });
    expect(f.tables.lms_media_representations).toHaveLength(0);
  });

  it('derives measured flags from exact evidence, retains text, replays and supersedes without changing prior versions', async () => {
    const f = setup();
    expect(await f.service.record(actor, request)).toEqual({
      id: intent(1),
      version: 1,
      supersedesId: null,
    });
    expect(await f.service.record(actor, request)).toMatchObject({
      version: 1,
    });
    expect(f.resolve).toHaveBeenCalledTimes(1);
    expect(
      await f.service.record(actor, {
        ...request,
        baseVersion: 1,
        intentId: intent(2),
      }),
    ).toMatchObject({ version: 2, supersedesId: intent(1) });
    expect(f.tables.lms_media_representations).toMatchObject([
      {
        alternative_ref: 'accessible-text-1',
        measured_compatible: true,
        licence_download_allowed: false,
      },
      { version_no: 2 },
    ]);
  });

  it('default source, absent scoped material and video each refuse explicitly', async () => {
    const f = setup();
    await expect(
      new LmsMediaRepresentationLifecycleService(f.writer).record(
        actor,
        request,
      ),
    ).rejects.toMatchObject({
      response: { code: 'LMS_MEDIA_MEASUREMENTS_NOT_AVAILABLE' },
    });
    f.tables.course_materials[0].material_type = 'video';
    await expect(f.service.record(actor, request)).rejects.toMatchObject({
      response: { code: 'LMS_VIDEO_NOT_AVAILABLE' },
    });
    f.tables.course_materials[0].organization_id = 'sibling';
    await expect(f.service.record(actor, request)).rejects.toMatchObject({
      response: { code: 'LMS_MEDIA_MATERIAL_NOT_AVAILABLE' },
    });
    expect(f.tables.lms_media_representations).toHaveLength(0);
  });

  it.each([
    'tenantId',
    'organizationId',
    'materialId',
    'profileId',
    'artifactHash',
    'measurementId',
    'preparedBy',
  ])('rejects a mismatched pipeline %s', async (field) => {
    const f = setup();
    f.resolve.mockResolvedValueOnce({ ...representation(), [field]: 'other' });
    await expect(f.service.record(actor, request)).rejects.toMatchObject({
      response: { code: 'LMS_MEDIA_BINDING_INVALID' },
    });
  });

  it.each([
    { codec: '' },
    { container: '' },
    { byteSize: 0n },
    { alternativeRef: '' },
  ])('rejects invalid measured representation %j', async (patch) => {
    const f = setup();
    f.resolve.mockResolvedValueOnce({ ...representation(), ...patch });
    await expect(f.service.record(actor, request)).rejects.toMatchObject({
      response: { code: 'LMS_EVIDENCE_INPUT_INVALID' },
    });
  });

  it.each([
    'missing',
    'failed',
    'wrong_bytes',
    'incompatible',
    'decode_cost',
    'stale',
  ])('refuses %s measurements', async (kind) => {
    const f = setup();
    if (kind === 'missing') f.tables.lms_measurement_evidence.length = 0;
    if (kind === 'failed') f.tables.lms_measurement_evidence[0].passed = false;
    if (kind === 'wrong_bytes')
      f.tables.lms_measurement_evidence[0].bytes = 999n;
    if (kind === 'incompatible')
      f.resolve.mockResolvedValueOnce({
        ...representation(),
        compatible: false,
      });
    if (kind === 'decode_cost')
      f.resolve.mockResolvedValueOnce({
        ...representation(),
        decodeCostOk: false,
      });
    if (kind === 'stale')
      f.tables.lms_measurement_evidence.push({
        ...f.tables.lms_measurement_evidence[0],
        version_no: 2,
        id: 'newer',
      });
    await expect(f.service.record(actor, request)).rejects.toMatchObject({
      response: {
        code:
          kind === 'stale'
            ? 'LMS_MEDIA_MEASUREMENT_STALE'
            : 'LMS_MEDIA_MEASUREMENTS_NOT_AVAILABLE',
      },
    });
  });

  it.each([null, new Date('2000-01-01'), new Date('2100-01-01')])(
    'requires download authority as well as licensing and privacy at %s',
    async (expires) => {
      const f = setup();
      f.resolve.mockResolvedValueOnce({
        ...representation(),
        licenceDownloadAllowed: true,
        privacyDownloadAllowed: true,
        downloadExpiresAt: expires,
        storageAuthorityRef: null,
      });
      await expect(f.service.record(actor, request)).rejects.toMatchObject({
        response: { code: 'LMS_MEDIA_DOWNLOAD_AUTHORITY_INVALID' },
      });
    },
  );

  it('accepts a separately approved, unexpired exact storage capability', async () => {
    const f = setup();
    f.resolve.mockResolvedValueOnce({
      ...representation(),
      licenceDownloadAllowed: true,
      privacyDownloadAllowed: true,
      downloadExpiresAt: new Date('2100-01-01'),
      storageAuthorityRef: 'storage-reservation-1',
    });
    await f.service.record(actor, request);
    expect(f.tables.lms_media_representations[0]).toMatchObject({
      licence_download_allowed: true,
      privacy_download_allowed: true,
    });
  });
});
