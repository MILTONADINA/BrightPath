import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';

/**
 * BP-APPLICATION-WITHDRAW-001 body. The withdrawing principal and its authority
 * basis come from the authenticated principal and the respondent-authority port,
 * never from the body. Withdrawal carries no reason field: the spec names none,
 * so none is collected (data minimisation).
 */
export class AdmissionsWithdrawApplicationDto {
  @ApiProperty({
    maxLength: 120,
    description: 'Client-generated stable intent identifier for replay',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'School leaf organization id' })
  @IsUUID()
  organization_id!: string;
}

/** BP-APPLICATION-WITHDRAW-001 2xx body: the one withdrawal of the application. */
export class AdmissionsWithdrawalViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  application_id!: string;

  @ApiProperty({ enum: ['APPLICANT', 'REPRESENTATIVE'] })
  authority_basis!: string;

  @ApiProperty({
    format: 'uuid',
    nullable: true,
    type: String,
    description: 'Offer withdrawn with the application, when one was current',
  })
  offer_id!: string | null;

  @ApiProperty({
    enum: ['RELEASED', 'NONE'],
    description: 'Capacity outcome: a held reservation is released once',
  })
  capacity_outcome!: string;

  @ApiProperty({ maxLength: 120 })
  intent_id!: string;

  @ApiProperty({ format: 'date-time' })
  created_at!: Date;
}
