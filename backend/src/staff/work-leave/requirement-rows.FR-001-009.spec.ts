import {
  acknowledgeNotice,
  changeTerms,
  recordRelationship,
} from './work-leave-terms.helper';
import { draftSchedule, publishSchedule } from './work-leave-schedule.helper';
import { readDays, recordManualObservation } from './work-leave-time.helper';
import { prepareTimesheet } from './work-leave-timesheet.helper';
import {
  readCaptureCapabilities,
  recordCardObservation,
  recordQrObservation,
  recordRestrictedObservation,
} from './work-leave-capture.helper';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { WorkLeaveManualObservationDto } from './dto/work-leave-time.dto';
import {
  actor,
  auditedTypes,
  fakeDeps,
  ORG,
  OTHER_ORG,
  STAFF_ID,
  TENANT,
  uuid,
  writtenModels,
} from './work-leave-fixture.spec-helper';

const terms = (over: Record<string, unknown> = {}) => ({
  intent_id: uuid(1),
  employment_id: uuid(2),
  expected_version: 3,
  effective_from: '2026-05-01',
  compensation_ref: 'COMP-B',
  reason: 'Re-grading',
  notice_requirement: 'ACCEPTANCE' as const,
  ...over,
});

function termsDeps(latestVersion = 3) {
  const f = fakeDeps();
  f.prisma.employment_relationships.findFirst.mockResolvedValue({
    id: uuid(2),
    starts_on: new Date('2026-01-01'),
    ends_on: null,
  });
  f.prisma.employment_term_versions.findFirst.mockImplementation(
    async (a: { where: { intent_id?: string } }) =>
      a.where.intent_id
        ? null
        : {
            id: uuid(9),
            version: latestVersion,
            effective_from: new Date('2026-02-01'),
          },
  );
  return f;
}

