import { Controller, Get, Post, Body } from '@nestjs/common';
import {
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import {
  IsString,
  IsEmail,
  IsNotEmpty,
  MaxLength,
  IsOptional,
} from 'class-validator';
import { AppService } from './app.service';
import { Public } from './auth/public.decorator';
import { SkipIdempotency } from './common/skip-idempotency.decorator';
import { contactFormPausedError } from './contact/contact-form-paused';
import { ContactPausedErrorResponseDto } from './contact/contact-paused-error.dto';

export class ContactDto {
  @ApiProperty({ maxLength: 200 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name!: string;

  @ApiProperty({ format: 'email' })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsString()
  @IsOptional()
  @MaxLength(200)
  schoolName?: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  country?: string;

  // Portal contact/demo/careers form sends a free-text subject line.
  @ApiPropertyOptional({ maxLength: 200 })
  @IsString()
  @IsOptional()
  @MaxLength(200)
  subject?: string;

  // Lead-capture origin: 'general' | 'demo' | 'careers' (free text, validated length only).
  @ApiPropertyOptional({ maxLength: 50 })
  @IsString()
  @IsOptional()
  @MaxLength(50)
  type?: string;

  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  message!: string;
}

/**
 * Root controller — root endpoint + the paused public contact form.
 */
@ApiTags('App')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @SkipThrottle()
  @ApiOperation({ summary: 'Root endpoint' })
  @ApiResponse({ status: 200, description: 'API welcome message' })
  getHello(): { message: string } {
    return { message: this.appService.getHello() };
  }

  @Post('contact')
  @Public()
  @SkipIdempotency()
  @Throttle({ long: { ttl: 3600000, limit: 3 } }) // 3 per hour per IP
  @ApiOperation({
    summary:
      'Contact form (paused, LB-08 interim): always refused, stores nothing',
  })
  @ApiResponse({
    status: 503,
    description:
      'Contact form paused (CONTACT_FORM_PAUSED); nothing is stored or sent',
    type: ContactPausedErrorResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 429, description: 'Rate limit exceeded' })
  submitContactForm(@Body() _dto: ContactDto): Promise<never> {
    // LB-08 interim (OWNER-LEGAL-001): no persistence and no email. The DTO
    // stays validated so the contract is unchanged while the form is paused.
    // @SkipIdempotency keeps the global interceptor from reserving a row for a
    // keyed request, so a retry with the same key still receives this 503.
    return Promise.reject(contactFormPausedError());
  }
}
