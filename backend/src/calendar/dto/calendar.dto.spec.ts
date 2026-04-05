import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateCalendarEventDto, CheckConflictsDto } from './calendar.dto';

describe('CreateCalendarEventDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(CreateCalendarEventDto, {
      title: 'Staff Meeting', startDate: '2026-03-25T09:00:00Z', endDate: '2026-03-25T10:00:00Z',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail without title', async () => {
    const dto = plainToInstance(CreateCalendarEventDto, { startDate: '2026-03-25T09:00:00Z', endDate: '2026-03-25T10:00:00Z' });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });
});

describe('CheckConflictsDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(CheckConflictsDto, {
      startDate: '2026-03-25T09:00:00Z', endDate: '2026-03-25T10:00:00Z',
      attendees: ['550e8400-e29b-41d4-a716-446655440000'],
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});
