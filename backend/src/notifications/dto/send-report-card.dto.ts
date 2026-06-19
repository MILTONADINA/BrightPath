import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

/** Body for POST /notifications/send-report-card. */
export class SendReportCardDto {
  @ApiProperty({ description: 'Student UUID', format: 'uuid' })
  @IsUUID()
  studentId!: string;

  @ApiProperty({ description: 'Term UUID', format: 'uuid' })
  @IsUUID()
  termId!: string;

  @ApiProperty({ description: 'Recipient email address' })
  @IsEmail()
  recipientEmail!: string;

  @ApiPropertyOptional({ description: 'Recipient display name' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  recipientName?: string;
}
