import { derivePlanState, transition } from '../finance-plan-state.helper';
import { FinancePlanAgreementsService } from '../finance-plan-agreements.service';
import {
  prismaMock,
  principal,
  APPROVER,
  INTENT,
  PAYER,
  SCHOOL,
  STUDENT,
  TENANT,
} from './row-fixtures';

const PLAN = 'f0f0f0f0-f0f0-4f0f-8f0f-f0f0f0f0f0f0';

describe('FR-026 explicit agreement and recoverable plan states', () => {
  it('silence never accepts: a proposal stays proposed', () => {
    expect(derivePlanState(['proposed'])).toBe('proposed');
  });

  it('a missed installment opens review, never termination', () => {
    expect(
      derivePlanState(['proposed', 'accepted', 'missed_installment']),
    ).toBe('review');
    expect(() => transition('proposed', 'missed_installment')).toThrow();
  });

  it('renegotiation supersedes and preserves the prior agreement', () => {
    expect(derivePlanState(['proposed', 'accepted', 'renegotiated'])).toBe(
      'superseded',
    );
    expect(() => transition('superseded', 'accepted')).toThrow();
  });

  it('only the payer can accept; staff cannot accept on their behalf', async () => {
    const prisma = prismaMock();
    prisma.finance_plan_agreements.findFirst.mockResolvedValue({
      id: PLAN,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      payer_ref: PAYER,
      student_id: STUDENT,
    });
    prisma.guardians.findFirst.mockResolvedValue({ user_id: 'payer-user' });
    await expect(
      new FinancePlanAgreementsService(prisma as never).accept(
        principal({ actorId: APPROVER }),
        PLAN,
        { intent_id: INTENT },
      ),
    ).rejects.toMatchObject({ status: 403 });
    expect(prisma.finance_plan_events.create).not.toHaveBeenCalled();
  });
});
