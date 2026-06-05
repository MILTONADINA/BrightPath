import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export enum ApprovalDecision {
  APPROVED = 'approved',
  REJECTED = 'rejected',
}

/** Body for POST /communication/approvals/:id/review. */
export class ReviewApprovalDto {
  @ApiProperty({ enum: ApprovalDecision })
  @IsEnum(ApprovalDecision)
  status!: ApprovalDecision;

  @ApiPropertyOptional({
    description: 'Reason shown to the requester on rejection.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  rejectionReason?: string;
}
