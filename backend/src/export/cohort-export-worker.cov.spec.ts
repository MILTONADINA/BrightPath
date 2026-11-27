import {
  processClaimedJob,
  emptySummary,
  ISSUANCE_STUCK_THRESHOLD_SECONDS,
} from './cohort-export-worker.helper';
import { issueVerifiedDocument } from './cohort-export-official-issue.helper';

jest.mock('./cohort-export-official-issue.helper', () => ({
  ...jest.requireActual('./cohort-export-official-issue.helper'),
  issueVerifiedDocument: jest.fn(),
}));

const issue = issueVerifiedDocument as jest.Mock;
const now = new Date('2026-11-18T12:00:00Z');

function run(job: object, runnerState: string, issued: object) {
  issue.mockResolvedValue(issued);
  const deps = {
    policy: { forPurpose: () => ({ generation_timeout_ms: 60_000 }) },
    runner: { runOnce: jest.fn().mockResolvedValue(runnerState) },
    logger: { warn: jest.fn(), error: jest.fn() },
  };
  const summary = emptySummary();
  const claimed = {
    id: 'e1',
    tenant_id: 't1',
    organization_id: 'o1',
    requester_id: 'u1',
    purpose: 'p',
    state: 'REQUESTED',
    official_document: true,
    state_changed_at: now,
    ...job,
  };
  return processClaimedJob(deps as never, claimed as never, now, summary).then(
    () => ({ summary, deps }),
  );
}

describe('processClaimedJob official issuance outcomes', () => {
  beforeEach(() => jest.clearAllMocks());

  it('counts an issued document and stops', async () => {
    const { summary } = await run({}, 'VERIFIED', { state: 'READY' });
    expect(summary).toMatchObject({ issued: 1, ready: 0, failed: 0 });
    expect(issue).toHaveBeenCalledWith(expect.anything(), 't1', 'e1');
  });

  it('counts a failed issuance as failed', async () => {
    const { summary } = await run({}, 'VERIFIED', { state: 'FAILED' });
    expect(summary).toMatchObject({ failed: 1, issued: 0 });
  });

  it('flags a document stuck in VERIFIED past the threshold and tallies it as verified', async () => {
    const old = new Date(
      now.getTime() - (ISSUANCE_STUCK_THRESHOLD_SECONDS + 10) * 1000,
    );
    const { summary, deps } = await run(
      { state: 'VERIFIED', state_changed_at: old },
      'VERIFIED',
      { state: 'VERIFIED', refusal: 'NO_KEY' },
    );
    expect(summary).toMatchObject({ issuance_stuck: 1, verified: 1 });
    expect(deps.runner.runOnce).not.toHaveBeenCalled();
    expect(deps.logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('NO_KEY'),
    );
  });

  it('does not flag a freshly verified document', async () => {
    const { summary, deps } = await run({}, 'VERIFIED', {
      state: 'VERIFIED',
      refusal: 'NO_KEY',
    });
    expect(summary.issuance_stuck).toBe(0);
    expect(deps.logger.warn).not.toHaveBeenCalled();
    expect(summary.verified).toBe(1);
  });
});
