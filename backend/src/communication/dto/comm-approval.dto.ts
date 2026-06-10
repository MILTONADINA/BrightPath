import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  IsISO8601,
  MaxLength,
} from 'class-validator';

export enum ApprovalDecision {
  APPROVED = 'approved',
  REJECTED = 'rejected',
}

/** Body for POST /communication/approvals — request approval for a message. */
export class CreateApprovalDto {
  @ApiProperty({ description: 'Message/template UUID to gate', format: 'uuid' })
  @IsUUID()
  messageId!: string;

  @ApiProperty({ description: 'Role expected to review (e.g. principal)' })
  @IsString()
  @MaxLength(100)
  reviewerRole!: string;

  @ApiPropertyOptional({ description: 'ISO expiry for the approval window' })
  @IsOptional()
  @IsISO8601()
  expiresAt?: string;

  @ApiPropertyOptional({ description: 'Priority label (advisory)' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  priority?: string;

  @ApiPropertyOptional({ description: 'Reason / note for the reviewer' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reason?: string;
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
