import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  CompleteSessionDto,
  CancelSessionDto,
  FollowUpDto,
} from './session-action.dto';

async function errorsFor<T extends object>(
  cls: new () => T,
  payload: Record<string, unknown>,
) {
  const dto = plainToInstance(cls, payload);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.flatMap((e) =>
    Object.keys(e.constraints ?? {}).map(() => e.property),
  );
}

describe('session-action DTOs', () => {
  it('CompleteSessionDto accepts empty and full payloads', async () => {
    expect(await errorsFor(CompleteSessionDto, {})).toEqual([]);
    expect(
      await errorsFor(CompleteSessionDto, {
        summary: 's',
        recommendations: 'r',
      }),
    ).toEqual([]);
  });

  it('CancelSessionDto accepts empty and an optional reason', async () => {
    expect(await errorsFor(CancelSessionDto, {})).toEqual([]);
    expect(await errorsFor(CancelSessionDto, { reason: 'no show' })).toEqual(
      [],
    );
  });

  it('FollowUpDto requires an ISO followUpDate', async () => {
    expect(await errorsFor(FollowUpDto, {})).toContain('followUpDate');
    expect(await errorsFor(FollowUpDto, { followUpDate: 'soon' })).toContain(
      'followUpDate',
    );
    expect(
      await errorsFor(FollowUpDto, { followUpDate: '2026-06-18' }),
    ).toEqual([]);
  });
});
