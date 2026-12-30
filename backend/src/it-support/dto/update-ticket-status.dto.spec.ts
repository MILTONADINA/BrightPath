import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  IctSupportUpdateTicketStatusDto,
  TICKET_STATUSES,
} from './update-ticket-status.dto';

async function errorsFor(payload: Record<string, unknown>) {
  const dto = plainToInstance(IctSupportUpdateTicketStatusDto, payload);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.map((e) => e.property);
}

const base = { intent_id: '6f1c2a34-5b6d-4e7f-8a9b-0c1d2e3f4a5b', version: 1 };

describe('IctSupportUpdateTicketStatusDto', () => {
  it.each(TICKET_STATUSES)('accepts the valid status "%s"', async (status) => {
    expect(await errorsFor({ ...base, status })).toEqual([]);
  });

  it('rejects on_hold (portal-only value, not in the backend vocabulary)', async () => {
    expect(await errorsFor({ ...base, status: 'on_hold' })).toContain('status');
  });

  it('requires a positive version for compare-and-set', async () => {
    expect(
      await errorsFor({ intent_id: base.intent_id, status: 'open' }),
    ).toContain('version');
    expect(await errorsFor({ ...base, status: 'open', version: 0 })).toContain(
      'version',
    );
  });

  it('accepts only an opaque evidence reference', async () => {
    expect(
      await errorsFor({
        ...base,
        status: 'closed',
        evidence_ref: 'case-2026.11:42',
      }),
    ).toEqual([]);
    expect(
      await errorsFor({
        ...base,
        status: 'closed',
        evidence_ref: 'https://x.test/?token=1',
      }),
    ).toContain('evidence_ref');
  });
});
