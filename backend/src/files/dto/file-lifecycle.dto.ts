import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUUID, Matches } from 'class-validator';

/** FR-008: separately authorized attachment of a USABLE file. */
export class FileLifecycleAttachDto {
  @ApiProperty({ example: 'student', pattern: '^[a-z][a-z_]{1,39}$' })
  @IsString()
  @Matches(/^[a-z][a-z_]{1,39}$/)
  entity_type!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  entity_id!: string;
}

export class FileLifecycleTransitionResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['QUARANTINED', 'USABLE', 'REJECTED'] })
  lifecycle_state!: 'QUARANTINED' | 'USABLE' | 'REJECTED';

  @ApiProperty({
    nullable: true,
    type: String,
    description: 'Refusal reason class when REJECTED',
  })
  reason!: string | null;
}

export class FileLifecycleAttachResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  entity_type!: string;

  @ApiProperty({ format: 'uuid' })
  entity_id!: string;
}
