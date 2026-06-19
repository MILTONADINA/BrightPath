import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  AddEventAttendeesDto,
  CreateEventReminderDto,
  EventAttendeeItemDto,
  UpdateEventAttendeeDto,
} from './misc-events.dto';

const UUID = '11111111-1111-4111-8111-111111111111';

describe('AddEventAttendeesDto', () => {
  it('validates nested attendee items via @Type', async () => {
    const dto = plainToInstance(AddEventAttendeesDto, {
      attendees: [
        {
          user_id: UUID,
          attendee_type: 'staff',
          response_status: 'pending',
          attended: false,
        },
      ],
    });
    expect(dto.attendees[0]).toBeInstanceOf(EventAttendeeItemDto);
    expect(await validate(dto)).toHaveLength(0);
  });

  it('reports nested errors for an invalid attendee', async () => {
    const dto = plainToInstance(AddEventAttendeesDto, {
      attendees: [{ user_id: 'not-uuid', attendee_type: 123 }],
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'attendees')).toBeDefined();
  });

  it('rejects a non-array attendees value', async () => {
    const dto = plainToInstance(AddEventAttendeesDto, { attendees: 'nope' });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'attendees')).toBeDefined();
  });

  // R14-04: each element fans out one concurrent INSERT; the array is bounded
  // 1..100 so one request cannot fire thousands of concurrent writes.
  const makeAttendees = (n: number) =>
    Array.from({ length: n }, () => ({ attendee_type: 'staff' }));

  it('rejects an empty attendees array (ArrayMinSize)', async () => {
    const dto = plainToInstance(AddEventAttendeesDto, { attendees: [] });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'attendees')).toBeDefined();
  });

  it('rejects an attendees array above the 100 cap (ArrayMaxSize)', async () => {
    const dto = plainToInstance(AddEventAttendeesDto, {
      attendees: makeAttendees(101),
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'attendees')).toBeDefined();
  });

  it('accepts an attendees array at the boundary (100)', async () => {
    const dto = plainToInstance(AddEventAttendeesDto, {
      attendees: makeAttendees(100),
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'attendees')).toBeUndefined();
  });
});

describe('EventAttendeeItemDto', () => {
  it('passes with only the required attendee_type', async () => {
    const dto = plainToInstance(EventAttendeeItemDto, {
      attendee_type: 'parent',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a non-boolean attended flag', async () => {
    const dto = plainToInstance(EventAttendeeItemDto, {
      attendee_type: 'parent',
      attended: 'yes',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'attended')).toBeDefined();
  });
});

describe('UpdateEventAttendeeDto', () => {
  it('accepts an empty update', async () => {
    expect(
      await validate(plainToInstance(UpdateEventAttendeeDto, {})),
    ).toHaveLength(0);
  });

  it('rejects a too-long response_status', async () => {
    const dto = plainToInstance(UpdateEventAttendeeDto, {
      response_status: 'x'.repeat(51),
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'response_status')).toBeDefined();
  });
});

describe('CreateEventReminderDto', () => {
  it('passes with a valid date and channel', async () => {
    const dto = plainToInstance(CreateEventReminderDto, {
      remindAt: '2026-04-10T08:00:00Z',
      channel: 'email',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects an invalid date and unknown channel', async () => {
    const dto = plainToInstance(CreateEventReminderDto, {
      remindAt: 'bad',
      channel: 'pigeon',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'remindAt')).toBeDefined();
    expect(errors.find((e) => e.property === 'channel')).toBeDefined();
  });
});
