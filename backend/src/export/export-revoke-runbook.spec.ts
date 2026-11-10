import { readFileSync } from 'fs';
import { join } from 'path';
import {
  IRREVERSIBILITY_NOTICE_TEXT,
  revokeFutureAccess,
} from '../common/graph-api-cohort-export-policy-helper';

/**
 * FR-013 (BPB-API-COHORT-EXPORT, US-52.3): revocation of a downloaded export
 * stops future access and the runbook states that delivered bytes cannot be
 * recalled. The copy is pinned to the policy notice text so they cannot drift.
 */
const RUNBOOK = join(
  __dirname,
  '..',
  '..',
  '..',
  'docs',
  'runbooks',
  'export-revoke-access.md',
);

describe('FR-013 revocation copy', () => {
  const runbook = readFileSync(RUNBOOK, 'utf8');

  it('FR-013 runbook carries the exact irreversibility notice', () => {
    expect(runbook).toContain(IRREVERSIBILITY_NOTICE_TEXT);
  });

  it('FR-013 runbook states that delivered bytes are not recalled by revocation', () => {
    expect(runbook).toMatch(/Delivered, buffered, in-flight.*NOT recalled/s);
  });

  it('FR-013 revocation reports recall_claimed false and the runbook does not claim recall', () => {
    expect(revokeFutureAccess().recallClaimed).toBe(false);
    expect(runbook).toContain('`recall_claimed: false`');
    expect(runbook).not.toMatch(/\b(will|can) be recalled/i);
  });
});
