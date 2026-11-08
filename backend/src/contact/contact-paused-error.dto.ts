import { ApiProperty } from '@nestjs/swagger';

/** Wire body of the 410 refusal from POST /contact (HttpExceptionFilter envelope). */
export class ContactPausedErrorBodyDto {
  @ApiProperty({
    enum: ['CONTACT_FORM_PAUSED'],
    example: 'CONTACT_FORM_PAUSED',
    description: 'Stable discriminator for the paused public contact form',
  })
  code!: string;

  @ApiProperty({
    description: 'Human-readable text; carries no submitted data',
  })
  message!: string;
}

export class ContactPausedErrorMetaDto {
  @ApiProperty({ format: 'date-time' }) timestamp!: string;
  @ApiProperty({ example: '/api/v1/contact' }) path!: string;
  @ApiProperty({ example: 'POST' }) method!: string;
}

/** The 410 body POST /contact answers while the public form is paused (LB-08 interim). */
export class ContactPausedErrorResponseDto {
  @ApiProperty({ enum: [false] }) success!: boolean;
  @ApiProperty({
    type: Object,
    nullable: true,
    example: null,
    description: 'Always null on an error response; carries no data',
  })
  data!: null;
  @ApiProperty({ type: () => ContactPausedErrorBodyDto })
  error!: ContactPausedErrorBodyDto;
  @ApiProperty({ type: () => ContactPausedErrorMetaDto })
  meta!: ContactPausedErrorMetaDto;
}
