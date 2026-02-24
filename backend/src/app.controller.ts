import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { PrismaService } from './prisma/prisma.service';

/**
 * Root controller with health check endpoints
 */
@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  getHello(): { message: string } {
    return { message: this.appService.getHello() };
  }

  /**
   * Basic health check endpoint
   * Returns 200 if the server is running
   */
  @Get('health')
  getHealth(): { status: string; timestamp: string } {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Deep health check that verifies database connectivity
   * Use this for more thorough health checks
   */
  @Get('health/db')
  async getHealthDb(): Promise<{
    status: string;
    database: string;
    timestamp: string;
  }> {
    try {
      // Simple query to verify database connection
      await this.prisma.$queryRaw`SELECT 1`;
      return {
        status: 'ok',
        database: 'connected',
        timestamp: new Date().toISOString(),
      };
    } catch {
      return {
        status: 'degraded',
        database: 'disconnected',
        timestamp: new Date().toISOString(),
      };
    }
  }
}
