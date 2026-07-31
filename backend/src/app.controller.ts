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
import { ContactSubmissionService } from './contact-submission.service';
import { Public } from './auth/public.decorator';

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
 * Root controller — root endpoint + public contact form.
 */
@ApiTags('App')
@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly contactSubmissionService: ContactSubmissionService,
  ) {}

  @Get()
  @SkipThrottle()
  @ApiOperation({ summary: 'Root endpoint' })
  @ApiResponse({ status: 200, description: 'API welcome message' })
  getHello(): { message: string } {
    return { message: this.appService.getHello() };
  }

  @Post('contact')
  @Public()
  @Throttle({ long: { ttl: 3600000, limit: 3 } }) // 3 per hour per IP
  @ApiOperation({ summary: 'Submit contact form (public, no auth)' })
  @ApiResponse({ status: 201, description: 'Contact form submitted' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 429, description: 'Rate limit exceeded' })
  async submitContactForm(@Body() dto: ContactDto) {
    return this.contactSubmissionService.submit(dto);
  }
}
