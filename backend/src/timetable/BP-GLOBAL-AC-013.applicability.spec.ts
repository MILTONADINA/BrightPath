import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import {
  TimetableVersionPublishDto,
  TimetableVersionWithdrawDto,
} from './dto/timetable-version.dto';
import {
  TIMETABLE_APPLICABILITY,
  TIMETABLE_GLOBAL_CRITERIA,
  timetablePendingCriteria,
  timetableRowActivatable,
} from './timetable-applicability.register';

const ac = (...n: number[]) =>
  n.map((i) => `BP_GLOBAL_AC_${String(i).padStart(3, '0')}`);

describe('BP-GLOBAL-AC-013 FR-018 per-row global acceptance applicability', () => {
  // NOT_PROVEN for FR-018: the register is a transcription and nothing consumes it, so no
  // activation refusal is enforced; the spec table is outside the backend-only mount.
  it('BP-GLOBAL-AC-013 FR-018 register transcription: the four timetable rows are PENDING only on AC-005, the three blueprint rows on AC-001..012, every other cell APPLIES and a PENDING row is never activatable', () => {
    for (const id of [
      'BP-TIMETABLE-DRAFT-001',
      'BP-TIMETABLE-PUBLISH-001',
      'BP-TIMETABLE-VIEW-001',
      'BP-TIMETABLE-WITHDRAW-001',
    ]) {
      expect(timetablePendingCriteria(id)).toEqual(ac(5));
      expect(
        TIMETABLE_APPLICABILITY[id as keyof typeof TIMETABLE_APPLICABILITY]
          .cells.BP_GLOBAL_AC_013,
      ).toBe('APPLIES');
      expect(timetableRowActivatable(id)).toBe(false);
    }
    for (const id of [
      'BP-BLUEPRINT-0514-001',
      'BP-BLUEPRINT-0515-001',
      'BP-BLUEPRINT-0516-001',
    ]) {
      expect(timetablePendingCriteria(id)).toEqual(
        ac(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12),
      );
      expect(
        TIMETABLE_APPLICABILITY[id as keyof typeof TIMETABLE_APPLICABILITY]
          .cells.BP_GLOBAL_AC_013,
      ).toBe('APPLIES');
      expect(timetableRowActivatable(id)).toBe(false);
    }
    expect(TIMETABLE_GLOBAL_CRITERIA).toHaveLength(13);
    expect(timetablePendingCriteria('BP-UNKNOWN-001')).toBeNull();
    expect(timetableRowActivatable('BP-UNKNOWN-001')).toBe(false);
  });

  it('BP-GLOBAL-AC-013 FR-018: AC-004 one logical intent_id is required to publish and to withdraw', () => {
    const missing = (cls: new () => object, raw: object) =>
      validateSync(plainToInstance(cls, raw)).map((e) => e.property);
    expect(missing(TimetableVersionPublishDto, { base_version: 1 })).toContain(
      'intent_id',
    );
    expect(
      missing(TimetableVersionWithdrawDto, {
        base_version: 0,
        effective_at: '2026-12-01T08:00:00Z',
        reason: 'x',
      }),
    ).toContain('intent_id');
    expect(
      missing(TimetableVersionPublishDto, {
        intent_id: '00000000-0000-4000-8000-0000000000f3',
        base_version: 1,
      }),
    ).toEqual([]);
  });
});
