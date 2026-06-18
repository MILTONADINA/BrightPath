import { IsString, IsEmail, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class InvitePrincipalDto {
  @ApiProperty({ description: 'Email address of the principal to invite' })
  @IsEmail()
  email!: string;

  @ApiProperty({ description: 'Full name of the principal to invite' })
  @IsString()
  @MaxLength(255)
  name!: string;
}
