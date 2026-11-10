import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

/** Claim a custom domain for the caller's tenant (FR-021). */
export class IssueTenantDomainClaimDto {
  @ApiProperty({
    maxLength: 253,
    description: 'Lowercase fully qualified domain to claim',
  })
  @IsString()
  @MaxLength(253)
  domain!: string;

  @ApiProperty({
    minLength: 16,
    maxLength: 200,
    description: 'Client-generated idempotency intent for this claim',
  })
  @IsString()
  @MinLength(16)
  @MaxLength(200)
  intent_id!: string;
}
