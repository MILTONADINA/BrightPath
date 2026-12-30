import { plainToInstance } from 'class-transformer';
import {
  InstitutionModelAgePolicyDto,
  InstitutionModelAttendancePolicyDto,
  InstitutionModelCalendarPolicyDto,
  InstitutionModelGradingPolicyDto,
  InstitutionModelGuardianPolicyDto,
  InstitutionModelKeysetQueryDto,
  InstitutionModelPublishPolicyDto,
} from './organization-institutions.dto';

describe('InstitutionModelKeysetQueryDto query coercion', () => {
  it('coerces numeric query strings so the integer bounds apply', () => {
    const q = plainToInstance(InstitutionModelKeysetQueryDto, {
      limit: '25',
      before_version_no: '7',
    });
    expect(q.limit).toBe(25);
    expect(q.before_version_no).toBe(7);
  });
  it('leaves absent values undefined', () => {
    const q = plainToInstance(InstitutionModelKeysetQueryDto, {});
    expect(q.limit).toBeUndefined();
    expect(q.before_version_no).toBeUndefined();
  });
});

describe('InstitutionModelPublishPolicyDto nested policy typing', () => {
  it('instantiates each policy element as its own DTO class', () => {
    const dto = plainToInstance(InstitutionModelPublishPolicyDto, {
      age: { age_of_majority_years: 18 },
      guardian: { minor_requires_guardian: true },
      calendar: { calendar_ref: 'c' },
      grading: { grading_scheme_ref: 'g' },
      attendance: { attendance_mode: 'daily' },
    });
    expect(dto.age).toBeInstanceOf(InstitutionModelAgePolicyDto);
    expect(dto.guardian).toBeInstanceOf(InstitutionModelGuardianPolicyDto);
    expect(dto.calendar).toBeInstanceOf(InstitutionModelCalendarPolicyDto);
    expect(dto.grading).toBeInstanceOf(InstitutionModelGradingPolicyDto);
    expect(dto.attendance).toBeInstanceOf(InstitutionModelAttendancePolicyDto);
  });
});