describe('feature 43 requirement rows FR-001..FR-009', () => {
  it('BP-EMPLOYMENT-CHANGE-001 FR-001: a pending edit on a stale base loses to the first change, history stays and a correction links the prior version', async () => {
    const first = termsDeps(3);
    const v4 = await changeTerms(
      first.deps,
      actor,
      STAFF_ID,
      terms({ benefits_ref: 'BEN-2' }),
    );
    expect(v4.version).toBe(4);
    expect(
      first.prisma.employment_term_versions.create.mock.calls[0][0].data,
    ).toMatchObject({
      compensation_ref: 'COMP-B',
      benefits_ref: 'BEN-2',
      prior_version_id: uuid(9),
      authorized_by: actor.actorUserId,
      reason: 'Re-grading',
    });
    // The second administrator still holds base version 3 while the store is at 4.
    const second = termsDeps(4);
    await expect(
      changeTerms(second.deps, actor, STAFF_ID, terms({ schedule_ref: 'S-9' })),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.VERSION.STALE' });
    expect(
      second.prisma.employment_term_versions.create,
    ).not.toHaveBeenCalled();
    expect(
      second.prisma.employment_term_versions.updateMany,
    ).not.toHaveBeenCalled();
    expect(auditedTypes(second.audit)).toEqual([
      'work_leave_refusal:employment.terms:WORK_LEAVE.VERSION.STALE',
    ]);
    // A correction is a new version that names the version it corrects.
    const corr = termsDeps(4);
    corr.prisma.employment_term_versions.findFirst.mockImplementation(
      async (a: { where: { intent_id?: string; id?: string } }) => {
        if (a.where.intent_id) return null;
        if (a.where.id) return { id: uuid(9) };
        return {
          id: uuid(10),
          version: 4,
          effective_from: new Date('2026-05-01'),
        };
      },
    );
    await changeTerms(
      corr.deps,
      actor,
      STAFF_ID,
      terms({
        expected_version: 4,
        effective_from: '2026-06-01',
        corrects_version_id: uuid(9),
      }),
    );
    expect(
      corr.prisma.employment_term_versions.create.mock.calls[0][0].data,
    ).toMatchObject({
      version: 5,
      corrects_version_id: uuid(9),
      prior_version_id: uuid(10),
    });
  });

  it('BP-EMPLOYMENT-CHANGE-001 FR-001: required notice or acceptance binds the exact new version and the wrong kind is refused', async () => {
    const f = fakeDeps();
    f.prisma.staff.findFirst.mockResolvedValue({
      id: STAFF_ID,
      organization_id: ORG,
      user_id: actor.actorUserId,
    });
    f.prisma.employment_term_versions.findFirst.mockResolvedValue({
      id: uuid(44),
      notice_requirement: 'ACCEPTANCE',
    });
    await acknowledgeNotice(f.deps, actor, STAFF_ID, 4, {
      intent_id: uuid(5),
      kind: 'ACCEPTED',
    });
    expect(
      f.prisma.employment_term_versions.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      staff_id: STAFF_ID,
      version: 4,
    });
    expect(
      f.prisma.employment_term_notices.create.mock.calls[0][0].data,
    ).toMatchObject({
      term_version_id: uuid(44),
      kind: 'ACCEPTED',
      staff_id: STAFF_ID,
      tenant_id: TENANT,
    });
    const wrong = fakeDeps();
    wrong.prisma.staff.findFirst.mockResolvedValue({
      id: STAFF_ID,
      organization_id: ORG,
      user_id: actor.actorUserId,
    });
    wrong.prisma.employment_term_versions.findFirst.mockResolvedValue({
      id: uuid(44),
      notice_requirement: 'ACCEPTANCE',
    });
    await expect(
      acknowledgeNotice(wrong.deps, actor, STAFF_ID, 4, {
        intent_id: uuid(6),
        kind: 'ACKNOWLEDGED',
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.DECISION.INVALID' });
    expect(wrong.prisma.employment_term_notices.create).not.toHaveBeenCalled();
  });

  it('BP-EMPLOYMENT-CHANGE-001 FR-001: a change that names no term field is refused and nothing is written', async () => {
    const f = termsDeps(3);
    const { compensation_ref: _omit, ...none } = terms();
    await expect(
      changeTerms(f.deps, actor, STAFF_ID, none as never),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.DECISION.INVALID' });
    expect(writtenModels(f.prisma)).toEqual([]);
  });

  it('BP-EMPLOYMENT-CHANGE-001 FR-002: relationship and term writes are tenant and leaf-school scoped; a cross-school employment is not found', async () => {
    const f = fakeDeps();
    f.prisma.employment_relationships.findFirst.mockResolvedValue(null);
    await expect(
      changeTerms(f.deps, actor, STAFF_ID, terms()),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
    expect(
      f.prisma.employment_relationships.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      staff_id: STAFF_ID,
    });
    expect(f.prisma.employment_term_versions.create).not.toHaveBeenCalled();
    const r = fakeDeps();
    await recordRelationship(r.deps, actor, STAFF_ID, {
      intent_id: uuid(1),
      contract_evidence_kind: 'CONTRACT_REFERENCE',
      contract_evidence_ref: 'HR-1',
      starts_on: '2026-01-01',
    });
    expect(
      r.prisma.employment_relationships.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      staff_id: STAFF_ID,
    });
  });

  it('BP-EMPLOYMENT-CHANGE-001 FR-002: a stale effective version before the latest and an overlapping relationship are rejected; hiring creates no access', async () => {
    const f = termsDeps(3);
    await expect(
      changeTerms(
        f.deps,
        actor,
        STAFF_ID,
        terms({ effective_from: '2026-02-01' }),
      ),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.EFFECTIVE.OVERLAP' });
    expect(auditedTypes(f.audit)).toEqual([
      'work_leave_refusal:employment.terms.conflicting_effective_terms:WORK_LEAVE.EFFECTIVE.OVERLAP',
    ]);
    const o = fakeDeps();
    o.prisma.employment_relationships.findMany.mockResolvedValue([
      { starts_on: new Date('2025-09-01'), ends_on: null },
    ]);
    await expect(
      recordRelationship(o.deps, actor, STAFF_ID, {
        intent_id: uuid(1),
        contract_evidence_kind: 'CONTRACT_REFERENCE',
        contract_evidence_ref: 'HR-1',
        starts_on: '2026-01-01',
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.EFFECTIVE.OVERLAP' });
    expect(o.prisma.employment_relationships.create).not.toHaveBeenCalled();
    const ok = fakeDeps();
    await recordRelationship(ok.deps, actor, STAFF_ID, {
      intent_id: uuid(2),
      contract_evidence_kind: 'CONTRACT_REFERENCE',
      contract_evidence_ref: 'HR-1',
      starts_on: '2026-01-01',
    });
    expect(writtenModels(ok.prisma)).toEqual(['employment_relationships']);
  });

  it('BP-EMPLOYMENT-WORK-SCHEDULE-001 FR-003: a later-dated schedule change keeps the prior schedule, records the notice obligation and creates no time, leave or payroll record', async () => {
    const f = fakeDeps();
    f.prisma.work_schedule_versions.findFirst.mockImplementation(
      async (a: { where: { intent_id?: string; state?: string } }) => {
        if (a.where.intent_id) return null;
        if (a.where.state === 'PUBLISHED')
          return { id: uuid(5), effective_from: new Date('2026-03-02') };
        return { version: 1 };
      },
    );
    const body = {
      intent_id: uuid(1),
      staff_id: STAFF_ID,
      expected_version: 1,
      effective_from: '2026-04-06',
      notice_required: true,
      notice_ref: 'NOTICE-7',
      shifts: [{ day_of_week: 1, starts_local: '07:30', ends_local: '15:30' }],
    };
    const out = await draftSchedule(f.deps, actor, body);
    expect(out).toMatchObject({
      prior_version_id: uuid(5),
      notice_required: true,
      notice_ref: 'NOTICE-7',
      record_kind: 'SCHEDULED',
    });
    expect(writtenModels(f.prisma).sort()).toEqual([
      'scheduled_shifts',
      'work_schedule_versions',
    ]);
    // The change can neither backdate onto the prior schedule nor skip the CAS base.
    await expect(
      draftSchedule(f.deps, actor, {
        ...body,
        intent_id: uuid(2),
        effective_from: '2026-03-01',
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.EFFECTIVE.OVERLAP' });
    await expect(
      draftSchedule(f.deps, actor, {
        ...body,
        intent_id: uuid(3),
        expected_version: 0,
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.VERSION.STALE' });
    // Publishing only flips the draft; the prior published version is never updated.
    f.prisma.work_schedule_versions.findFirst.mockImplementation(
      async (a: { where: { id?: string } }) =>
        a.where.id
          ? {
              id: uuid(6),
              tenant_id: TENANT,
              organization_id: ORG,
              staff_id: STAFF_ID,
              version: 2,
              effective_from: new Date('2026-04-06'),
              state: 'DRAFT',
              prior_version_id: uuid(5),
              notice_required: true,
              notice_ref: 'NOTICE-7',
              publish_intent_id: null,
            }
          : { id: uuid(5), effective_from: new Date('2026-03-02') },
    );
    f.prisma.work_schedule_versions.updateMany.mockClear();
    await publishSchedule(f.deps, actor, uuid(6), { intent_id: uuid(7) });
    for (const c of f.prisma.work_schedule_versions.updateMany.mock.calls)
      expect(c[0].where.id).toBe(uuid(6));
    expect(f.prisma.timesheets.create).not.toHaveBeenCalled();
    expect(f.prisma.payroll_time_inputs.create).not.toHaveBeenCalled();
  });

  it('BP-EMPLOYMENT-TIME-EVIDENCE-001 FR-004: a scheduled day with no clock event is unresolved, disabled channels stay off and a manual timesheet is still available', async () => {
    const f = fakeDeps();
    f.prisma.work_schedule_versions.findMany.mockResolvedValue([
      { id: uuid(5), effective_from: new Date('2026-03-01') },
    ]);
    f.prisma.scheduled_shifts.findMany.mockResolvedValue([
      { schedule_version_id: uuid(5), day_of_week: 1 },
    ]);
    const out = await readDays(f.deps, actor, {
      staff_id: STAFF_ID,
      from: '2026-03-02',
      to: '2026-03-02',
    });
    expect(out.days[0]).toMatchObject({
      scheduled: true,
      state: 'TIME_EVIDENCE_UNRESOLVED',
      observations: [],
    });
    expect(JSON.stringify(out)).not.toMatch(/ABSENT|MISCONDUCT/i);
    const caps = await readCaptureCapabilities(f.deps, actor, ORG);
    expect(
      Object.fromEntries(caps.channels.map((c) => [c.channel, c.enabled])),
    ).toEqual({
      MANUAL: true,
      QR: false,
      CARD: false,
      LOCATION: false,
      BIOMETRIC: false,
    });
    const sheet = await prepareTimesheet(f.deps, actor, {
      intent_id: uuid(1),
      staff_id: STAFF_ID,
      period_start: '2026-03-01',
      period_end: '2026-03-31',
    });
    expect(sheet).toMatchObject({ state: 'PREPARED' });
    // Preparing the sheet writes timesheet records only: no observation, leave or payroll record appears.
    expect(writtenModels(f.prisma)).not.toEqual(
      expect.arrayContaining(['time_observations']),
    );
    expect(f.prisma.payroll_time_inputs.create).not.toHaveBeenCalled();
    expect(f.prisma.leave_requests.create).not.toHaveBeenCalled();
  });

  it('BP-EMPLOYMENT-CLOCK-MANUAL-001 FR-005: manual entry records who, source and uncertainty, a correction keeps the original visible and a disputed observation is not absence', async () => {
    const f = fakeDeps();
    f.prisma.work_schedule_versions.findMany.mockResolvedValue([
      { id: uuid(5), effective_from: new Date('2026-03-01') },
    ]);
    f.prisma.scheduled_shifts.findMany.mockResolvedValue([
      { schedule_version_id: uuid(5), day_of_week: 1 },
    ]);
    const entry = {
      intent_id: uuid(1),
      staff_id: STAFF_ID,
      direction: 'IN' as const,
      work_date: '2026-03-02',
      observed_at: '2026-03-02T07:45:00Z',
      uncertainty_seconds: 900,
      entry_reason: 'Paper register',
    };
    await recordManualObservation(f.deps, actor, entry);
    expect(
      f.prisma.time_observations.create.mock.calls[0][0].data,
    ).toMatchObject({
      source: 'MANUAL',
      entered_by: actor.actorUserId,
      uncertainty_seconds: 900,
      entry_reason: 'Paper register',
      tenant_id: TENANT,
      organization_id: ORG,
    });
    const orig = {
      id: uuid(20),
      staff_id: STAFF_ID,
      source: 'MANUAL',
      direction: 'IN',
      observed_at: new Date('2026-03-02T07:45:00Z'),
      work_date: new Date('2026-03-02'),
      uncertainty_seconds: 900,
      state: 'ACCEPTED',
      corrects_id: null,
      entered_by: actor.actorUserId,
      entry_reason: 'Paper register',
      device_skew_ms: null,
      created_at: new Date(),
    };
    const fix = {
      ...orig,
      id: uuid(21),
      corrects_id: uuid(20),
      uncertainty_seconds: 60,
      entry_reason: 'Corrected from badge log',
    };
    f.prisma.time_observations.findMany.mockResolvedValue([orig, fix]);
    const days = await readDays(f.deps, actor, {
      staff_id: STAFF_ID,
      from: '2026-03-02',
      to: '2026-03-02',
    });
    expect(days.days[0].observations.map((o) => o.id)).toEqual([
      uuid(20),
      uuid(21),
    ]);
    expect(days.days[0].state).toBe('OBSERVED');
    f.prisma.time_observations.findMany.mockResolvedValue([
      { ...orig, state: 'DISPUTED' },
    ]);
    const disputed = await readDays(f.deps, actor, {
      staff_id: STAFF_ID,
      from: '2026-03-02',
      to: '2026-03-02',
    });
    expect(disputed.days[0].state).toBe('DISPUTED');
    expect(JSON.stringify(disputed)).not.toMatch(/ABSENT/i);
    expect(f.prisma.time_observations.updateMany).not.toHaveBeenCalled();
  });

  it('BP-EMPLOYMENT-CLOCK-QR-001 FR-006: copied, replayed, wrong-device and wrong-person scans create no event and the audit carries codes, never ids', async () => {
    const scan = {
      intent_id: uuid(1),
      staff_id: STAFF_ID,
      direction: 'IN' as const,
      work_date: '2026-03-02',
      device_id: 'KIOSK-1',
      qr_nonce: 'nonce-0123456789abcdef',
      device_time: '2026-03-02T07:40:00Z',
    };
    const enabled = {
      id: uuid(3),
      enabled: true,
      impact_assessment_id: null,
      accessible_alternative_id: null,
    };
    const cases: [string, Parameters<typeof fakeDeps>[0], boolean][] = [
      [
        'untrusted_replay',
        {
          ports: {
            qr: {
              binding: async () => ({
                boundDeviceId: 'KIOSK-1',
                boundStaffId: STAFF_ID,
              }),
            },
          },
        },
        true,
      ],
      [
        'untrusted_device',
        {
          ports: {
            qr: {
              binding: async () => ({
                boundDeviceId: 'KIOSK-2',
                boundStaffId: STAFF_ID,
              }),
            },
          },
        },
        false,
      ],
      [
        'untrusted_person',
        {
          ports: {
            qr: {
              binding: async () => ({
                boundDeviceId: 'KIOSK-1',
                boundStaffId: uuid(99),
              }),
            },
          },
        },
        false,
      ],
    ];
    for (const [trust, opts, nonceUsed] of cases) {
      const f = fakeDeps(opts);
      f.prisma.capture_capabilities.findFirst.mockResolvedValue(enabled);
      f.prisma.time_observations.findFirst.mockImplementation(
        async (a: { where: { capture_nonce?: string } }) =>
          a.where.capture_nonce && nonceUsed ? { id: uuid(9) } : null,
      );
      await expect(
        recordQrObservation(f.deps, actor, scan),
      ).rejects.toMatchObject({ code: 'WORK_LEAVE.CAPTURE.UNTRUSTED' });
      expect(f.prisma.time_observations.create).not.toHaveBeenCalled();
      expect(auditedTypes(f.audit)).toEqual([
        `work_leave_refusal:time.capture.qr.${trust}:WORK_LEAVE.CAPTURE.UNTRUSTED`,
      ]);
      expect(JSON.stringify(f.audit.logAwait.mock.calls)).not.toMatch(
        /KIOSK|nonce-0123/,
      );
    }
  });

  it('BP-EMPLOYMENT-CLOCK-CARD-001 FR-007: a reassigned, duplicated or replayed card read is untrusted and a trusted read is an observation, not pay', async () => {
    const read = {
      intent_id: uuid(1),
      staff_id: STAFF_ID,
      direction: 'IN' as const,
      work_date: '2026-03-02',
      card_ref: 'CARD-77',
      read_id: 'read-000001',
      device_time: '2026-03-02T07:40:00Z',
    };
    const enabled = {
      id: uuid(3),
      enabled: true,
      impact_assessment_id: null,
      accessible_alternative_id: null,
    };
    const reassigned = fakeDeps({
      ports: { card: { currentHolder: async () => uuid(99) } },
    });
    reassigned.prisma.capture_capabilities.findFirst.mockResolvedValue(enabled);
    await expect(
      recordCardObservation(reassigned.deps, actor, read),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.CAPTURE.UNTRUSTED' });
    expect(auditedTypes(reassigned.audit)).toEqual([
      'work_leave_refusal:time.capture.card.untrusted_person:WORK_LEAVE.CAPTURE.UNTRUSTED',
    ]);
    const replay = fakeDeps({
      ports: { card: { currentHolder: async () => STAFF_ID } },
    });
    replay.prisma.capture_capabilities.findFirst.mockResolvedValue(enabled);
    replay.prisma.time_observations.findFirst.mockImplementation(
      async (a: { where: { capture_nonce?: string } }) =>
        a.where.capture_nonce ? { id: uuid(9) } : null,
    );
    await expect(
      recordCardObservation(replay.deps, actor, read),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.CAPTURE.UNTRUSTED' });
    expect(replay.prisma.time_observations.create).not.toHaveBeenCalled();
    const ok = fakeDeps({
      ports: { card: { currentHolder: async () => STAFF_ID } },
    });
    ok.prisma.capture_capabilities.findFirst.mockResolvedValue(enabled);
    const out = await recordCardObservation(ok.deps, actor, read);
    expect(out).toMatchObject({ source: 'CARD', record_kind: 'OBSERVED' });
    expect(writtenModels(ok.prisma)).toEqual(['time_observations']);
  });

  it('BP-EMPLOYMENT-CLOCK-LOCATION-001 FR-008: ordinary attendance carries no location, a location capture is refused unless fully approved and the refusal infers nothing', async () => {
    const dto = plainToInstance(WorkLeaveManualObservationDto, {
      intent_id: uuid(1),
      staff_id: STAFF_ID,
      direction: 'IN',
      work_date: '2026-03-02',
      observed_at: '2026-03-02T07:45:00Z',
      uncertainty_seconds: 0,
      entry_reason: 'x',
      latitude: 1.2,
      longitude: 3.4,
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property).sort()).toEqual([
      'latitude',
      'longitude',
    ]);
    const body = {
      intent_id: uuid(1),
      staff_id: STAFF_ID,
      direction: 'IN' as const,
      work_date: '2026-03-02',
    };
    for (const setting of [
      null,
      {
        id: uuid(3),
        enabled: false,
        impact_assessment_id: 'IA-1',
        accessible_alternative_id: 'ALT-1',
      },
      {
        id: uuid(3),
        enabled: true,
        impact_assessment_id: null,
        accessible_alternative_id: 'ALT-1',
      },
    ]) {
      const f = fakeDeps();
      f.prisma.capture_capabilities.findFirst.mockResolvedValue(setting);
      await expect(
        recordRestrictedObservation(f.deps, actor, 'LOCATION', body),
      ).rejects.toMatchObject({ code: 'WORK_LEAVE.CAPTURE.NOT_ADMITTED' });
      expect(writtenModels(f.prisma)).toEqual([]);
      expect(auditedTypes(f.audit)).toEqual([
        'work_leave_refusal:time.capture.location:WORK_LEAVE.CAPTURE.NOT_ADMITTED',
      ]);
    }
    const approved = fakeDeps();
    approved.prisma.capture_capabilities.findFirst.mockResolvedValue({
      id: uuid(3),
      enabled: true,
      impact_assessment_id: 'IA-1',
      accessible_alternative_id: 'ALT-1',
    });
    await expect(
      recordRestrictedObservation(approved.deps, actor, 'LOCATION', body),
    ).resolves.toMatchObject({ source: 'LOCATION' });
  });

  it('BP-EMPLOYMENT-CLOCK-BIOMETRIC-001 FR-009: biometric capture is not admitted by default, other-school settings do not enable it and no template field exists', async () => {
    const body = {
      intent_id: uuid(1),
      staff_id: STAFF_ID,
      direction: 'IN' as const,
      work_date: '2026-03-02',
    };
    const f = fakeDeps();
    await expect(
      recordRestrictedObservation(f.deps, actor, 'BIOMETRIC', body),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.CAPTURE.NOT_ADMITTED' });
    const where =
      f.prisma.capture_capabilities.findFirst.mock.calls[0][0].where;
    expect(where).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      channel: 'BIOMETRIC',
    });
    expect(where.organization_id).not.toBe(OTHER_ORG);
    expect(writtenModels(f.prisma)).toEqual([]);
    expect(auditedTypes(f.audit)).toEqual([
      'work_leave_refusal:time.capture.biometric:WORK_LEAVE.CAPTURE.NOT_ADMITTED',
    ]);
    const prisma = await import('fs').then((fs) =>
      fs.readFileSync('prisma/schema.prisma', 'utf8'),
    );
    const model =
      /model time_observations \{[\s\S]*?\n\}/.exec(prisma)?.[0] ?? '';
    expect(model).toContain('capture_nonce');
    expect(model).not.toMatch(/template|biometric_data|fingerprint|face/i);
  });
});
