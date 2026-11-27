import { QUEUE_NAMES } from './queue.constants';
import {
  JOB_OPERATION_POLICIES,
  isIndeterminateError,
} from './job-operation-policy';

describe('job operation policy gaps', () => {
  it('uses a fixed backoff for import jobs', () => {
    expect(JOB_OPERATION_POLICIES[QUEUE_NAMES.IMPORT].backoffMs(4)).toBe(2000);
  });

  it('treats a non-error as determinate', () => {
    expect(isIndeterminateError('timeout')).toBe(false);
    expect(isIndeterminateError(new Error('timeout talking to upstream'))).toBe(
      true,
    );
  });
});
