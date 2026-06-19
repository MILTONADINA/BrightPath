import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  MaxLength,
} from 'class-validator';

/** Body for POST /communication/messages/broadcast. */
export class BroadcastMessageDto {
  @ApiPropertyOptional({ description: 'Subject line (advisory)' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  subject?: string;

  @ApiProperty({ description: 'Message body' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(10000)
  body!: string;

  @ApiPropertyOptional({ description: 'Priority label (advisory)' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  priority?: string;

  @ApiProperty({
    description:
      'Audience: all | all_parents | all_staff | all_students | role',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  recipientType!: string;
}

/** Body for POST /communication/messages/parent-to-school. */
export class ParentToSchoolMessageDto {
  @ApiProperty({ description: 'Student the message concerns', format: 'uuid' })
  @IsUUID()
  studentId!: string;

  @ApiProperty({ description: 'Message body to the school' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(10000)
  body!: string;
}
