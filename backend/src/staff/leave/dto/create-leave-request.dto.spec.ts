import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  WorkLeaveCreateLeaveRequestDto,
  WorkLeaveDecisionDto,
  WorkLeaveVersionedIntentDto,
} from '../../work-leave/dto/work-leave-leave.dto';

/**
 * Feature 43 error contract: POST /staff/leave/requests (and the decision and
 * cancel bodies) reject unknown fields such as supporting_document_url and
 * leave_days_default with 400 under the global forbidNonWhitelisted pipe. The
 * legacy CreateLeaveRequestDto (attachment_url -> supporting_document_url,
 * client total_days, status) was retired with the re-pointed routes.
 */
const OPTS = { whitelist: true, forbidNonWhitelisted: true };
const INTENT = '00000000-0000-4000-8000-000000000001';

async function rejected<T extends object>(
  cls: new () => T,
  body: Record<string, unknown>,
): Promise<string[]> {
  const errors = await validate(plainToInstance(cls, body), OPTS);
  return errors.map((e) => e.property).sort();
}

describe('leave request DTOs reject legacy and default fields', () => {
  const create = {
    intent_id: INTENT,
    leave_type_code: 'ANNUAL',
    start_date: '2026-04-06',
    end_date: '2026-04-08',
  };

  it('a minimal self-service request validates', async () => {
    expect(await rejected(WorkLeaveCreateLeaveRequestDto, create)).toEqual([]);
  });

  it.each([
    'supporting_document_url',
    'leave_days_default',
    'total_days',
    'status',
    'staff_id',
    'tenant_id',
  ])('create rejects %s', async (field) => {
    expect(
      await rejected(WorkLeaveCreateLeaveRequestDto, {
        ...create,
        [field]: 'x',
      }),
    ).toEqual([field]);
  });

  it('create rejects a bad calendar date', async () => {
    expect(
      await rejected(WorkLeaveCreateLeaveRequestDto, {
        ...create,
        start_date: '06/04/2026',
      }),
    ).toEqual(['start_date']);
  });

  it('the decision body rejects supporting_document_url and leave_days_default', async () => {
    const body = {
      intent_id: INTENT,
      expected_version: 1,
      outcome: 'REJECTED',
      reason: 'Exam week',
    };
    expect(await rejected(WorkLeaveDecisionDto, body)).toEqual([]);
    expect(
      await rejected(WorkLeaveDecisionDto, {
        ...body,
        supporting_document_url: 'https://x/y.pdf',
        leave_days_default: 21,
      }),
    ).toEqual(['leave_days_default', 'supporting_document_url']);
  });

  it('the decision body requires a reason (one operation for reject and deny)', async () => {
    expect(
      await rejected(WorkLeaveDecisionDto, {
        intent_id: INTENT,
        expected_version: 1,
        outcome: 'REJECTED',
      }),
    ).toEqual(['reason']);
  });

  it('the cancel body rejects unknown fields', async () => {
    expect(
      await rejected(WorkLeaveVersionedIntentDto, {
        intent_id: INTENT,
        expected_version: 1,
        supporting_document_url: 'x',
      }),
    ).toEqual(['supporting_document_url']);
  });
});
