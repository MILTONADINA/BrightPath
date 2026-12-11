import { readFileSync } from 'fs';
import { join } from 'path';
import { HttpException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ErrorCode } from '../common/errors/error-codes';
import {
  TIMETABLE_MAX_SLOTS_PER_REQUEST,
  TIMETABLE_MAX_SLOTS_PER_VERSION,
  TimetableVersionPolicyDto,
  TimetableVersionSaveEntriesDto,
} from './dto/timetable-version.dto';
import { TIMETABLE_MUTATION_THROTTLE } from './timetable-version-api.decorator';
import { throttlerTiers } from '../common/guards/throttler-tiers.helper';
import { assertSlotLimits } from './timetable-version-draft-write.helper';
import { TimetableVersionExceptionController } from './timetable-version-exception.controller';
import { TimetableVersionPublishController } from './timetable-version-publish.controller';
import { TimetableVersionWithdrawController } from './timetable-version-withdraw.controller';
import { INTENT, POLICY, SLOT } from './timetable-version.spec-helper';

/*
 * FR-019 (BP-TIMETABLE-PUBLISH-001, BP-TIMETABLE-WITHDRAW-001): publish, withdraw and
 * exception recording are rate-limited per verified principal on the shared `medium`
 * tier, and a draft is bounded at 2,000 slots per version and 500 per entries request.
 */

const slot = {
  class_section_id: SLOT.class_section_id,
  subject_id: SLOT.subject_id,
  local_day: 1,
  local_start: '08:00',
  local_end: '08:40',
  local_date_from: '2026-09-07',
  local_date_to: '2026-09-28',
  staff_ids: SLOT.staff_ids,
};

const entries = (count: number, mode: 'replace' | 'append' = 'replace') =>
  plainToInstance(TimetableVersionSaveEntriesDto, {
    intent_id: INTENT,
    base_revision: 1,
    mode,
    slots: Array.from({ length: count }, () => ({ ...slot })),
  });

const policyDto = (perVersion: number, perRequest: number) =>
  plainToInstance(TimetableVersionPolicyDto, {
    intent_id: INTENT,
    allocation_model: 'fixed_cohort',
    collision_rule: 'reject',
    margin_before_min: 0,
    margin_after_min: 0,
    notice_minutes: 60,
    custody_minutes: 1440,
    accommodation_version: 1,
    max_slots_per_version: perVersion,
    max_slots_per_request: perRequest,
  });

const failedProps = (dto: object) =>
  validateSync(dto).map((error) => error.property);

function slotLimitCode(fn: () => unknown) {
  try {
    fn();
  } catch (error) {
    if (error instanceof HttpException) {
      return {
        status: error.getStatus(),
        code: (error.getResponse() as { code?: string }).code,
      };
    }
    throw error;
  }
  return null;
}

describe('FR-019 publish, withdraw and exception recording are throttled on the shared medium tier', () => {
  const mutations = {
    publish: TimetableVersionPublishController.prototype.publish,
    withdraw: TimetableVersionWithdrawController.prototype.withdraw,
    exception: TimetableVersionExceptionController.prototype.record,
  };

  it.each(Object.entries(mutations))(
    'FR-019 %s carries the medium-tier limit and window as handler metadata',
    (_name, handler) => {
      const keys = Reflect.getMetadataKeys(handler) as string[];
      expect(keys).toEqual(
        expect.arrayContaining([
          'THROTTLER:LIMITmedium',
          'THROTTLER:TTLmedium',
        ]),
      );
      expect(Reflect.getMetadata('THROTTLER:LIMITmedium', handler)).toBe(
        TIMETABLE_MUTATION_THROTTLE.medium.limit,
      );
    },
  );

  it('FR-019 the override names only the medium tier, with a positive finite window', () => {
    expect(Object.keys(TIMETABLE_MUTATION_THROTTLE)).toEqual(['medium']);
    expect(Number.isFinite(TIMETABLE_MUTATION_THROTTLE.medium.ttl)).toBe(true);
    expect(TIMETABLE_MUTATION_THROTTLE.medium.ttl).toBeGreaterThan(0);
  });
});

