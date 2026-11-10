import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

/** Portal password login. Credentials go to NestJS only; never echoed back. */
export class BffLoginDto {
  @ApiProperty({ maxLength: 320 })
  @IsEmail()
  @MaxLength(320)
  email!: string;

  @ApiProperty({ maxLength: 1024 })
  @IsString()
  @MinLength(1)
  @MaxLength(1024)
  password!: string;
}

export class BffPrincipalDto {
  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  tenantId!: string | null;

  @ApiProperty()
  role!: string;

  @ApiProperty()
  mustChangePassword!: boolean;
}

/** Session-bound CSRF value only; no principal, no provider data. */
export class BffCsrfDto {
  @ApiProperty({
    description: 'Session-bound CSRF value for unsafe requests (X-BP-CSRF).',
  })
  csrfToken!: string;
}

/** Browser-safe projection. Carries no provider token and no handle. */
export class BffSessionStatusDto {
  @ApiProperty({ type: BffPrincipalDto })
  principal!: BffPrincipalDto;

  @ApiProperty({
    description: 'Session-bound CSRF value for unsafe requests (X-BP-CSRF).',
  })
  csrfToken!: string;
}
