import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

/** BP-ENROLMENT-CREATE-001 batch bound (K14 third row): at most 1,500 items. */
export const MEMBERSHIP_BATCH_MAX_ITEMS = 1500;

/**
 * One membership item. The intent id is the restart key: resend the same value
 * after an interruption and the membership is not created twice.
 */
export class CreateMembershipBatchRowDto {
  @ApiProperty({
    description:
      'Client-generated UUID for this membership. Resend the same value to resume a batch without a duplicate membership.',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Existing learner of the caller school',
    format: 'uuid',
  })
  @IsUUID()
  student_id!: string;

  @ApiProperty({
    description: 'Class section of the caller school',
    format: 'uuid',
  })
  @IsUUID()
  class_section_id!: string;

  @ApiProperty({
    description: 'Academic period (academic year) of the membership',
    format: 'uuid',
  })
  @IsUUID()
  academic_year_id!: string;
}

/** Membership batch: validated as a whole, then committed in bounded chunks. */
export class CreateMembershipBatchDto {
  @ApiProperty({
    description: `Memberships to create (1 to ${MEMBERSHIP_BATCH_MAX_ITEMS})`,
    type: [CreateMembershipBatchRowDto],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MEMBERSHIP_BATCH_MAX_ITEMS)
  @ValidateNested({ each: true })
  @Type(() => CreateMembershipBatchRowDto)
  memberships!: CreateMembershipBatchRowDto[];
}