describe('FR-019 the medium tier is metered per authenticated principal through the shared Postgres storage', () => {
  const read = (f: string) => readFileSync(join(__dirname, '..', f), 'utf8');

  it('FR-019 app.module wires PostgresThrottlerStorage with a medium tier whose window equals the handler override, under the principal-keyed AppThrottlerGuard', () => {
    const app = read('app.module.ts');
    expect(app).toContain('storage: new PostgresThrottlerStorage(prisma)');
    // INV-SEC-080 moved the tier list into throttler-tiers.helper.ts; assert the
    // real wired tiers rather than source text.
    expect(app).toContain('throttlers: throttlerTiers(process.env)');
    const medium = throttlerTiers({}).find((t) => t.name === 'medium');
    expect(medium?.ttl).toBe(TIMETABLE_MUTATION_THROTTLE.medium.ttl);
    expect(app).toContain('provide: APP_GUARD, useClass: AppThrottlerGuard');
    const guard = read('common/guards/app-throttler.guard.ts');
    expect(guard).toContain('resolveAuthenticatedUserId(req)');
  });
  // The tracker keys on the verified principal only; per the reworded row that is
  // the contract (FR-019.principal-metering.spec.ts proves a second tenant shares it).
});

describe('FR-019 slot caps: 500 per entries request, 2,000 per version', () => {
  it('FR-019 the recorded policy ceilings are 2,000 and 500', () => {
    expect(TIMETABLE_MAX_SLOTS_PER_VERSION).toBe(2000);
    expect(TIMETABLE_MAX_SLOTS_PER_REQUEST).toBe(500);
  });

  it('FR-019 the entries DTO accepts 500 slots and refuses 501', () => {
    expect(failedProps(entries(500))).toEqual([]);
    expect(failedProps(entries(501))).toContain('slots');
  });

  it('FR-019 the policy DTO refuses a per-version cap above 2,000 or a per-request cap above 500', () => {
    expect(failedProps(policyDto(2000, 500))).toEqual([]);
    expect(failedProps(policyDto(2001, 500))).toContain(
      'max_slots_per_version',
    );
    expect(failedProps(policyDto(2000, 501))).toContain(
      'max_slots_per_request',
    );
  });

  it('FR-019 a replace above the school policy per-request cap is refused with TIMETABLE.SLOT_LIMIT', () => {
    const policy = { ...POLICY, max_slots_per_request: 100 };
    expect(
      slotLimitCode(() => assertSlotLimits(policy, 0, entries(101))),
    ).toEqual({
      status: 422,
      code: ErrorCode.TIMETABLE_SLOT_LIMIT,
    });
    expect(assertSlotLimits(policy, 0, entries(100))).toBe(100);
  });

  it('FR-019 an append that would take the version past 2,000 slots is refused; exactly 2,000 is allowed', () => {
    expect(assertSlotLimits(POLICY, 1500, entries(500, 'append'))).toBe(2000);
    expect(
      slotLimitCode(() =>
        assertSlotLimits(POLICY, 1501, entries(500, 'append')),
      ),
    ).toEqual({
      status: 422,
      code: ErrorCode.TIMETABLE_SLOT_LIMIT,
    });
  });

  it('FR-019 a replace counts only the new slots, not the slots it replaces', () => {
    expect(assertSlotLimits(POLICY, 1999, entries(500, 'replace'))).toBe(500);
  });
});

describe('BP-TIMETABLE-PUBLISH-001 FR-019 throttling and slot bounds', () => {
  it('BP-TIMETABLE-PUBLISH-001 FR-019: publish, withdraw and exception handlers carry the medium tier and a draft is bounded at 500 slots per request and 2,000 per version', () => {
    for (const handler of [
      TimetableVersionPublishController.prototype.publish,
      TimetableVersionWithdrawController.prototype.withdraw,
      TimetableVersionExceptionController.prototype.record,
    ]) {
      expect(Reflect.getMetadata('THROTTLER:LIMITmedium', handler)).toBe(
        TIMETABLE_MUTATION_THROTTLE.medium.limit,
      );
      expect(Reflect.getMetadata('THROTTLER:TTLmedium', handler)).toBe(
        TIMETABLE_MUTATION_THROTTLE.medium.ttl,
      );
    }
    expect(TIMETABLE_MAX_SLOTS_PER_REQUEST).toBe(500);
    expect(TIMETABLE_MAX_SLOTS_PER_VERSION).toBe(2000);
    expect(failedProps(entries(500))).toEqual([]);
    expect(failedProps(entries(501))).toContain('slots');
    expect(failedProps(policyDto(2001, 500))).toContain(
      'max_slots_per_version',
    );
    expect(failedProps(policyDto(2000, 501))).toContain(
      'max_slots_per_request',
    );
    expect(
      slotLimitCode(() =>
        assertSlotLimits(POLICY, 1501, entries(500, 'append')),
      )?.code,
    ).toBe(ErrorCode.TIMETABLE_SLOT_LIMIT);
  });
});
