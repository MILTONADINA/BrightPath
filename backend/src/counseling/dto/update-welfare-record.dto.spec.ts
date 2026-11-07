import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateWelfareRecordDto } from './update-welfare-record.dto';
import { WelfareStatus } from './create-welfare-record.dto';

async function errorsFor(payload: Record<string, unknown>) {
  const dto = plainToInstance(UpdateWelfareRecordDto, payload);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.flatMap((e) =>
    Object.keys(e.constraints ?? {}).map(() => e.property),
  );
}

describe('UpdateWelfareRecordDto', () => {
  it('accepts each canonical status', async () => {
    expect(Object.values(WelfareStatus).length).toBeGreaterThan(0);
    for (const status of Object.values(WelfareStatus)) {
      expect(await errorsFor({ status })).toEqual([]);
    }
  });

  it('accepts an optional resolved_by', async () => {
    expect(
      await errorsFor({ status: WelfareStatus.RESOLVED, resolved_by: 'Head' }),
    ).toEqual([]);
  });

  it('requires status', async () => {
    expect(await errorsFor({})).toContain('status');
  });

  it('rejects an unknown status (e.g. in_progress)', async () => {
    expect(await errorsFor({ status: 'in_progress' })).toContain('status');
  });

  it('rejects non-whitelisted fields', async () => {
    expect(
      (await errorsFor({ status: WelfareStatus.OPEN, tenant_id: 'x' })).length,
    ).toBeGreaterThan(0);
  });
});
