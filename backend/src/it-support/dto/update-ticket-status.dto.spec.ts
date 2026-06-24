import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  TICKET_STATUSES,
  UpdateTicketStatusDto,
} from './update-ticket-status.dto';

async function errorsFor(payload: Record<string, unknown>) {
  const dto = plainToInstance(UpdateTicketStatusDto, payload);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.flatMap((e) =>
    Object.keys(e.constraints ?? {}).map(() => e.property),
  );
}

describe('UpdateTicketStatusDto', () => {
  it.each(TICKET_STATUSES)('accepts the valid status "%s"', async (status) => {
    expect(await errorsFor({ status })).toEqual([]);
  });

  // Root cause: an out-of-vocabulary status was previously persisted verbatim and
  // escaped every getStats aggregation bucket (open/in_progress/resolved). @IsIn
  // must now reject it with a 400.
  it('rejects an out-of-vocabulary status', async () => {
    expect(await errorsFor({ status: 'foobar' })).toContain('status');
  });

  it('rejects a non-string status', async () => {
    expect(await errorsFor({ status: 123 })).toContain('status');
  });

  it('rejects a missing status', async () => {
    expect(await errorsFor({})).toContain('status');
  });

  // forbidNonWhitelisted: only status is a valid field.
  it('rejects an unknown extra property', async () => {
    expect(
      await errorsFor({ status: 'open', resolved_at: 'now' }),
    ).toContain('resolved_at');
  });
});
