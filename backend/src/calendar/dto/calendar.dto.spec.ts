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

  it('should validate UpcomingEventsQueryDto Transform', async () => { const { plainToInstance } = require('class-transformer'); const { validate } = require('class-validator'); const { UpcomingEventsQueryDto } = require('./calendar.dto'); const dto = plainToInstance(UpcomingEventsQueryDto, { limit: '5' }); const errors = await validate(dto); expect(errors).toHaveLength(0); });
  it('should validate CreateAcademicYearCalendarDto terms', async () => { const { plainToInstance } = require('class-transformer'); const { validate } = require('class-validator'); const { CreateAcademicYearCalendarDto } = require('./calendar.dto'); const dto = plainToInstance(CreateAcademicYearCalendarDto, { name: '2026', startDate: '2026-01-15', endDate: '2026-12-10', terms: [{ name: 'T1', startDate: '2026-01-15', endDate: '2026-04-10' }] }); const errors = await validate(dto); expect(errors).toHaveLength(0); });

});
