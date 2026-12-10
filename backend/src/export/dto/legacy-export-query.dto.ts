import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, Matches, MaxLength } from 'class-validator';

/** Syntax matches ExportLifecycleGuard; this DTO never grants export authority. */
export class LegacyExportQueryDto {
  @ApiProperty({ example: 'statutory_return', minLength: 2, maxLength: 64 })
  @MaxLength(64)
  @Matches(/^[a-z][a-z0-9_.-]{1,63}$/)
  purpose!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  recipient_id!: string;
}
