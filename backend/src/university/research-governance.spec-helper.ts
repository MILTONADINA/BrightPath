/**
 * Feature 77 FR-026..FR-028 test world: the real UniversityModule, RolesGuard,
 * grant door and grant reader over an in-memory client. Only authentication
 * and the database are replaced; admission comes from access_grants rows.
 */
import { Module, ValidationPipe, type INestApplication } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { requestSnapshotReads } from '../auth/request-snapshot-prisma.spec-helper';
import {
  grantWorld,
  moduleOver,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { UniversityModule } from './university.module';

export const PROGRAMME = '40000000-0000-4000-8000-000000000001';
export const SIBLING_PROGRAMME = '40000000-0000-4000-8000-000000000002';

/** The application's validation settings, bound before the routes resolve. */
@Module({
  providers: [
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    },
  ],
})
class ValidationModule {}

export async function governanceApp(
  options: { elevated?: boolean; user?: Record<string, unknown> } = {},
): Promise<{ world: GrantWorld; app: INestApplication }> {
  const elevated = options.elevated ?? true;
  const world = grantWorld({
    programs: [
      { id: PROGRAMME, tenant_id: TENANT, organization_id: SCHOOL },
      { id: SIBLING_PROGRAMME, tenant_id: TENANT, organization_id: SIBLING },
    ],
  });
  const reads = requestSnapshotReads({
    tenantId: TENANT,
    elevations: elevated
      ? [{ factor_id: 'factor-1', elevated_at: new Date(), principal_epoch: 1 }]
      : [],
    verifiedFactor: elevated,
  });
  Object.assign(world.db, {
    $queryRaw: reads.$queryRaw,
    user_sessions: reads.user_sessions,
    tenant_security_settings: reads.tenant_security_settings,
    public_users: reads.public_users,
  });
  const app = await moduleOver(world, [UniversityModule, ValidationModule], {
    sessionId: 'session-1',
    ...options.user,
  });
  return { world, app };
}
