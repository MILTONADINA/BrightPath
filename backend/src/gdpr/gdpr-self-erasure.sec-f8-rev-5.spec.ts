import { openSelfErasureCaseIfLearner } from './gdpr-self-erasure-case.helper';
import {
  PRIVACY_INTAKE_CHANNELS,
  RIGHTS_CASE_INTAKE_CHANNELS,
  SELF_SERVICE_INTAKE_CHANNEL,
} from '../privacy-rights/dto/privacy-rights-case.dto';
import { RIGHTS_CASE_VIEW_SELECT } from '../privacy-rights/rights-case-view.select';
import { caseScopeWhere } from '../privacy-rights/privacy-rights-scope.helper';

/**
 * SEC-F8-REV-5 (Feature 83, SEC-F14 follow-up): the self-service erasure case
 * wrote intake_channel 'SELF_SERVICE', a value outside every channel
 * catalogue, no subject_ref, and dropped the subject's reason. The case must
 * carry a catalogued channel, the subject reference and the reason, and be
 * reachable from the school handler queue.
 */
function prismaFor() {
  return {
    students: {
      findMany: jest.fn().mockResolvedValue([{ organization_id: 'school-a' }]),
    },
    rights_cases: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'case-1' }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn(async (work: (tx: unknown) => unknown) =>
      work(prismaRef),
    ),
  } as any;
}
let prismaRef: any;

describe('SEC-F8-REV-5 self-service erasure case is catalogued and complete', () => {
  beforeEach(() => {
    prismaRef = prismaFor();
  });

  it('SEC-F8-REV-5 SELF_SERVICE is a catalogued stored channel but not handler-selectable', () => {
    expect(RIGHTS_CASE_INTAKE_CHANNELS).toContain(SELF_SERVICE_INTAKE_CHANNEL);
    expect(PRIVACY_INTAKE_CHANNELS as readonly string[]).not.toContain(
      SELF_SERVICE_INTAKE_CHANNEL,
    );
  });

  it('SEC-F8-REV-5 the case stores the subject reference and the subject reason', async () => {
    await openSelfErasureCaseIfLearner(
      prismaRef,
      'user-1',
      't1',
      '  please remove my profile  ',
    );
    const data = prismaRef.rights_cases.create.mock.calls[0][0].data;
    expect(RIGHTS_CASE_INTAKE_CHANNELS).toContain(data.intake_channel);
    expect(data.subject_ref).toBe('user-1');
    expect(data.intake_reason).toBe('please remove my profile');
    expect(data.organization_id).toBe('school-a');
  });

  it('SEC-F8-REV-5 a blank reason is stored as null', async () => {
    await openSelfErasureCaseIfLearner(prismaRef, 'user-1', 't1', '   ');
    expect(
      prismaRef.rights_cases.create.mock.calls[0][0].data.intake_reason,
    ).toBeNull();
  });

  it('SEC-F8-REV-5 the school handler queue reaches the case and shows the reason', () => {
    expect(RIGHTS_CASE_VIEW_SELECT.intake_reason).toBe(true);
    expect(RIGHTS_CASE_VIEW_SELECT.subject_ref).toBe(true);
    // A school-A handler's queue predicate admits a case filed under school A.
    expect(
      caseScopeWhere({
        tenantId: 't1',
        userId: 'h1',
        scope: { tenantWide: false, organizationIds: ['school-a'] },
      } as any),
    ).toEqual({ tenant_id: 't1', organization_id: { in: ['school-a'] } });
  });
});
