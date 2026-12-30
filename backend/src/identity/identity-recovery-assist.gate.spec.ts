import { DomainException } from '../common/errors/domain.exception';
import { EMPTY_RELEASE_ADMISSION } from '../release-authority/staging-boot-policy.loader';
import {
  GLOBAL_CRITERIA,
  OPERATION_DISABLED_MESSAGE,
  type Applicability,
  type GlobalCriterion,
} from './identity-requirement-gate';
import { RecoveryAssistGate } from './identity-recovery-assist.gate';

/**
 * INV-AUTHZ-154: BP-IDENTITY-RECOVERY-ASSIST-001 ships dark. Its release gate
 * is first on the route and answers the one registered disabled response
 * unless a signed profile admits exactly this requirement.
 */
const RECOVERY = 'BP-IDENTITY-RECOVERY-ASSIST-001' as const;

/** Every global cell APPLIES: what a signed profile records for an admitted row. */
function allCellsApply(): Partial<Record<GlobalCriterion, Applicability>> {
  const cells: Partial<Record<GlobalCriterion, Applicability>> = {};
  for (const criterion of GLOBAL_CRITERIA) cells[criterion] = 'APPLIES';
  return cells;
}

function refusalOf(gate: RecoveryAssistGate): DomainException | null {
  try {
    gate.canActivate();
    return null;
  } catch (error) {
    return error instanceof DomainException ? error : null;
  }
}

describe('INV-AUTHZ-154 the recovery-assist release gate', () => {
  it('refuses with 404 RELEASE.OPERATION.DISABLED when no signed profile admits the requirement', () => {
    const refusal = refusalOf(new RecoveryAssistGate());
    expect(refusal?.getStatus()).toBe(404);
    const body = JSON.stringify(refusal?.getResponse());
    expect(body).toContain('RELEASE.OPERATION.DISABLED');
    expect(body).toContain(OPERATION_DISABLED_MESSAGE);
  });

  it('refuses when the profile admits a different identity requirement', () => {
    const gate = new RecoveryAssistGate({
      ...EMPTY_RELEASE_ADMISSION,
      admitted: new Set(['BP-INVITATION-REISSUE-001' as const]),
    });
    expect(refusalOf(gate)?.getStatus()).toBe(404);
  });

  it('refuses a profile that names the requirement while a global cell is still PENDING', () => {
    const gate = new RecoveryAssistGate({
      ...EMPTY_RELEASE_ADMISSION,
      admitted: new Set([RECOVERY]),
    });
    expect(refusalOf(gate)?.getStatus()).toBe(404);
  });

  it('opens only when the signed profile admits this requirement with every cell applying', () => {
    const gate = new RecoveryAssistGate({
      ...EMPTY_RELEASE_ADMISSION,
      admitted: new Set([RECOVERY]),
      cellOverrides: { [RECOVERY]: allCellsApply() },
    });
    expect(refusalOf(gate)).toBeNull();
    expect(gate.canActivate()).toBe(true);
  });
});
