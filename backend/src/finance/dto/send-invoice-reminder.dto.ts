import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

/**
 * Send a payment reminder for a single invoice. tenantId is intentionally NOT
 * accepted here — the invoice is re-scoped to the caller's JWT tenant in the
 * service. `emails` is only used for the email channel.
 */
export class SendInvoiceReminderDto {
  @ApiPropertyOptional({
    description: 'Delivery channel',
    enum: ['email', 'sms', 'whatsapp', 'in_app'],
    default: 'email',
  })
  @IsOptional()
  @IsIn(['email', 'sms', 'whatsapp', 'in_app'])
  channel?: string;

  @ApiPropertyOptional({ description: 'Reminder message body' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  message?: string;

  @ApiPropertyOptional({ description: 'Email subject line' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  subject?: string;

  @ApiPropertyOptional({
    description: 'Recipient email addresses (email channel only)',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsEmail({}, { each: true })
  emails?: string[];

  // Accepted but ignored: tenant is always derived from the JWT. Declared so
  // the global forbidNonWhitelisted ValidationPipe does not 400 the legacy body.
  @ApiPropertyOptional({ description: 'Deprecated — ignored; tenant from JWT' })
  @IsOptional()
  @IsString()
  tenantId?: string;
}
