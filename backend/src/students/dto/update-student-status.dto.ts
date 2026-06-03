import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateStudentStatusDto {
  @ApiProperty({
    description:
      'New status for the student (e.g. active, inactive, graduated)',
  })
  @IsString()
  status!: string;
}
