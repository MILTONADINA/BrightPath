import { ApiProperty } from '@nestjs/swagger';
import { ApiDtoErrorsImpersonationSessionDto } from './auth-impersonation-response.dto';
import { IsUUID } from 'class-validator';
import { EndImpersonationDto } from './impersonation-end.dto';

export class BrowserSupportElevationStopDto extends EndImpersonationDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Display id; never authority. Must belong to this BFF session.',
  })
  @IsUUID('4')
  elevationId!: string;
}

/** SEC-039: display only. No token, handle, readable cookie, or bearer capability. */
export class BrowserSupportElevationResponseDto {
  @ApiProperty()
  elevated!: boolean;

  @ApiProperty({
    type: () => ApiDtoErrorsImpersonationSessionDto,
    nullable: true,
  })
  session!: ApiDtoErrorsImpersonationSessionDto | null;

  @ApiProperty({ type: String, nullable: true })
  reason!: string | null;
}
