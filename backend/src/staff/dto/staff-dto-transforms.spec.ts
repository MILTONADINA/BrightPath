import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { EmploymentCaseWorkspacePageQueryDto } from './employment-case-workspace.dto';
import { ListEmploymentComplaintsQueryDto } from './employment-complaint.dto';
import { ListExitCustodyItemsQueryDto } from './employment-exit-custody.dto';
import {
  EmploymentRelationshipsLinkageReviewQueryDto,
  EmploymentRelationshipsListQueryDto,
  EmploymentRelationshipsVersionDto,
} from './employment-relationships.dto';
import { EmploymentSafeguardingMineQueryDto } from './employment-safeguarding.dto';
import { PayrollPayslipListQueryDto } from './payroll-documents.dto';
import { PayrollRunListQueryDto } from './payroll-runs-read.dto';
import {
  PayrollAdjustmentDto,
  PayrollAmountDto,
  PayrollGrantDto,
  PayrollMemberDto,
  PayrollRunCreateDto,
  PayrollSourceChangeDto,
} from './payroll.dto';
import { StaffHireRecordResponseDto } from './staff-mutation-response.dto';
import { EmploymentRelationshipsStaffHireAccessDto } from '../staff-mutation-contract.helper';
import {
  WorkLeaveCriterionDto,
  WorkLeavePublishCriteriaDto,
  WorkLeaveRatingDto,
  WorkLeaveRecordAssessmentDto,
  WorkLeaveSourceRefDto,
} from '../work-leave/dto/work-leave-assessment.dto';
import {
  WorkLeaveCreateLeaveRequestDto,
  WorkLeaveEvidenceDto,
  WorkLeaveLeaveListQueryDto,
  WorkLeaveLeaveTypeDto,
  WorkLeavePublishLeavePolicyDto,
} from '../work-leave/dto/work-leave-leave.dto';
import {
  WorkLeaveDraftScheduleDto,
  WorkLeaveShiftDto,
  WorkLeaveVersionPageQueryDto,
} from '../work-leave/dto/work-leave-terms.dto';
import {
  WorkLeaveCorrectTimesheetDto,
  WorkLeavePayrollTimeInputDto,
  WorkLeaveTimesheetEntryDto,
} from '../work-leave/dto/work-leave-timesheet.dto';

describe('staff query DTOs coerce numeric query strings', () => {
  it.each([
    [EmploymentCaseWorkspacePageQueryDto, { limit: '7' }],
    [ListEmploymentComplaintsQueryDto, { limit: '7', offset: '3' }],
    [ListExitCustodyItemsQueryDto, { offset: '3' }],
    [EmploymentRelationshipsVersionDto, { expected_version: '2' }],
    [EmploymentRelationshipsListQueryDto, { limit: '7' }],
    [EmploymentRelationshipsLinkageReviewQueryDto, { limit: '7' }],
    [EmploymentSafeguardingMineQueryDto, { limit: '7' }],
    [PayrollPayslipListQueryDto, { limit: '7' }],
    [PayrollRunListQueryDto, { limit: '7' }],
    [WorkLeaveLeaveListQueryDto, { limit: '7' }],
    [WorkLeaveVersionPageQueryDto, { limit: '7', before_version: '4' }],
  ] as const)('%p', (cls, plain) => {
    const out = plainToInstance(cls as never, plain) as Record<string, unknown>;
    expect(Object.entries(plain).length).toBeGreaterThan(0);
    for (const [k, v] of Object.entries(plain)) expect(out[k]).toBe(Number(v));
  });
});

describe('staff body DTOs build nested instances for validation', () => {
  it('payroll run, member and source-change bodies', () => {
    const member = { base: { amount: '1.00' }, adjustments: [{ code: 'A' }] };
    const run = plainToInstance(PayrollRunCreateDto, {
      members: [member],
      grants: [{ capability: 'x' }],
    });
    expect(run.members[0]).toBeInstanceOf(PayrollMemberDto);
    expect(run.members[0].base).toBeInstanceOf(PayrollAmountDto);
    expect(run.members[0].adjustments[0]).toBeInstanceOf(PayrollAdjustmentDto);
    expect(run.grants[0]).toBeInstanceOf(PayrollGrantDto);
    expect(
      plainToInstance(PayrollSourceChangeDto, { members: [member] }).members[0],
    ).toBeInstanceOf(PayrollMemberDto);
  });

  it('work-and-leave assessment, leave, schedule and timesheet bodies', () => {
    expect(
      plainToInstance(WorkLeavePublishCriteriaDto, { criteria: [{}] })
        .criteria[0],
    ).toBeInstanceOf(WorkLeaveCriterionDto);
    const rec = plainToInstance(WorkLeaveRecordAssessmentDto, {
      source_refs: [{}],
      ratings: [{}],
    });
    expect(rec.source_refs[0]).toBeInstanceOf(WorkLeaveSourceRefDto);
    expect(rec.ratings[0]).toBeInstanceOf(WorkLeaveRatingDto);
    expect(
      plainToInstance(WorkLeavePublishLeavePolicyDto, { leave_types: [{}] })
        .leave_types[0],
    ).toBeInstanceOf(WorkLeaveLeaveTypeDto);
    expect(
      plainToInstance(WorkLeaveCreateLeaveRequestDto, { evidence: {} })
        .evidence,
    ).toBeInstanceOf(WorkLeaveEvidenceDto);
    expect(
      plainToInstance(WorkLeaveDraftScheduleDto, { shifts: [{}] }).shifts[0],
    ).toBeInstanceOf(WorkLeaveShiftDto);
    expect(
      plainToInstance(WorkLeaveCorrectTimesheetDto, { entries: [{}] })
        .entries[0],
    ).toBeInstanceOf(WorkLeaveTimesheetEntryDto);
  });

  it('hire response documents its nested access type', () => {
    const meta = Reflect.getMetadata(
      'swagger/apiModelProperties',
      StaffHireRecordResponseDto.prototype,
      'access',
    ) as { type: () => unknown };
    expect(meta.type()).toBe(EmploymentRelationshipsStaffHireAccessDto);
  });
});

describe('conditional validation', () => {
  const props = async (cls: new () => object, plain: object) =>
    (await validate(plainToInstance(cls, plain))).map((e) => e.property);

  it('a notice reference is required only when notice is required', async () => {
    expect(
      await props(WorkLeaveDraftScheduleDto, {
        notice_required: true,
        notice_ref: 5,
      }),
    ).toContain('notice_ref');
    expect(
      await props(WorkLeaveDraftScheduleDto, {
        notice_required: false,
        notice_ref: 5,
      }),
    ).not.toContain('notice_ref');
  });

  it('a payroll time input names exactly the source id its kind requires', async () => {
    const t = await props(WorkLeavePayrollTimeInputDto, {
      source_kind: 'TIMESHEET',
    });
    expect(t).toContain('source_timesheet_version_id');
    expect(t).not.toContain('source_leave_decision_id');
    const l = await props(WorkLeavePayrollTimeInputDto, {
      source_kind: 'LEAVE',
    });
    expect(l).toContain('source_leave_decision_id');
    expect(l).not.toContain('source_timesheet_version_id');
  });
});
