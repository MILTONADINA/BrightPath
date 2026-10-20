import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { randomUUID } from 'node:crypto';
import { getMetadataStorage } from 'class-validator';
import {
  WL_CODES,
  WlPolicyError,
} from '../../common/graph-work-and-leave-policy-helper';
import { WorkAndLeaveController } from '../work-and-leave.controller';
import * as D from './work-and-leave.dto';
import {
  intent,
  uniqueError,
  validates,
} from '../../../test/support/work-and-leave-memory-db';

/**
 * The feature 43 request contract: every effectful body carries an intent id,
 * unknown fields are refused (forbidNonWhitelisted), and a database refusal
 * leaves the API as an explicit, code-bearing answer.
 */
const id = () => randomUUID();
const accepts = (dto: new () => unknown, body: object) =>
  expect(validates(dto, body)).resolves.toBeInstanceOf(dto);
const refuses = (dto: new () => unknown, body: object) =>
  expect(validates(dto, body)).rejects.toBeInstanceOf(BadRequestException);

describe('principal and route decorators', () => {
  /** Resolve the factory Nest runs for a custom param decorator on a handler. */
  const factoryOf = (handler: string) => {
    const args = Reflect.getMetadata(
      ROUTE_ARGS_METADATA,
      WorkAndLeaveController,
      handler,
    ) as Record<string, { factory?: (data: unknown, ctx: unknown) => unknown }>;
    const entry = Object.values(args).find(
      (a) => typeof a.factory === 'function',
    );
    return entry!.factory!;
  };
  const ctx = (user: object | undefined) => ({
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  });

  it('@Wl binds the actor to the verified token only', () => {
    const wl = factoryOf('terms');

    expect(wl(undefined, ctx({ tenant_id: 't1', sub: 'u1' }))).toEqual({
      tenantId: 't1',
      userId: 'u1',
    });
  });

  it('@Wl refuses a caller without a tenant or without a subject', () => {
    const wl = factoryOf('terms');

    for (const user of [undefined, { sub: 'u1' }, { tenant_id: 't1' }, {}]) {
      expect(() => wl(undefined, ctx(user))).toThrow(ForbiddenException);
    }
  });
});

describe('translateWorkLeaveError', () => {
  const sql = (originalCode: string) =>
    Object.assign(new Error('db'), {
      code: 'P2039',
      meta: { driverAdapterError: { cause: { originalCode } } },
    });
  const signal = jest.fn();
  afterEach(() => signal.mockClear());

  it('keeps an exception that already carries its HTTP contract', () => {
    const own = new D.WorkLeaveException('X.Y.Z', 418, 'teapot');

    expect(D.translateWorkLeaveError(own)).toBe(own);
    expect(own.getStatus()).toBe(418);
    expect(own.code).toBe('X.Y.Z');
  });

  it('turns a policy refusal into its status, code and details, and reports its signal', () => {
    const refusal = new WlPolicyError(
      WL_CODES.TERMS_OVERLAP,
      409,
      'overlap',
      { conflicting_version: 3 },
      'conflicting_effective_terms',
    );

    const out = D.translateWorkLeaveError(refusal, {}, signal);

    expect(out).toBeInstanceOf(D.WorkLeaveException);
    expect(out).toMatchObject({
      code: WL_CODES.TERMS_OVERLAP,
      details: { conflicting_version: 3 },
    });
    expect((out as D.WorkLeaveException).getStatus()).toBe(409);
    expect(signal).toHaveBeenCalledWith('conflicting_effective_terms', {
      conflicting_version: 3,
    });
  });

  it('omits the details of a policy refusal that has none, and stays quiet without a signal', () => {
    const out = D.translateWorkLeaveError(
      new WlPolicyError(WL_CODES.NOT_FOUND, 404, 'gone'),
      {},
      signal,
    ) as D.WorkLeaveException;

    expect(out.details).toBeUndefined();
    expect(signal).not.toHaveBeenCalled();
  });

  it('maps a unique violation (Prisma P2002 or SQLSTATE 23505) to the stale answer of the operation', () => {
    const stale: D.Refusals = { stale: ['OP.STALE', 'changed'] };

    for (const error of [uniqueError(['x']), sql('23505')]) {
      const out = D.translateWorkLeaveError(
        error,
        stale,
      ) as D.WorkLeaveException;
      expect([out.getStatus(), out.code]).toEqual([409, 'OP.STALE']);
    }
    const generic = D.translateWorkLeaveError(
      sql('23505'),
    ) as D.WorkLeaveException;
    expect(generic.code).toBe(WL_CODES.INTENT_CONFLICT);
  });

  it('maps an exclusion violation to an overlap and emits the signal', () => {
    const out = D.translateWorkLeaveError(
      sql('23P01'),
      { overlap: ['OP.OVERLAP', 'overlaps'] },
      signal,
    ) as D.WorkLeaveException;

    expect([out.getStatus(), out.code]).toEqual([409, 'OP.OVERLAP']);
    expect(signal).toHaveBeenCalledWith('conflicting_effective_terms', {
      sqlstate: '23P01',
    });
    const fallback = D.translateWorkLeaveError(
      sql('23P01'),
    ) as D.WorkLeaveException;
    expect(fallback.code).toBe(WL_CODES.INTENT_CONFLICT);
  });

  it('maps a CHECK violation to 422 and an integrity refusal to 409', () => {
    const check = D.translateWorkLeaveError(sql('23514'), {
      check: ['OP.CHECK', 'rule'],
    }) as D.WorkLeaveException;
    const generic = D.translateWorkLeaveError(
      sql('23514'),
    ) as D.WorkLeaveException;
    const integrity = D.translateWorkLeaveError(
      sql('23000'),
    ) as D.WorkLeaveException;

    expect([check.getStatus(), check.code]).toEqual([422, 'OP.CHECK']);
    expect(generic.code).toBe(WL_CODES.PAYLOAD_INVALID);
    expect(integrity.getStatus()).toBe(409);
  });

  it('leaves anything else for the global filter', () => {
    const boom = new Error('boom');

    expect(D.translateWorkLeaveError(boom)).toBe(boom);
    expect(D.translateWorkLeaveError('text')).toBe('text');
  });
});

