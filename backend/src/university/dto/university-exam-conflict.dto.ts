import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, IsUUID, Length } from 'class-validator';

export const CONFLICT_KINDS = [
  'candidate',
  'supervisor',
  'examiner',
  'other',
] as const;
export type ConflictKind = (typeof CONFLICT_KINDS)[number];

/** POST /university/exams/registrations/:id/conflict-declarations (FR-017). */
export class DeclareExamConflictDto {
  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'School the declaration is under',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ description: 'The reviewer who holds the conflict' })
  @IsString()
  @Length(1, 100)
  declared_user_id!: string;

  @ApiProperty({ enum: CONFLICT_KINDS })
  @IsIn([...CONFLICT_KINDS])
  conflict_kind!: ConflictKind;

  @ApiProperty({ description: 'Why the reviewer is conflicted (1-500)' })
  @IsString()
  @Length(1, 500)
  reason!: string;
}
