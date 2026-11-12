import {
  PUBLIC_QUEUE_FAILURE_MESSAGE,
  publicQueueFailureMessage,
  redactFailedJob,
} from './queue-public-error.helper';

describe('queue public failure redaction', () => {
  it('replaces raw database and tenant detail with a stable public message', () => {
    const raw =
      'Invalid prisma.students.findMany({ where: { tenant_id: "tenant-secret" } })';

    expect(publicQueueFailureMessage(raw)).toBe(PUBLIC_QUEUE_FAILURE_MESSAGE);
    expect(publicQueueFailureMessage(raw)).not.toContain('tenant-secret');
  });

  it('preserves a null failure without inventing an error', () => {
    expect(publicQueueFailureMessage(null)).toBeNull();
    expect(publicQueueFailureMessage(undefined)).toBeNull();
  });

  it('redacts only the public error field on a failed-job summary', () => {
    expect(
      redactFailedJob({
        id: 'job-1',
        queue: 'report',
        last_error: 'Storage bucket tenant-secret failed',
      }),
    ).toEqual({
      id: 'job-1',
      queue: 'report',
      last_error: PUBLIC_QUEUE_FAILURE_MESSAGE,
      // FR-011 (feature 95): the registered error code leaves with the summary.
      error_code: 'JOB.EXECUTION.FAILED',
    });
  });
});