describe('assertHrAdmitted', () => {
  it('passes when the server flag is on for the tenant', async () => {
    const flags = { isEnabled: jest.fn().mockResolvedValue(true) };

    await expect(D.assertHrAdmitted(flags, 't1')).resolves.toBeUndefined();
    expect(flags.isEnabled).toHaveBeenCalledWith(D.WL_HR_FLAG, 't1');
  });

  it('answers a byte-identical 404 when it is off', async () => {
    const flags = { isEnabled: jest.fn().mockResolvedValue(false) };
    const bodies = new Set<string>();

    for (const tenant of ['t1', 't2']) {
      try {
        await D.assertHrAdmitted(flags, tenant);
      } catch (error) {
        const e = error as D.WorkLeaveException;
        expect([e.getStatus(), e.code]).toEqual([404, WL_CODES.DISABLED]);
        bodies.add(JSON.stringify(e.getResponse()));
      }
    }
    expect(bodies.size).toBe(1);
  });

  it('answers 503 when the flag store cannot answer', async () => {
    const flags = { isEnabled: jest.fn().mockRejectedValue(new Error('down')) };

    await expect(D.assertHrAdmitted(flags, 't1')).rejects.toMatchObject({
      code: WL_CODES.AUTHORITY_UNAVAILABLE,
    });
  });
});

