import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class ImportGuardianLinkDto {
  @ApiProperty({ example: 'guardian@example.com' })
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @ApiProperty({ example: 'Amina' })
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  first_name!: string;

  @ApiProperty({ example: 'Diallo' })
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  last_name!: string;

  @ApiProperty({ example: '+254700000001' })
  @IsString()
  @MinLength(10)
  @MaxLength(20)
  phone!: string;

  @ApiProperty({ example: 'ADM-001' })
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  admission_number!: string;

  @ApiProperty({ example: 'mother' })
  @IsString()
  @Matches(/\S/)
  @MaxLength(50)
  relationship!: string;
}
