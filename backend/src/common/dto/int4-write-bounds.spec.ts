import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';
import { HttpExceptionFilter } from '../filters/http-exception.filter';
import { ErrorCode } from '../errors/error-codes';
import { auditFormInputs } from '../ux/ux-form-input.helper';
import { CreateTermDto, UpdateTermDto } from '../../academic/dto/academic.dto';
import { AcademicCreateCourseMaterialDto } from '../../academic/dto/course-material.dto';
import {
  CreateDormitoryDto,
  CreateMessBillDto,
  CreateRoomDto,
  UpdateDormitoryDto,
  UpdateMessBillDto,
  UpdateRoomDto,
} from '../../boarding/dto/boarding.dto';
import {
  CreateGradeLevelDto,
  UpdateClassDto,
  UpdateGradeLevelDto,
} from '../../classes/dto/update-class.dto';
import {
  CreateFeeReminderRuleDto,
  UpdateFeeReminderRuleDto,
} from '../../finance/dto/fee-reminder-rule.dto';
import { EntitlementsIncrementUsageDto } from '../../entitlements/dto/increment-usage.dto';
import {
  CreateRubricCriterionDto,
  CreateRubricLevelDto,
} from '../../grades/dto/create-rubric.dto';
import { CreateCareerActivityDto } from '../../institution/dto/institution.dto';
import { CreateCourseMaterialDto } from '../../lms/dto/create-course-material.dto';
import { TrackMaterialProgressDto } from '../../lms/dto/material-progress.dto';
import { CourseUnitImportRowDto } from '../../misc/dto/misc-misc.dto';
import { CreateOfflinePackDto } from '../../offline/dto/create-offline-pack.dto';
import { CreateTimetableEntryDto } from '../../timetable/dto/timetable.dto';
import {
  CreateRouteDto,
  CreateRouteStopDto,
  StopOrderItemDto,
  UpdateRouteDto,
  UpdateRouteStopDto,
  UpdateVehicleDto,
} from '../../transport/dto/transport.dto';
import {
  CreateCompetencyAssessmentDto,
  CreateCompetencyUnitDto,
  CreateLogbookEntryDto,
  UpdateCompetencyUnitDto,
  UpdateLogbookEntryDto,
} from '../../tvet/dto/tvet.dto';

type DtoConstructor = new () => object;

/**
 * INV-CONTRACT-007 / INV-VERIFY-013 regression matrix for the completed R71
 * sweep. Each entry is a traced DTO field that reaches a PostgreSQL INTEGER
 * (int4) column, including aliases and conditional destinations. Query-only,
 * response-only and JSON fields are deliberately absent; finite BIGINT paths
 * are exercised separately below.
 */
