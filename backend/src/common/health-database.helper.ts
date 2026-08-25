import type { Logger } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';

const REQUIRED_DATABASE_FUNCTIONS = [
  'get_tenant_entitlements',
  'create_student_with_profile',
  'increment_usage_counter',
] as const;

type HealthLogger = Pick<Logger, 'error'>;

async function inspectDatabaseFunction(
  prisma: PrismaService,
  logger: HealthLogger,
  name: string,
) {
  try {
    const result = await prisma.$queryRaw<Array<{ exists: boolean }>>`
      SELECT EXISTS (
        SELECT 1 FROM pg_proc WHERE proname = ${name}
      ) as exists
    `;
    return {
      name,
      exists: result?.[0]?.exists ?? false,
      executable: true,
      lastChecked: new Date().toISOString(),
    };
  } catch (error) {
    logger.error(`DB function check failed: ${name}`, error);
    return {
      name,
      exists: false,
      executable: false,
      lastChecked: new Date().toISOString(),
    };
  }
}

export async function buildDatabaseHealthReport(
  prisma: PrismaService,
  logger: HealthLogger,
) {
  try {
    const startTime = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    const responseTime = Date.now() - startTime;
    const functions = await Promise.all(
      REQUIRED_DATABASE_FUNCTIONS.map((name) =>
        inspectDatabaseFunction(prisma, logger, name),
      ),
    );

    return {
      isHealthy: functions.every((entry) => entry.exists),
      connectivity: 'connected',
      functions,
      performance: { averageResponseTime: responseTime, slowQueries: 0 },
      lastChecked: new Date().toISOString(),
    };
  } catch (error) {
    logger.error('Database health check failed', error);
    return {
      isHealthy: false,
      connectivity: 'disconnected',
      functions: [],
      performance: { averageResponseTime: 0, slowQueries: 0 },
      lastChecked: new Date().toISOString(),
    };
  }
}
