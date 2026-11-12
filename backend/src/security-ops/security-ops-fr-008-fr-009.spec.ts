import { readFileSync } from 'fs';
import { join } from 'path';
import { DECORATORS } from '@nestjs/swagger/dist/constants';
import {
  containsCompletionClaim,
  securityOutagePresentation,
  SECURITY_OPS_COPY,
} from '../common/graph-security-operations-policy-helper';
import { SecurityOperationsController } from './security-operations.controller';
import { SecurityRoundObservationsController } from './security-round-observations.controller';
import { SecurityIncidentRecordsController } from './security-incident-records.controller';
import { FacilityWorkOrdersController } from './facility-work-orders.controller';

const REPO = join(__dirname, '..', '..', '..');
const CONTROLLERS = [
  SecurityOperationsController,
  SecurityRoundObservationsController,
  SecurityIncidentRecordsController,
  FacilityWorkOrdersController,
];

function summaries(): string[] {
  return CONTROLLERS.flatMap((c) =>
    Object.getOwnPropertyNames(c.prototype)
      .filter((n) => n !== 'constructor')
      .map((n) => {
        const handler = (c.prototype as Record<string, object>)[n];
        const op = Reflect.getMetadata(DECORATORS.API_OPERATION, handler) as { summary?: string } | undefined;
        return op?.summary ?? '';
      }),
  );
}

describe('security-ops FR-008 outage shows the manual procedure', () => {
  it('FR-008: any lost connectivity or backend dependency yields only the manual procedure', () => {
    for (const input of [
      { connectivity: false, backendReachable: false },
      { connectivity: false, backendReachable: true },
      { connectivity: true, backendReachable: false },
    ]) {
      expect(securityOutagePresentation(input)).toEqual({
        mode: 'manual_procedure',
        text: SECURITY_OPS_COPY.manualProcedure,
        completionClaimsAllowed: false,
      });
    }
  });

  it('FR-008: the copy gate rejects completion language in status, badge, summary or notification text', () => {
    for (const claim of ['All clear', 'Evacuation complete', 'Headcount completed', 'Everyone accounted for', 'Access control secured', 'Round complete', 'Site is safe', 'Visitor cleared']) {
      expect(containsCompletionClaim(claim)).toBe(true);
    }
    for (const copy of Object.values(SECURITY_OPS_COPY)) {
      expect(containsCompletionClaim(copy)).toBe(false);
    }
    for (const summary of summaries()) {
      expect(containsCompletionClaim(summary)).toBe(false);
    }
  });
});

describe('security-ops FR-009 not an emergency control', () => {
  it('FR-009: the UI copy states that security operations replace no physical procedure', () => {
    expect(SECURITY_OPS_COPY.notAnEmergencyControl).toMatch(/does not open doors, control access, run an evacuation/);
  });

  it('FR-009: no operation is named or documented as an emergency control', () => {
    for (const summary of summaries()) {
      expect(summary).not.toMatch(/emergency|evacuat|lockdown|access control/i);
    }
  });

  it('FR-009: the runbook states the same boundary', () => {
    const runbook = readFileSync(
      join(REPO, 'docs', 'runbooks', 'security-operations-manual-procedure.md'),
      'utf8',
    );
    expect(runbook).toMatch(/does not replace/i);
    expect(runbook).toContain(SECURITY_OPS_COPY.manualProcedure);
  });
});
