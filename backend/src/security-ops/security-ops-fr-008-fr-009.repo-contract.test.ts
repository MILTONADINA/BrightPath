import { readFileSync } from 'fs';
import { join } from 'path';
import { SECURITY_OPS_COPY } from '../common/graph-security-operations-policy-helper';

const REPO = join(__dirname, '..', '..', '..');

describe('security-ops FR-009 not an emergency control', () => {
  it('FR-009: the runbook states the same boundary', () => {
    const runbook = readFileSync(
      join(REPO, 'docs', 'runbooks', 'security-operations-manual-procedure.md'),
      'utf8',
    );
    expect(runbook).toMatch(/does not replace/i);
    expect(runbook).toContain(SECURITY_OPS_COPY.manualProcedure);
  });
});
