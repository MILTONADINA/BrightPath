import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

/** Recovery request. The address is never echoed back or logged by the route. */
export class RequestRecoveryDto {
  @ApiProperty({ maxLength: 320 })
  @IsEmail()
  @MaxLength(320)
  email!: string;
}

/**
 * Recovery completion. tokenHash is the single-use hash from the emailed link.
 * Password length is bounded by bytes in the lifecycle; the provider applies
 * its own password policy.
 */
export class CompleteRecoveryDto {
  @ApiProperty({ maxLength: 512 })
  @IsString()
  @MinLength(1)
  @MaxLength(512)
  tokenHash!: string;

  @ApiProperty({ maxLength: 1024 })
  @IsString()
  @MinLength(1)
  @MaxLength(1024)
  password!: string;
}
