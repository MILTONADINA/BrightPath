import { ApiProperty } from '@nestjs/swagger';

/**
 * Feature 42 FR-017: DELETE /staff/:id response. `count` keeps the legacy
 * BatchPayload shape; `exit_report` lists each exit item separately
 * (staff-exit-report.helper.ts). Response-only DTO: no request body.
 */
export const STAFF_EXIT_ITEMS = [
  'GRANT_REVOCATION',
  'DEVICE_SESSION_REVOCATION',
  'BFF_SESSION_REVOCATION',
  'DOCUMENT_ACCESS',
  'PAYROLL_RECOVERY',
  'ASSET_RETURN',
  'HANDOVER',
  'RETENTION',
] as const;

export const STAFF_EXIT_ITEM_STATUSES = [
  'DONE',
  'NOT_REQUIRED',
  'INTERRUPTED',
  'NOT_IN_PROFILE',
] as const;

export class StaffOffboardingExitReportLineDto {
  @ApiProperty({ enum: STAFF_EXIT_ITEMS, enumName: 'StaffOffboardingExitItem' })
  item!: (typeof STAFF_EXIT_ITEMS)[number];

  @ApiProperty({
    enum: STAFF_EXIT_ITEM_STATUSES,
    enumName: 'StaffOffboardingExitItemStatus',
  })
  status!: (typeof STAFF_EXIT_ITEM_STATUSES)[number];
}

export class StaffOffboardingResultDto {
  @ApiProperty({ description: 'Staff rows offboarded (0 or 1).' })
  count!: number;

  @ApiProperty({ type: [StaffOffboardingExitReportLineDto] })
  exit_report!: StaffOffboardingExitReportLineDto[];
}
