import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { buildStaffUpdateData } from '../staff-update.helper';
import { DECORATORS } from '@nestjs/swagger';
import { randomUUID } from 'node:crypto';
import { UpdateStaffDto } from './update-staff.dto';
import * as D from './work-and-leave.dto';
import { WorkAndLeaveController } from '../work-and-leave.controller';
import {
  routesOf,
  validates,
} from '../../../test/support/work-and-leave-memory-db';

/**
 * UpdateStaffDto is the generic staff PATCH. Feature 43 (FR-001, FR-003): terms
 * and schedules are effective-dated versions with their own operations, so the
 * generic contract must not be a second, unversioned way to change them.
 */
describe('UpdateStaffDto', () => {
  it('accepts the staff columns the portal edits', async () => {
    await expect(
      validates(UpdateStaffDto, {
        designation: 'Senior Teacher',
        employee_type: 'part_time',
        employment_status: 'active',
        hire_date: '2026-01-15',
      }),
    ).resolves.toMatchObject({ designation: 'Senior Teacher' });
  });

  it('clamps salary to the column scale and range', async () => {
    await expect(
      validates(UpdateStaffDto, { salary: '85000.50' }),
    ).resolves.toEqual(expect.any(Object));
    await expect(
      validates(UpdateStaffDto, { salary: '1.234' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      validates(UpdateStaffDto, { salary: '-1.00' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('graph-work-and-leave D3 contract', () => {
  const generic = { designation: 'Teacher' };
  const intent = () => ({ intent_id: randomUUID() });

  it('BP-EMPLOYMENT-CHANGE-AC-001 Concurrent term change is rejected on a stale base', async () => {
    // The generic PATCH carries no versioned-term field and no base version,
    // so it cannot change terms without the compare-and-swap.
    for (const field of [
      'compensation_ref',
      'schedule_ref',
      'location_ref',
      'benefits_ref',
      'notice_ref',
      'expected_version',
      'effective_from',
      'effective_to',
      'corrects_version',
    ]) {
      await expect(
        validates(UpdateStaffDto, { ...generic, [field]: 'x' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }

    // The legacy in-place compensation field is flagged deprecated and points
    // at the versioned operation. Expand step: StaffService.update refuses it
    // (400 EMPLOYMENT.COMPENSATION.USE_TERMS_ROUTE) for every tenant that admits
    // the family (staff.service.spec.ts); removing the field from this DTO is the
    // contract step, taken when the portal form stops sending it.
    const salary = Reflect.getMetadata(
      DECORATORS.API_MODEL_PROPERTIES,
      UpdateStaffDto.prototype,
      'salary',
    ) as { deprecated?: boolean; description?: string };
    expect(salary.deprecated).toBe(true);
    expect(salary.description).toContain('employment-terms');

    // The versioned operation is HR-only and requires the base version, so a
    // stale edit is expressible only there, where the swap rejects it.
    const route = routesOf(WorkAndLeaveController).find(
      (r) => r.handler === 'terms',
    );
    expect(route).toMatchObject({
      verb: 'POST',
      path: 'staff/:id/employment-terms',
      roles: D.HR_ROLES,
    });
    const terms = {
      effective_from: '2026-06-01',
      reason: 'Raise',
      ...intent(),
    };
    await expect(validates(D.TermVersionDto, terms)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(
      validates(D.TermVersionDto, { ...terms, expected_version: 3 }),
    ).resolves.toMatchObject({ expected_version: 3 });
    await expect(
      validates(D.TermVersionDto, { ...terms, expected_version: 3, amount: 1 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('BP-EMPLOYMENT-WORK-SCHEDULE-AC-001 A schedule is planned work and changes keep the prior schedule', async () => {
    // The generic PATCH accepts no schedule, shift or clock field.
    for (const field of [
      'shifts',
      'schedule',
      'working_hours',
      'weekday',
      'starts_at',
      'ends_at',
      'observed_at',
      'approved_minutes',
    ]) {
      await expect(
        validates(UpdateStaffDto, { ...generic, [field]: 'x' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }

    // A schedule payload is a plan only: it refuses clock, timesheet, leave and
    // payroll fields, so it cannot double as time evidence.
    const draft = {
      staff_id: randomUUID(),
      expected_version: 0,
      effective_from: '2026-03-02',
      shifts: [{ weekday: 1, starts_at: '08:00', ends_at: '16:00' }],
      ...intent(),
    };
    await expect(validates(D.ScheduleDraftDto, draft)).resolves.toEqual(
      expect.any(Object),
    );
    for (const field of [
      'observed_at',
      'approved_minutes',
      'leave_type',
      'cohort_id',
      'quantity',
    ]) {
      await expect(
        validates(D.ScheduleDraftDto, { ...draft, [field]: 'x' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }

    // A change names the base version (so the prior schedule is preserved) and
    // publishing records the notice obligation.
    const { expected_version: _base, ...noBase } = draft;
    void _base;
    await expect(validates(D.ScheduleDraftDto, noBase)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(
      validates(D.SchedulePublishDto, { notice_ref: 'N-1', ...intent() }),
    ).resolves.toEqual(expect.any(Object));
    await expect(
      validates(D.SchedulePublishDto, intent()),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('UpdateStaffDto salary contract', () => {
  it('accepts and preserves an exact Decimal(15,2) string', async () => {
    const dto = plainToInstance(UpdateStaffDto, { salary: '85000.25' });
    expect(await validate(dto)).toHaveLength(0);
    expect((buildStaffUpdateData(dto) as { salary?: unknown }).salary).toBe(
      '85000.25',
    );
  });

  it.each([85000.25, '85000.2', '-1.00', '10000000000000.00'])(
    'rejects a non-canonical salary %p',
    async (salary) => {
      const errors = await validate(
        plainToInstance(UpdateStaffDto, { salary }),
      );
      expect(errors.some((error) => error.property === 'salary')).toBe(true);
    },
  );
});
