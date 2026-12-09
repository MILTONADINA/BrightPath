import { ConflictException } from '@nestjs/common';
import {
  assertRegistrationWindowOpen,
  type ExamPeriodWindowRow,
} from './university-exam-period-window.helper';
import { projectOperational } from './university-exam-accommodation.helper';

/**
 * FR-022 / US-87.13 adverse cases that have a source in this repository. Each
 * case asserts the exact refusal or recovery for a concurrent or boundary
 * condition, driven through the pure rules the services call (the venue race case lives in university-exam-schedule-version.service.spec.ts, driven through publishVersion). Cases whose source
 * does not exist here are listed as gaps in docs/history/PR-NOTES.md, not asserted.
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
