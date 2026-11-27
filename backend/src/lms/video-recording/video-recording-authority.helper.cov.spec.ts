import {
  NoAdmittedRecordingOperation,
  NoVideoRecordingCapabilityGrants,
  VideoRecordingAuthority,
  lessonNotFound,
  recordingNotAuthorized,
} from './video-recording-authority.helper';
import { ErrorCode } from '../../common/errors/error-codes';

describe('video recording authority defaults', () => {
  it('denies every grant and admits no record operation', async () => {
    await expect(
      new NoVideoRecordingCapabilityGrants().grantedScope(),
    ).resolves.toBeNull();
    await expect(
      new NoAdmittedRecordingOperation().recordOperationFacts(),
    ).resolves.toBeNull();
    expect(lessonNotFound().code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(recordingNotAuthorized('no', { missing: ['host'] }).details).toEqual(
      { missing: ['host'] },
    );
  });

  it('unions scopes and refuses a disabled record operation', async () => {
    const grants = {
      grantedScope: jest.fn(async (_t: string, _a: string, cap: string) =>
        cap === 'host'
          ? { tenantWide: false, organizationIds: ['org-1', 'org-1'] }
          : null,
      ),
    };
    const operation = {
      recordOperationFacts: jest.fn().mockResolvedValue(null),
    };
    const authority = new VideoRecordingAuthority(
      grants as never,
      operation as never,
    );
    await expect(
      authority.assertRecordOperationEnabled('tenant-1'),
    ).rejects.toMatchObject({
      code: ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED,
    });
    await expect(
      authority.scopeForAny('tenant-1', 'actor-1', ['host', 'stop'] as never),
    ).resolves.toEqual({
      tenantWide: false,
      organizationIds: ['org-1'],
    });
    grants.grantedScope.mockResolvedValue({
      tenantWide: true,
      organizationIds: ['org-2'],
    });
    await expect(
      authority.scopeForAny('tenant-1', 'actor-1', ['host'] as never),
    ).resolves.toEqual({
      tenantWide: true,
      organizationIds: ['org-2'],
    });
    grants.grantedScope.mockResolvedValue(null);
    await expect(
      authority.scopeForAny('tenant-1', 'actor-1', ['host'] as never),
    ).resolves.toBeNull();
  });
});
