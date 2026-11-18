import { ErrorCode } from '../common/errors/error-codes';
import { publishReplayOrRefuse } from './attendance-policy-replay.helper';

describe('publishReplayOrRefuse', () => {
  it('conflicts when the publish intent was used for another version', async () => {
    await expect(
      publishReplayOrRefuse(
        {} as never,
        new Error('uq_attendance_policy_publish_intent'),
        'tenant-1',
        'org-1',
        'version-1',
        { intent_id: 'idem-test-1' },
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_INTENT_CONFLICT });
  });
});
