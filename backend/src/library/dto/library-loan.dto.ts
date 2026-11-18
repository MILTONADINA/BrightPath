import {
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * FR-017 (BP-LIBRARY-LOAN-001): a loan names the one physical copy it lends, the
 * one borrower, the custody version the caller read, and its intent. The due date
 * is a tenant-local calendar date (YYYY-MM-DD); the server stamps the loan date.
 */
export class CommitCopyLoanDto {
  @ApiProperty({ description: 'Physical copy to lend', format: 'uuid' })
  @IsUUID()
  copy_id!: string;

  @ApiProperty({
    description: 'Borrower (student or staff) ID',
    format: 'uuid',
  })
  @IsUUID()
  borrower_id!: string;

  @ApiProperty({ description: 'Borrower type', enum: ['student', 'staff'] })
  @IsIn(['student', 'staff'])
  borrower_type!: 'student' | 'staff';

  @ApiProperty({
    description: 'Due calendar date in the tenant timezone (YYYY-MM-DD)',
    example: '2026-12-01',
  })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  due_date!: string;

  @ApiProperty({
    description: 'Copy custody version the caller last read',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Max(1000000)
  expected_version!: number;

  @ApiProperty({
    description: 'Client intent ID (FR-003); a retry reuses this value',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional({
    description:
      'Live reservation of this title this borrower is collecting; a stale one is refused with 410',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  reservation_id?: string;
}
