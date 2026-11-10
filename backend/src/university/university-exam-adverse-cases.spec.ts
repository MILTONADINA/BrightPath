import { ConflictException } from '@nestjs/common';
import {
  assertRegistrationWindowOpen,
  type ExamPeriodWindowRow,
} from './university-exam-period-window.helper';
import { projectOperational } from './university-exam-accommodation.helper';
import { assertNoSelfVenueConflicts } from './university-exam-schedule-version.helper';

/**
 * FR-022 / US-87.13 adverse cases that have a source in this repository. Each
 * case asserts the exact refusal or recovery for a concurrent or boundary
 * condition, driven through the pure rules the services call. Cases whose source
 * does not exist here are listed as gaps in PR-NOTES.md, not asserted.
 */
describe('FR-022 adverse cases with an in-repo source', () => {
  const OPENS = new Date('2026-11-01T00:00:00.000Z');
  const CLOSES = new Date('2026-11-30T00:00:00.000Z');

  const period = (overrides: Partial<ExamPeriodWindowRow> = {}) =>
    ({
      status: 'published',
      window_opens_at: OPENS,
      window_closes_at: CLOSES,
      window_start_inclusive: true,
      window_end_inclusive: false,
      ...overrides,
    }) as ExamPeriodWindowRow;

  describe('window boundary (FR-003 stored boundary policy)', () => {
    it('window boundary: registration at the exact closing instant is refused under the default half-open policy', () => {
      expect(() => assertRegistrationWindowOpen(period(), CLOSES)).toThrow(
        ConflictException,
      );
      expect(() => assertRegistrationWindowOpen(period(), CLOSES)).toThrow(
        'Registration is outside the exam period window',
      );
    });

    it('window boundary: the opening instant is accepted when the start is inclusive', () => {
      expect(() => assertRegistrationWindowOpen(period(), OPENS)).not.toThrow();
    });

    it('window boundary: an inclusive end stored on the row admits the closing instant', () => {
      expect(() =>
        assertRegistrationWindowOpen(
          period({ window_end_inclusive: true }),
          CLOSES,
        ),
      ).not.toThrow();
    });

    it('window boundary: a draft period refuses registration even inside its window', () => {
      expect(() =>
        assertRegistrationWindowOpen(
          period({ status: 'draft' }),
          new Date('2026-11-10T00:00:00.000Z'),
        ),
      ).toThrow('Exam period is not open for registration');
    });
  });

  describe('venue race (FR-012 self-conflict between members of one version)', () => {
    it('venue race: two slots in one venue over an overlapping interval refuse the whole version', () => {
      const slots = [
        {
          id: 'slot-a',
          exam_venue_id: 'venue-1',
          start_instant: new Date('2026-11-20T09:00:00.000Z'),
          end_instant: new Date('2026-11-20T11:00:00.000Z'),
        },
        {
          id: 'slot-b',
          exam_venue_id: 'venue-1',
          start_instant: new Date('2026-11-20T10:30:00.000Z'),
          end_instant: new Date('2026-11-20T12:00:00.000Z'),
        },
      ];
      expect(() => assertNoSelfVenueConflicts(slots)).toThrow(
        'Schedule version has a venue conflict between two slots; nothing published',
      );
    });

    it('venue race: back-to-back slots in one venue do not conflict under the half-open interval', () => {
      const slots = [
        {
          id: 'slot-a',
          exam_venue_id: 'venue-1',
          start_instant: new Date('2026-11-20T09:00:00.000Z'),
          end_instant: new Date('2026-11-20T11:00:00.000Z'),
        },
        {
          id: 'slot-b',
          exam_venue_id: 'venue-1',
          start_instant: new Date('2026-11-20T11:00:00.000Z'),
          end_instant: new Date('2026-11-20T12:00:00.000Z'),
        },
      ];
      expect(() => assertNoSelfVenueConflicts(slots)).not.toThrow();
    });
  });

  describe('accommodation disclosure and stale decisions (FR-019)', () => {
    const seat = { registration_id: 'reg-1', seat_number: 7 };

    it('accommodation disclosure: a withdrawn decision projects no adjustment, so a stale adjustment is not applied', () => {
      const projected = projectOperational(seat, {
        decision_status: 'withdrawn',
        operational_adjustments: ['extra_time'],
        decision_version: 3,
      });
      expect(projected).toEqual({
        registration_id: 'reg-1',
        seat_number: 7,
        status: 'withdrawn',
        operational_adjustments: [],
        decision_version: 3,
      });
    });

    it('accommodation disclosure: a non-vocabulary basis is never projected to schedulers or invigilators', () => {
      const projected = projectOperational(seat, {
        decision_status: 'approved',
        operational_adjustments: ['extra_time', 'clinical_diagnosis_code'],
        decision_version: 4,
      });
      expect(projected.operational_adjustments).toEqual(['extra_time']);
      expect(JSON.stringify(projected)).not.toContain(
        'clinical_diagnosis_code',
      );
    });
  });
});