describe('request bodies', () => {
  const base = { intent_id: intent() };

  it('refuses a URL where a reference belongs', async () => {
    const terms = {
      expected_version: 0,
      effective_from: '2026-01-01',
      reason: 'Hire',
      ...base,
    };

    await accepts(D.TermVersionDto, { ...terms, compensation_ref: 'COMP-1' });
    await refuses(D.TermVersionDto, {
      ...terms,
      compensation_ref: 'https://files.example/offer.pdf',
    });
    await refuses(D.EmergencyRecordDto, {
      staff_id: id(),
      leave_type: 'annual',
      start_date: '2026-08-03',
      end_date: '2026-08-04',
      paper_ref: 'ftp://share/form.pdf',
      ...base,
    });
  });

  it('refuses every URL-shaped reference, not only those containing "://", and keeps real references valid', async () => {
    const emergency = (paper_ref: string) => ({
      staff_id: id(),
      leave_type: 'annual',
      start_date: '2026-08-03',
      end_date: '2026-08-04',
      paper_ref,
      ...base,
    });
    // schemes without "//", protocol-relative links, padding and control characters
    for (const value of [
      'data:text/html,<script>1</script>',
      'javascript:alert(1)',
      'JavaScript:alert(1)',
      'mailto:hr@example.org',
      'tel:+254700000000',
      'file:C:/secret.pdf',
      '//evil.example/form.pdf',
      ' javascript:alert(1)',
      'PAPER-044 ',
      'PAPER\n044',
      'PAPER\u0000044',
      '   ',
    ]) {
      await refuses(D.EmergencyRecordDto, emergency(value));
      await refuses(D.SchedulePublishDto, { notice_ref: value, ...base });
      await refuses(D.CapabilityDto, {
        organization_id: id(),
        enabled: false,
        impact_assessment_id: value,
      });
    }
    // typed references, including accents and form-number punctuation, stay valid
    for (const value of [
      'PAPER-044',
      'HR/2026/044',
      'Formulaire n° 12 #A',
      'Contrat-Éducation_2026.v2',
      '044',
    ]) {
      await accepts(D.EmergencyRecordDto, emergency(value));
      await accepts(D.SchedulePublishDto, { notice_ref: value, ...base });
    }
  });

  it('term versions need the base version, a reason and an intent; amounts and unknown fields are refused', async () => {
    const terms = { expected_version: 2, reason: 'Raise', ...base };

    await accepts(D.TermVersionDto, { ...terms, effective_from: '2026-06-01' });
    await accepts(D.TermVersionDto, {
      ...terms,
      corrects_version: 2,
      effective_to: null,
    });
    await refuses(D.TermVersionDto, { reason: 'x', ...base });
    await refuses(D.TermVersionDto, { ...terms, effective_from: '1 June' });
    await refuses(D.TermVersionDto, { ...terms, salary: 5000 });
    await refuses(D.TermVersionDto, { expected_version: 1, ...base });
  });

  it('every version field is capped at the 32-bit column limit, like the history query', async () => {
    const fields: Array<[new () => unknown, string]> = [
      [D.TermVersionDto, 'expected_version'],
      [D.TermVersionDto, 'corrects_version'],
      [D.ScheduleDraftDto, 'expected_version'],
      [D.TimesheetDecisionDto, 'expected_version'],
      [D.TimesheetCorrectionDto, 'expected_version'],
      [D.LeaveDecisionDto, 'expected_version'],
      [D.LeavePolicyDto, 'expected_version'],
      [D.CriteriaDto, 'expected_version'],
      [D.AssessmentDto, 'expected_version'],
      [D.AssessmentDto, 'corrects_version'],
      [D.AssessmentResponseDto, 'assessment_version'],
      [D.AssessmentAppealDto, 'assessment_version'],
      [D.AssessmentDto, 'criteria_version'],
      [D.SourceRefDto, 'version'],
    ];
    for (const [dto, property] of fields) {
      const max = getMetadataStorage()
        .getTargetValidationMetadatas(dto, '', true, false)
        .find((m) => m.propertyName === property && m.name === 'max');
      expect({ dto: dto.name, property, max: max?.constraints }).toEqual({
        dto: dto.name,
        property,
        max: [2147483647],
      });
    }
    await refuses(D.TermVersionDto, {
      expected_version: 2147483648,
      reason: 'Raise',
      effective_from: '2026-06-01',
      ...base,
    });
  });

  it('the history and notice bodies are bounded', async () => {
    await accepts(D.TermVersionQueryDto, { limit: '100', after_version: '3' });
    await refuses(D.TermVersionQueryDto, { limit: '101' });
    await refuses(D.TermVersionQueryDto, { after_version: '0' });
    await refuses(D.TermVersionQueryDto, { after_version: '2147483648' });
    await accepts(D.TermVersionQueryDto, { after_version: '2147483647' });
    await accepts(D.NoticeAckDto, { kind: 'ACCEPTANCE', ...base });
    await refuses(D.NoticeAckDto, { kind: 'SHRUG', ...base });
  });

  it('schedules are bounded plans: weekdays 1-7, clock times, at most 28 shifts', async () => {
    const draft = {
      staff_id: id(),
      expected_version: 0,
      effective_from: '2026-03-02',
      ...base,
    };
    const shift = { weekday: 1, starts_at: '08:00', ends_at: '16:30' };

    await accepts(D.ScheduleDraftDto, { ...draft, shifts: [shift] });
    await refuses(D.ScheduleDraftDto, {
      ...draft,
      shifts: [{ ...shift, weekday: 8 }],
    });
    await refuses(D.ScheduleDraftDto, {
      ...draft,
      shifts: [{ ...shift, starts_at: '8am' }],
    });
    await refuses(D.ScheduleDraftDto, {
      ...draft,
      shifts: Array.from({ length: 29 }, () => shift),
    });
    await refuses(D.ScheduleDraftDto, {
      ...draft,
      shifts: [shift],
      observed_at: 'x',
    });
    await accepts(D.SchedulePublishDto, { notice_ref: 'N-1', ...base });
    await refuses(D.SchedulePublishDto, { notice_ref: '', ...base });
  });

  it('capture settings and manual entries carry no location or biometric field', async () => {
    await accepts(D.CapabilityDto, { organization_id: id(), enabled: true });
    await accepts(D.CapabilityDto, {
      organization_id: id(),
      enabled: true,
      impact_assessment_id: 'IA-1',
      accessible_alternative_id: 'ALT-1',
    });
    await refuses(D.CapabilityDto, { enabled: true });
    const manual = {
      observed_at: '2026-03-09T07:55:00Z',
      uncertainty_seconds: 300,
      ...base,
    };
    await accepts(D.ManualEntryDto, {
      ...manual,
      staff_id: id(),
      note: 'Gate log',
    });
    await refuses(D.ManualEntryDto, { ...manual, uncertainty_seconds: 604801 });
    await refuses(D.ManualEntryDto, { ...manual, latitude: -1.28 });
    await refuses(D.ManualEntryDto, { ...manual, biometric_template: 'AAAA' });
  });

  it('timesheet bodies name the base version, review flags and exact corrections', async () => {
    await accepts(D.TimesheetPrepareDto, {
      staff_id: id(),
      period_start: '2026-03-09',
      period_end: '2026-03-13',
      ...base,
    });
    await accepts(D.TimesheetDecisionDto, {
      expected_version: 1,
      review: { disputed_entries: true },
      reason: 'Reviewed',
      ...base,
    });
    const correction = {
      expected_version: 1,
      reason: 'Left early',
      entries: [{ date: '2026-03-10', approved_minutes: 240 }],
      ...base,
    };
    await accepts(D.TimesheetCorrectionDto, correction);
    await refuses(D.TimesheetCorrectionDto, { ...correction, entries: [] });
    await refuses(D.TimesheetCorrectionDto, {
      ...correction,
      entries: [{ date: '10 March', approved_minutes: 240 }],
    });
  });

  it('leave bodies use exact decimal days and a bounded policy', async () => {
    await accepts(D.LeavePolicyDto, {
      organization_id: id(),
      expected_version: 0,
      effective_from: '2026-01-01',
      leave_types: [
        { code: 'annual', label: 'Annual', half_days_allowed: false },
      ],
      authority_ref: 'SIGNED-1',
      ...base,
    });
    await refuses(D.LeavePolicyDto, {
      organization_id: id(),
      expected_version: 0,
      effective_from: '2026-01-01',
      leave_types: [],
      authority_ref: 'SIGNED-1',
      ...base,
    });
    await accepts(D.LedgerEntryDto, {
      leave_type: 'annual',
      entry_type: 'ADJUSTMENT',
      days: '-1.50',
      effective_on: '2026-02-01',
      reason: 'Correction',
      ...base,
    });
    await refuses(D.LedgerEntryDto, {
      leave_type: 'annual',
      entry_type: 'DEBIT',
      days: '-1',
      effective_on: '2026-02-01',
      reason: 'x',
      ...base,
    });
    await accepts(D.ReconcileDto, base);
  });

  it('assessment bodies name the criteria version, sources with versions and the base version', async () => {
    await accepts(D.CriteriaDto, {
      organization_id: id(),
      expected_version: 0,
      effective_from: '2026-01-01',
      criteria: [{ code: 'C1', label: 'Planning', description: 'Lessons' }],
      permitted_sources: ['OBSERVATION_NOTES'],
      ...base,
    });
    await refuses(D.CriteriaDto, {
      organization_id: id(),
      expected_version: 0,
      effective_from: '2026-01-01',
      criteria: [{ code: 'C1', label: 'Planning' }],
      permitted_sources: ['HEALTH'],
      ...base,
    });
    const assessment = {
      staff_id: id(),
      criteria_version: 1,
      purpose: 'DEVELOPMENT',
      ratings: { C1: 3 },
      reasons: 'Observed',
      sources: [{ kind: 'OBSERVATION_NOTES', id: id(), version: 1 }],
      expected_version: 0,
      ...base,
    };
    await accepts(D.AssessmentDto, assessment);
    await refuses(D.AssessmentDto, {
      ...assessment,
      sources: [{ kind: 'OBSERVATION_NOTES', id: id(), version: 0 }],
    });
    for (const effect of ['pay', 'promotion', 'discipline', 'termination']) {
      await refuses(D.AssessmentDto, { ...assessment, [effect]: 'APPLY' });
    }
    // ratings are one short number or label per criterion code, and bounded
    await accepts(D.AssessmentDto, {
      ...assessment,
      ratings: { C1: 'Meets expectations', C2: 4.5 },
    });
    for (const ratings of [
      {},
      [3],
      'C1',
      null,
      { C1: { deep: true } },
      { C1: ['a'] },
      { C1: true },
      { C1: Number.POSITIVE_INFINITY },
      { C1: 100000 },
      { C1: '   ' },
      { C1: 'x'.repeat(101) },
      Object.fromEntries(Array.from({ length: 51 }, (_, i) => [`K${i}`, 1])),
    ]) {
      await refuses(D.AssessmentDto, { ...assessment, ratings });
    }
    await accepts(D.AssessmentResponseDto, {
      assessment_version: 1,
      kind: 'ACCOMMODATION',
      body: 'A later slot',
      ...base,
    });
    await refuses(D.AssessmentResponseDto, {
      assessment_version: 1,
      kind: 'APPEAL',
      body: 'x',
      ...base,
    });
    await accepts(D.AssessmentAppealDto, {
      assessment_version: 1,
      body: 'I appeal',
      ...base,
    });
  });
});
