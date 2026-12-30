import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { TertiaryAttendanceCaptureRemarkDto } from './capture-remark.dto';
import {
  TertiaryAttendanceNfcBatchSubmitDto,
  TertiaryAttendanceNfcSignalDto,
} from './evidence-nfc.dto';
import {
  TertiaryAttendanceDraftSessionDto,
  TertiaryAttendanceSessionBatchDraftDto,
  TertiaryAttendanceSessionBatchPublishDto,
} from './session-batch.dto';
import { TertiaryAttendanceSessionCorrectionDto } from './session-correction.dto';
import {
  TertiaryAttendanceRosterQueryDto,
  TertiaryAttendanceSessionsQueryDto,
} from './session-query.dto';

/** Coercion and refusal exactly as the global ValidationPipe (transform: true) applies them. */
const ID = '22222222-2222-4222-8222-222222222222';

function failed<T extends object>(
  cls: new () => T,
  plain: Record<string, unknown>,
) {
  const dto = plainToInstance(cls, plain);
  return { dto, props: validateSync(dto).map((e) => e.property) };
}

describe('tertiary attendance DTO coercion', () => {
  it('remark prior_version: null skips the integer rule, a value must be an integer', () => {
    const base = {
      organization_id: ID,
      purpose: 'pastoral',
      audience: 'staff',
      text: 'note',
      intent_id: 'intent-0001',
    };
    expect(
      failed(TertiaryAttendanceCaptureRemarkDto, {
        ...base,
        prior_version: null,
      }).props,
    ).not.toContain('prior_version');
    expect(
      failed(TertiaryAttendanceCaptureRemarkDto, { ...base, prior_version: 2 })
        .props,
    ).not.toContain('prior_version');
    expect(
      failed(TertiaryAttendanceCaptureRemarkDto, {
        ...base,
        prior_version: 1.5,
      }).props,
    ).toContain('prior_version');
    expect(
      failed(TertiaryAttendanceCaptureRemarkDto, { ...base }).props,
    ).toContain('prior_version');
  });

  it('nfc batch signals are nested and validated', () => {
    const out = failed(TertiaryAttendanceNfcBatchSubmitDto, {
      intent_id: ID,
      organization_id: ID,
      reader_id: ID,
      session_id: ID,
      tamper_evident: true,
      signals: [{ sequence: -1 }],
    });
    expect(out.dto.signals[0]).toBeInstanceOf(TertiaryAttendanceNfcSignalDto);
    expect(out.props).toEqual(['signals']);
  });

  it('batch draft/publish coerce timetable_version and nest sessions', () => {
    const draft = failed(TertiaryAttendanceSessionBatchDraftDto, {
      intent_id: ID,
      organization_id: ID,
      offering_id: ID,
      period_id: ID,
      timetable_version: '3',
      sessions: [{ staff_id: 'bad' }],
    });
    expect(draft.dto.timetable_version).toBe(3);
    expect(draft.dto.sessions[0]).toBeInstanceOf(
      TertiaryAttendanceDraftSessionDto,
    );
    expect(draft.props).toEqual(['sessions']);
    const publish = failed(TertiaryAttendanceSessionBatchPublishDto, {
      intent_id: ID,
      organization_id: ID,
      timetable_version: '7',
    });
    expect(publish.dto.timetable_version).toBe(7);
    expect(publish.props).toEqual([]);
    expect(
      failed(TertiaryAttendanceSessionBatchPublishDto, {
        intent_id: ID,
        organization_id: ID,
        timetable_version: '0',
      }).props,
    ).toEqual(['timetable_version']);
  });

  it('correction reason is trimmed; whitespace-only is refused; non-strings pass through to IsString', () => {
    const base = { intent_id: ID, organization_id: ID, to_state: 'cancelled' };
    const ok = failed(TertiaryAttendanceSessionCorrectionDto, {
      ...base,
      reason: '  storm  ',
    });
    expect(ok.dto.reason).toBe('storm');
    expect(ok.props).toEqual([]);
    expect(
      failed(TertiaryAttendanceSessionCorrectionDto, { ...base, reason: '   ' })
        .props,
    ).toEqual(['reason']);
    const num = failed(TertiaryAttendanceSessionCorrectionDto, {
      ...base,
      reason: 5,
    });
    expect(num.dto.reason).toBe(5);
    expect(num.props).toEqual(['reason']);
  });

  it('session and roster limit strings are coerced and bounded', () => {
    const q = failed(TertiaryAttendanceSessionsQueryDto, {
      organization_id: ID,
      limit: '50',
    });
    expect(q.dto.limit).toBe(50);
    expect(q.props).toEqual([]);
    expect(
      failed(TertiaryAttendanceRosterQueryDto, {
        organization_id: ID,
        limit: '101',
      }).props,
    ).toEqual(['limit']);
  });
});
