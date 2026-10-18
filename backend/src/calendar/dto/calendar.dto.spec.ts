import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CreateCalendarEventDto,
  UpdateCalendarEventDto,
  CheckConflictsDto,
} from './calendar.dto';

describe('CreateCalendarEventDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(CreateCalendarEventDto, {
      title: 'Staff Meeting',
      startDate: '2026-03-25T09:00:00Z',
      endDate: '2026-03-25T10:00:00Z',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail without title', async () => {
    const dto = plainToInstance(CreateCalendarEventDto, {
      startDate: '2026-03-25T09:00:00Z',
      endDate: '2026-03-25T10:00:00Z',
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  // R40-01: the create dialog DEFAULTS to 'custom' and also offers term_start/
  // term_end/sports/cultural/assembly — the narrow enum 400'd those. The widened
  // allowlist must accept every type the UI offers.
  it.each([
    'academic',
    'holiday',
    'exam',
    'event',
    'meeting',
    'term_start',
    'term_end',
    'sports',
    'cultural',
    'custom',
    'assembly',
  ])('accepts the UI event type %s (R40-01)', async (type) => {
    const dto = plainToInstance(CreateCalendarEventDto, {
      title: 'Event',
      startDate: '2026-03-25T09:00:00Z',
      endDate: '2026-03-25T10:00:00Z',
      type,
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'type')).toBeUndefined();
  });

  it('still rejects a genuinely-invalid event type (R40-01)', async () => {
    const dto = plainToInstance(CreateCalendarEventDto, {
      title: 'Event',
      startDate: '2026-03-25T09:00:00Z',
      endDate: '2026-03-25T10:00:00Z',
      type: 'definitely-not-a-real-type',
    });
    const errors = await validate(dto);
    const typeError = errors.find((e) => e.property === 'type');
    expect(typeError).toBeDefined();
    expect(typeError?.constraints).toHaveProperty('isEnum');
  });
});

describe('CheckConflictsDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(CheckConflictsDto, {
      startDate: '2026-03-25T09:00:00Z',
      endDate: '2026-03-25T10:00:00Z',
      attendees: ['550e8400-e29b-41d4-a716-446655440000'],
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  // R13-03 (sibling): cap the conflict-check attendee list.
  it('rejects CheckConflictsDto attendees exceeding the 200-item cap', async () => {
    const uuid = '550e8400-e29b-41d4-a716-446655440000';
    const dto = plainToInstance(CheckConflictsDto, {
      startDate: '2026-03-25T09:00:00Z',
      endDate: '2026-03-25T10:00:00Z',
      attendees: Array.from({ length: 201 }, () => uuid),
    });
    const errors = await validate(dto);
    const attErr = errors.find((e) => e.property === 'attendees');
    expect(attErr?.constraints?.arrayMaxSize).toBeDefined();
  });

  it('should validate UpcomingEventsQueryDto Transform', async () => {
    const { plainToInstance } = require('class-transformer');
    const { validate } = require('class-validator');
    const { UpcomingEventsQueryDto } = require('./calendar.dto');
    const dto = plainToInstance(UpcomingEventsQueryDto, { limit: '5' });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('R75: UpcomingEventsQueryDto caps limit at 100 (CLAUDE.md pagination bound)', async () => {
    const { plainToInstance } = require('class-transformer');
    const { validate } = require('class-validator');
    const { UpcomingEventsQueryDto } = require('./calendar.dto');
    // At the cap is accepted…
    expect(
      await validate(plainToInstance(UpcomingEventsQueryDto, { limit: '100' })),
    ).toHaveLength(0);
    // …above it is REJECTED rather than silently truncated by the service slice.
    const over = await validate(
      plainToInstance(UpcomingEventsQueryDto, { limit: '5000' }),
    );
    expect(
      over.find((e: { property: string }) => e.property === 'limit')
        ?.constraints?.max,
    ).toBeDefined();
  });
  it('should validate CreateAcademicYearCalendarDto terms', async () => {
    const { plainToInstance } = require('class-transformer');
    const { validate } = require('class-validator');
    const { CreateAcademicYearCalendarDto } = require('./calendar.dto');
    const dto = plainToInstance(CreateAcademicYearCalendarDto, {
      name: '2026',
      startDate: '2026-01-15',
      endDate: '2026-12-10',
      terms: [{ name: 'T1', startDate: '2026-01-15', endDate: '2026-04-10' }],
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  // R13-03: terms drives one awaited DB insert per element — reject an
  // oversized array so a single request cannot fan out thousands of writes.
  it('rejects CreateAcademicYearCalendarDto terms exceeding the 20-item cap', async () => {
    const { plainToInstance } = require('class-transformer');
    const { validate } = require('class-validator');
    const { CreateAcademicYearCalendarDto } = require('./calendar.dto');
    const term = {
      name: 'T',
      startDate: '2026-01-15',
      endDate: '2026-04-10',
    };
    const dto = plainToInstance(CreateAcademicYearCalendarDto, {
      name: '2026',
      startDate: '2026-01-15',
      endDate: '2026-12-10',
      terms: Array.from({ length: 21 }, () => ({ ...term })),
    });
    const errors = await validate(dto);
    const termsError = errors.find((e: any) => e.property === 'terms');
    expect(termsError).toBeDefined();
    expect(termsError?.constraints?.arrayMaxSize).toBeDefined();
  });

  it('accepts CreateAcademicYearCalendarDto terms at the 20-item cap', async () => {
    const { plainToInstance } = require('class-transformer');
    const { validate } = require('class-validator');
    const { CreateAcademicYearCalendarDto } = require('./calendar.dto');
    const dto = plainToInstance(CreateAcademicYearCalendarDto, {
      name: '2026',
      startDate: '2026-01-15',
      endDate: '2026-12-10',
      terms: Array.from({ length: 20 }, () => ({
        name: 'T',
        startDate: '2026-01-15',
        endDate: '2026-04-10',
      })),
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  // R13-03: the term name is written verbatim to the DB + iCal export — bound it.
  it('rejects an academic-year term name longer than 200 chars', async () => {
    const { plainToInstance } = require('class-transformer');
    const { validate } = require('class-validator');
    const { CreateAcademicYearCalendarDto } = require('./calendar.dto');
    const dto = plainToInstance(CreateAcademicYearCalendarDto, {
      name: '2026',
      startDate: '2026-01-15',
      endDate: '2026-12-10',
      terms: [
        {
          name: 'x'.repeat(201),
          startDate: '2026-01-15',
          endDate: '2026-04-10',
        },
      ],
    });
    const errors = await validate(dto);
    // ValidateNested surfaces the child failure on the `terms` property.
    const termsError = errors.find((e: any) => e.property === 'terms');
    expect(termsError).toBeDefined();
  });

  // === Branch coverage: optional property arms ===
  it('accepts object metadata on create', async () => {
    const dto = plainToInstance(CreateCalendarEventDto, {
      title: 'Metadata event',
      startDate: '2026-03-25T09:00:00Z',
      endDate: '2026-03-25T10:00:00Z',
      metadata: { key: 'value' },
    });
    const errors = await validate(dto);
    expect(
      errors.filter((error) => error.property === 'metadata'),
    ).toHaveLength(0);
  });

  it('validates without metadata (L62 arm=1)', () => {
    const dto = new CreateCalendarEventDto();
    expect((dto as any).metadata).toBeUndefined();
  });

  it('rejects scalar metadata on update', async () => {
    const dto = plainToInstance(UpdateCalendarEventDto, {
      metadata: 'not-an-object',
    });
    const errors = await validate(dto);
    expect(errors.some((error) => error.property === 'metadata')).toBe(true);
  });

  it('validates without metadata (L104 arm=1)', () => {
    const dto = new CreateCalendarEventDto();
    expect((dto as any).metadata).toBeUndefined();
  });

  // Branch coverage: L62 arm=0/1 — metadata present/absent on CreateCalendarEventDto
  it('should accept CreateCalendarEventDto with metadata object', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./calendar.dto');
    const dto = plainToInstance(m.CreateCalendarEventDto, {
      title: 'Event',
      start_date: '2024-01-01',
      end_date: '2024-01-02',
      metadata: { location: 'Hall A' },
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'metadata')).toHaveLength(0);
  });

  it('should accept CreateCalendarEventDto without metadata', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./calendar.dto');
    const dto = plainToInstance(m.CreateCalendarEventDto, {
      title: 'Event',
      start_date: '2024-01-01',
      end_date: '2024-01-02',
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'metadata')).toHaveLength(0);
  });

  // Branch coverage: L104 arm=0/1 — metadata on UpdateCalendarEventDto
  it('should accept UpdateCalendarEventDto with metadata', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./calendar.dto');
    const dto = plainToInstance(m.UpdateCalendarEventDto, {
      metadata: { updated: true },
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'metadata')).toHaveLength(0);
  });

  it('should accept UpdateCalendarEventDto without metadata', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./calendar.dto');
    const dto = plainToInstance(m.UpdateCalendarEventDto, {});
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'metadata')).toHaveLength(0);
  });

  // === R22-01: the update DTO must mirror the create-DTO bounds so an update
  // cannot bypass the constraints enforced on create. ===

  it('rejects UpdateCalendarEventDto description longer than 5000 chars', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./calendar.dto');
    const dto = plainToInstance(m.UpdateCalendarEventDto, {
      description: 'x'.repeat(5001),
    });
    const errors = await validate(dto);
    const descErr = errors.find((e) => e.property === 'description');
    expect(descErr?.constraints?.maxLength).toBeDefined();
  });

  it('accepts UpdateCalendarEventDto description at the 5000-char cap', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./calendar.dto');
    const dto = plainToInstance(m.UpdateCalendarEventDto, {
      description: 'x'.repeat(5000),
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'description')).toHaveLength(0);
  });

  it('rejects UpdateCalendarEventDto type outside the create allowlist', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./calendar.dto');
    const dto = plainToInstance(m.UpdateCalendarEventDto, {
      type: 'not-a-real-type',
    });
    const errors = await validate(dto);
    const typeErr = errors.find((e) => e.property === 'type');
    expect(typeErr?.constraints?.isEnum).toBeDefined();
  });

  it('accepts UpdateCalendarEventDto type within the create allowlist', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./calendar.dto');
    const dto = plainToInstance(m.UpdateCalendarEventDto, {
      type: 'meeting',
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'type')).toHaveLength(0);
  });

  it('rejects UpdateCalendarEventDto location longer than 200 chars', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./calendar.dto');
    const dto = plainToInstance(m.UpdateCalendarEventDto, {
      location: 'x'.repeat(201),
    });
    const errors = await validate(dto);
    const locErr = errors.find((e) => e.property === 'location');
    expect(locErr?.constraints?.maxLength).toBeDefined();
  });

  it('accepts UpdateCalendarEventDto location at the 200-char cap', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./calendar.dto');
    const dto = plainToInstance(m.UpdateCalendarEventDto, {
      location: 'x'.repeat(200),
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'location')).toHaveLength(0);
  });
});
