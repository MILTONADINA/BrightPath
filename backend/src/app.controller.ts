import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { AppService } from './app.service';

/**
 * Root controller — serves the root endpoint only.
 * Health checks are owned by HealthController in common/health.controller.ts.
 * SkipThrottle: root endpoint is called by monitoring — must not be rate-limited.
 */
@ApiTags('App')
@SkipThrottle()
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOperation({ summary: 'Root endpoint' })
  getHello(): { message: string } {
    return { message: this.appService.getHello() };
  }
}
