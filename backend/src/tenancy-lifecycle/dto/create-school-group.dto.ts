import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUUID, Length, Matches } from 'class-validator';

export class CreateSchoolGroupDto {
  @ApiProperty({ minLength: 1, maxLength: 255 })
  @IsString()
  @Length(1, 255)
  @Matches(/\S/)
  name!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

export class SchoolGroupCreatedDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;
}
