import { ApiProperty } from '@nestjs/swagger';
import { IsISO8601, IsUUID, Matches, MaxLength } from 'class-validator';
import { GovernedRecordIntentDto } from '../../../queues/dto/governed-record.dto';

export class DraftEvidenceHoldDto extends GovernedRecordIntentDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() targetId!: string;
  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  @Matches(/Z$/)
  expiresAt!: string;
  @ApiProperty({ maxLength: 200 })
  @Matches(/\S/)
  @MaxLength(200)
  purpose!: string;
}