const INT4_WRITERS: ReadonlyArray<readonly [string, DtoConstructor, string]> = [
  ['CreateTermDto.number', CreateTermDto, 'number'],
  ['UpdateTermDto.number', UpdateTermDto, 'number'],
  [
    'CreateDormitoryDto.current_occupancy',
    CreateDormitoryDto,
    'current_occupancy',
  ],
  ['CreateDormitoryDto.floor_count', CreateDormitoryDto, 'floor_count'],
  [
    'UpdateDormitoryDto.current_occupancy',
    UpdateDormitoryDto,
    'current_occupancy',
  ],
  ['UpdateDormitoryDto.floor_count', UpdateDormitoryDto, 'floor_count'],
  ['CreateRoomDto.current_occupancy', CreateRoomDto, 'current_occupancy'],
  ['UpdateRoomDto.current_occupancy', UpdateRoomDto, 'current_occupancy'],
  ['CreateMessBillDto.meals_consumed', CreateMessBillDto, 'meals_consumed'],
  ['UpdateMessBillDto.meals_consumed', UpdateMessBillDto, 'meals_consumed'],
  ['UpdateClassDto.capacity', UpdateClassDto, 'capacity'],
  ['CreateGradeLevelDto.level', CreateGradeLevelDto, 'level'],
  ['UpdateGradeLevelDto.level', UpdateGradeLevelDto, 'level'],
  [
    'CreateFeeReminderRuleDto.days_offset',
    CreateFeeReminderRuleDto,
    'days_offset',
  ],
  [
    'UpdateFeeReminderRuleDto.days_offset',
    UpdateFeeReminderRuleDto,
    'days_offset',
  ],
  ['CreateRubricLevelDto.sort_order', CreateRubricLevelDto, 'sort_order'],
  [
    'CreateRubricCriterionDto.sort_order',
    CreateRubricCriterionDto,
    'sort_order',
  ],
  [
    'CreateCareerActivityDto.max_participants',
    CreateCareerActivityDto,
    'max_participants',
  ],
  [
    'CreateCourseMaterialDto.duration_seconds',
    CreateCourseMaterialDto,
    'duration_seconds',
  ],
  [
    'CreateCourseMaterialDto.display_order',
    CreateCourseMaterialDto,
    'display_order',
  ],
  [
    'TrackMaterialProgressDto.time_spent_seconds',
    TrackMaterialProgressDto,
    'time_spent_seconds',
  ],
  ['CourseUnitImportRowDto.credits', CourseUnitImportRowDto, 'credits'],
  [
    'CourseUnitImportRowDto.order_number',
    CourseUnitImportRowDto,
    'order_number',
  ],
  [
    'CreateTimetableEntryDto.period_number',
    CreateTimetableEntryDto,
    'period_number',
  ],
  ['UpdateVehicleDto.capacity', UpdateVehicleDto, 'capacity'],
  ['CreateRouteDto.capacity', CreateRouteDto, 'capacity'],
  ['UpdateRouteDto.capacity', UpdateRouteDto, 'capacity'],
  ['UpdateRouteStopDto.stop_order', UpdateRouteStopDto, 'stop_order'],
  ['StopOrderItemDto.order', StopOrderItemDto, 'order'],
  [
    'CreateCompetencyUnitDto.theory_hours',
    CreateCompetencyUnitDto,
    'theory_hours',
  ],
  [
    'CreateCompetencyUnitDto.practical_hours',
    CreateCompetencyUnitDto,
    'practical_hours',
  ],
  [
    'CreateCompetencyUnitDto.total_hours',
    CreateCompetencyUnitDto,
    'total_hours',
  ],
  [
    'UpdateCompetencyUnitDto.theory_hours',
    UpdateCompetencyUnitDto,
    'theory_hours',
  ],
  [
    'UpdateCompetencyUnitDto.practical_hours',
    UpdateCompetencyUnitDto,
    'practical_hours',
  ],
  [
    'UpdateCompetencyUnitDto.total_hours',
    UpdateCompetencyUnitDto,
    'total_hours',
  ],
  [
    'CreateCompetencyAssessmentDto.attempt_number',
    CreateCompetencyAssessmentDto,
    'attempt_number',
  ],
  ['CreateLogbookEntryDto.week_number', CreateLogbookEntryDto, 'week_number'],
  ['UpdateLogbookEntryDto.week_number', UpdateLogbookEntryDto, 'week_number'],
];

describe('DTO writers fit their int4 columns', () => {
  it.each(INT4_WRITERS)(
    '%s rejects the first positive int4 overflow',
    async (_label, Dto, field) => {
      const errors = await validate(
        plainToInstance(Dto, { [field]: 2_147_483_648 }),
      );
      expect(
        errors.find((error) => error.property === field)?.constraints,
      ).toHaveProperty('max');
    },
  );
});

// The create service deliberately ignores client stop_order and computes max+1,
// so this is not a gate-42 DTO→column binding. Keep the explicitly published
// input bounded for create/update wire consistency without mislabelling it a
// reviewed write path.
describe('ignored route-stop create order remains bounded', () => {
  it('rejects int4 overflow in the accepted legacy field', async () => {
    const errors = await validate(
      plainToInstance(CreateRouteStopDto, { stop_order: 2_147_483_648 }),
    );
    expect(
      errors.find((error) => error.property === 'stop_order')?.constraints,
    ).toHaveProperty('max');
  });
});

const BIGINT_NUMBER_WRITERS: ReadonlyArray<
  readonly [string, DtoConstructor, string]
