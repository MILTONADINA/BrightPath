import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  CompleteSessionDto,
  CounselingCancelSessionDto,
  FollowUpDto,
  AddSessionNoteDto,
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

  it('CounselingCancelSessionDto accepts empty and an optional reason', async () => {
    expect(await errorsFor(CounselingCancelSessionDto, {})).toEqual([]);
    expect(
      await errorsFor(CounselingCancelSessionDto, { reason: 'no show' }),
    ).toEqual([]);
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

  it('AddSessionNoteDto requires a valid note_type and non-empty content', async () => {
    expect(
      await errorsFor(AddSessionNoteDto, {
        note_type: 'observation',
        content: 'Improved',
      }),
    ).toEqual([]);
    expect(
      await errorsFor(AddSessionNoteDto, { note_type: 'x', content: 'c' }),
    ).toContain('note_type');
    expect(
      await errorsFor(AddSessionNoteDto, {
        note_type: 'progress',
        content: '',
      }),
    ).toContain('content');
    expect(
      await errorsFor(AddSessionNoteDto, {
        note_type: 'intervention',
        content: 'a'.repeat(5001),
      }),
    ).toContain('content');
  });
});
