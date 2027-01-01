import { ApiProperty } from '@nestjs/swagger';
import { SchoolLeaveKindDto } from './school-leave.dto';

export class SchoolLeaveDraftViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ type: 'integer' }) revision!: number;
  @ApiProperty() effective_from!: string;
  @ApiProperty({ type: [SchoolLeaveKindDto] }) kinds!: SchoolLeaveKindDto[];
  @ApiProperty({ description: 'The reader drafted, so cannot publish' })
  drafted_by_you!: boolean;
}

export class SchoolLeaveVersionViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty() effective_from!: string;
  @ApiProperty({ type: [SchoolLeaveKindDto] }) kinds!: SchoolLeaveKindDto[];
}

export class SchoolLeavePolicyViewDto {
  @ApiProperty({ type: SchoolLeaveVersionViewDto, nullable: true })
  published!: SchoolLeaveVersionViewDto | null;
  @ApiProperty({ type: SchoolLeaveDraftViewDto, nullable: true })
  draft!: SchoolLeaveDraftViewDto | null;
}

export class SchoolLeaveBalanceDto {
  @ApiProperty() leave_type_code!: string;
  @ApiProperty() days_per_year!: string;
  @ApiProperty() days_left!: string;
  @ApiProperty({ type: 'integer' }) notice_days!: number;
  @ApiProperty() half_days_allowed!: boolean;
}

export class SchoolLeaveRequestViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() leave_type_code!: string;
  @ApiProperty() start_date!: string;
  @ApiProperty() end_date!: string;
  @ApiProperty() days!: string;
  @ApiProperty() state!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
}

export class SchoolLeaveMineDto {
  @ApiProperty({ description: 'False: no published policy, so no request' })
  policy_published!: boolean;
  @ApiProperty({ type: [SchoolLeaveBalanceDto] })
  balances!: SchoolLeaveBalanceDto[];
  @ApiProperty({ type: [SchoolLeaveRequestViewDto] })
  requests!: SchoolLeaveRequestViewDto[];
}

export class SchoolLeavePendingItemDto extends SchoolLeaveRequestViewDto {
  @ApiProperty() staff_name!: string;
  @ApiProperty({ type: String, nullable: true }) reason!: string | null;
  @ApiProperty({ type: String, nullable: true }) appeal_grounds!: string | null;
}

export class SchoolLeavePendingDto {
  @ApiProperty({ type: [SchoolLeavePendingItemDto] })
  items!: SchoolLeavePendingItemDto[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}

export class SchoolLeaveDecidedDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) leave_request_id!: string;
  @ApiProperty() outcome!: string;
  @ApiProperty() approved_days!: string;
}
