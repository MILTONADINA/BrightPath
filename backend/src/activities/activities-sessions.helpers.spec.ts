import {
  toSessionDate,
  toSessionTime,
  durationMinutes,
  toSessionResponse,
} from './activities-sessions.helpers';

describe('activities-sessions.helpers', () => {
  describe('toSessionDate', () => {
    it('parses a YYYY-MM-DD into a UTC-midnight Date', () => {
      expect(toSessionDate('2026-03-25').toISOString()).toBe(
        '2026-03-25T00:00:00.000Z',
      );
    });

    it('truncates a full ISO string to the date part', () => {
      expect(toSessionDate('2026-03-25T14:30:00Z').toISOString()).toBe(
        '2026-03-25T00:00:00.000Z',
      );
    });
  });

  describe('toSessionTime', () => {
    it('parses HH:mm into a 1970-epoch Date', () => {
      expect(toSessionTime('14:00').toISOString()).toBe(
        '1970-01-01T14:00:00.000Z',
      );
    });

    it('accepts HH:mm:ss', () => {
      expect(toSessionTime('14:30:15').toISOString()).toBe(
        '1970-01-01T14:30:15.000Z',
      );
    });
  });

  describe('durationMinutes', () => {
    it('computes whole minutes between two times', () => {
      expect(durationMinutes('14:00', '15:30')).toBe(90);
    });

    it('returns null when either time is missing', () => {
      expect(durationMinutes(undefined, '15:30')).toBeNull();
      expect(durationMinutes('14:00', undefined)).toBeNull();
      expect(durationMinutes(undefined, undefined)).toBeNull();
    });

    it('returns null when end is not after start', () => {
      expect(durationMinutes('15:30', '14:00')).toBeNull();
      expect(durationMinutes('14:00', '14:00')).toBeNull();
    });
  });

  describe('toSessionResponse', () => {
    const baseRow = {
      id: 's1',
      tenant_id: 't1',
      activity_id: 'a1',
      session_date: new Date('2026-03-25T00:00:00Z'),
      session_time: new Date('1970-01-01T14:00:00Z'),
      duration_minutes: 90,
      location: 'Gym',
      description: 'Bring water',
      status: 'completed',
      outcome: 'won-3-1-outcome-tag',
      attendance_taken: false,
      created_at: new Date('2026-03-20T10:00:00Z'),
      updated_at: new Date('2026-03-21T11:00:00Z'),
      extra_curricular_activities: { id: 'a1' } as never,
    };

    it('emits both real columns and the portal wire vocabulary', () => {
      const out = toSessionResponse(baseRow as never);
      expect(out).toMatchObject({
        id: 's1',
        session_date: '2026-03-25',
        session_time: '14:00',
        start_time: '14:00',
        end_time: '15:30',
        duration_minutes: 90,
        location: 'Gym',
        description: 'Bring water',
        notes: 'Bring water',
        outcome: 'won-3-1-outcome-tag',
        status: 'completed',
        attendance_taken: false,
        created_at: '2026-03-20T10:00:00.000Z',
        updated_at: '2026-03-21T11:00:00.000Z',
      });
    });

    it('nulls start/end when session_time and duration are absent', () => {
      const out = toSessionResponse({
        ...baseRow,
        session_time: null,
        duration_minutes: null,
        created_at: new Date('2026-03-20T10:00:00.000Z'),
        updated_at: new Date('2026-03-21T11:00:00.000Z'),
      } as never);
      expect(out.start_time).toBeNull();
      expect(out.session_time).toBeNull();
      expect(out.end_time).toBeNull();
      // created_at/updated_at are NOT NULL columns: always an ISO string.
      expect(out.created_at).toBe('2026-03-20T10:00:00.000Z');
      expect(out.updated_at).toBe('2026-03-21T11:00:00.000Z');
    });

    it('nulls end_time when a start exists but duration is null', () => {
      const out = toSessionResponse({
        ...baseRow,
        duration_minutes: null,
      } as never);
      expect(out.start_time).toBe('14:00');
      expect(out.end_time).toBeNull();
    });
  });
});
