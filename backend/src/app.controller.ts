import { Controller, Get, Post, Body, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import {
  IsString,
  IsEmail,
  IsNotEmpty,
  MaxLength,
  IsOptional,
} from 'class-validator';
import { AppService } from './app.service';

class ContactDto {
  @IsString() @IsNotEmpty() name!: string;
  @IsEmail() email!: string;
  @IsString() @IsOptional() schoolName?: string;
  @IsString() @IsOptional() country?: string;
  // Portal contact/demo/careers form sends a free-text subject line.
  @IsString() @IsOptional() @MaxLength(200) subject?: string;
  // Lead-capture origin: 'general' | 'demo' | 'careers' (free text, validated length only).
  @IsString() @IsOptional() @MaxLength(50) type?: string;
  @IsString() @IsNotEmpty() @MaxLength(1000) message!: string;
}

/**
 * Root controller — root endpoint + public contact form.
 */
@ApiTags('App')
@Controller()
export class AppController {
  private readonly logger = new Logger(AppController.name);

  constructor(private readonly appService: AppService) {}

  @Get()
  @SkipThrottle()
  @ApiOperation({ summary: 'Root endpoint' })
  @ApiResponse({ status: 200, description: 'API welcome message' })
  getHello(): { message: string } {
    return { message: this.appService.getHello() };
  }

  @Post('contact')
  @Throttle({ default: { ttl: 3600000, limit: 3 } }) // 3 per hour per IP
  @ApiOperation({ summary: 'Submit contact form (public, no auth)' })
  @ApiResponse({ status: 201, description: 'Contact form submitted' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 429, description: 'Rate limit exceeded' })
  async submitContactForm(@Body() dto: ContactDto) {
    this.logger.log(
      `Contact form [${dto.type || 'general'}]: ${dto.name} <${dto.email}> — ${dto.schoolName || 'N/A'} (${dto.country || 'N/A'})${dto.subject ? ` — ${dto.subject}` : ''}`,
    );

    // Fire-and-forget email to admin — failure does not affect response
    try {
      const apiKey = process.env.RESEND_API_KEY;
      if (apiKey) {
        const { Resend } = await import('resend');
        const resend = new Resend(apiKey);
        await resend.emails.send({
          from:
            process.env.MAIL_FROM ||
            process.env.EMAIL_FROM ||
            'BrightPath <onboarding@resend.dev>',
          to: 'miltonadina@gmail.com',
          subject: `BrightPath ${dto.type === 'demo' ? 'Demo Request' : dto.type === 'careers' ? 'Career Inquiry' : 'Contact'}: ${dto.subject || dto.schoolName || dto.name}`,
          text: `Name: ${dto.name}\nEmail: ${dto.email}\nSchool: ${dto.schoolName || 'N/A'}\nCountry: ${dto.country || 'N/A'}\nType: ${dto.type || 'general'}\nSubject: ${dto.subject || 'N/A'}\n\nMessage:\n${dto.message}`,
        });
      }
    } catch (e) {
      this.logger.warn(`Contact email failed (non-fatal): ${String(e)}`);
    }

    return { success: true };
  }
}