> = [
  [
    'AcademicCreateCourseMaterialDto.file_size',
    AcademicCreateCourseMaterialDto,
    'file_size',
  ],
  [
    'CreateCourseMaterialDto.file_size_bytes',
    CreateCourseMaterialDto,
    'file_size_bytes',
  ],
  ['CreateOfflinePackDto.size_bytes', CreateOfflinePackDto, 'size_bytes'],
  [
    'EntitlementsIncrementUsageDto.incrementBy',
    EntitlementsIncrementUsageDto,
    'incrementBy',
  ],
];

describe('number DTOs converted to BIGINT stay exactly representable', () => {
  it.each(BIGINT_NUMBER_WRITERS)(
    '%s rejects the first integer above Number.MAX_SAFE_INTEGER',
    async (_label, Dto, field) => {
      const errors = await validate(
        plainToInstance(Dto, { [field]: 9_007_199_254_740_992 }),
      );
      expect(
        errors.find((error) => error.property === field)?.constraints,
      ).toHaveProperty('max');
    },
  );
});

// Feature 40 D4 anchor, rows FR-011 (BP-UX-FORM-INPUT-001): server-supplied facet only; the UI
// half of the criterion is carried by the D3 Playwright/Vitest/Dart cases.
describe('BPA-UX-ACCESSIBILITY D4', () => {
  /** The global ValidationPipe exceptionFactory shape (app-setup.ts). */
  const reject = (errors: ValidationError[]) =>
    new BadRequestException({
      message: 'Validation failed',
      errors: errors.map((e) => ({
        field: e.property,
        constraints: e.constraints,
      })),
    });
  const envelope = (exception: unknown) => {
    const json = jest.fn();
    const response = { status: jest.fn().mockReturnThis(), json };
    const host: any = {
      switchToHttp: () => ({
        getResponse: () => response,
        getRequest: () => ({
          url: '/api/v1/x',
          path: '/api/v1/x',
          method: 'POST',
          headers: {},
        }),
      }),
    };
    new HttpExceptionFilter().catch(exception, host);
    return {
      status: response.status.mock.calls[0][0],
      body: json.mock.calls[0][0],
    };
  };

  it('BP-UX-FORM-INPUT-AC-001: autofill cannot select role, consent, payer link or destructive confirmation', async () => {
    const overflow = 2_147_483_648;
    for (const [label, Dto, field] of INT4_WRITERS) {
      const errors = await validate(
        plainToInstance(Dto, { [field]: overflow }),
      );
      const { status, body } = envelope(reject(errors));
      // The rejection names the field the person must change...
      expect({ label, status }).toEqual({ label, status: 400 });
      expect(body.error.next_action).toBe('CORRECT_FIELDS');
      expect(body.error.fields).toContainEqual({
        path: field,
        code: ErrorCode.VALIDATION_FIELD_INVALID,
      });
      // ...and never echoes the entered value, so the client keeps its own
      // copy of the input instead of re-rendering a server echo.
      expect(JSON.stringify(body)).not.toContain(String(overflow));
    }

    // A missing value is named as required, not as malformed.
    const missing = envelope(
      reject([
        {
          property: 'consent_confirmed',
          constraints: {
            isDefined: 'consent_confirmed should not be null or undefined',
          },
        } as ValidationError,
      ]),
    );
    expect(missing.body.error.fields).toEqual([
      { path: 'consent_confirmed', code: ErrorCode.VALIDATION_FIELD_REQUIRED },
    ]);

    // The server-published autofill contract: protected fields must render
    // autocomplete="off" and required rules must be textual, not colour-only.
    expect(
      auditFormInputs([
        {
          name: 'role',
          kind: 'role',
          autocomplete: undefined,
          label: 'Role (required)',
          required: true,
        },
        {
          name: 'consent',
          kind: 'consent',
          autocomplete: 'on',
          label: 'Consent',
          required: true,
        },
        {
          name: 'payer',
          kind: 'payer_link',
          autocomplete: 'off',
          label: 'Payer (required)',
          required: true,
        },
        {
          name: 'confirm',
          kind: 'destructive_confirmation',
          autocomplete: 'off',
          label: 'Type DELETE (required)',
          required: true,
        },
      ]),
    ).toEqual([
      { field: 'role', rule: 'autofill_on_protected_field' },
      { field: 'consent', rule: 'autofill_on_protected_field' },
      { field: 'consent', rule: 'required_not_textual' },
    ]);
  });
});
