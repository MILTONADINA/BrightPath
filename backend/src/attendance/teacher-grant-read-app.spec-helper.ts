/**
 * The three grant-admitted teacher reads over their REAL routes: real
 * controllers, services, route guards and the live authorization snapshot.
 * Only SupabaseGuard is stubbed, to say who is signed in. No global
 * (APP_GUARD) guard of AppModule runs here.
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { AssessmentsGradesService } from '../assessments/assessments-grades.service';
import { AssessmentsReadController } from '../assessments/assessments-read.controller';
import { AssessmentsService } from '../assessments/assessments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { EventFeedCursorService } from '../events/event-feed-cursor.service';
import { EventsController } from '../events/events.controller';
import { EventsService } from '../events/events.service';
import { PrismaService } from '../prisma/prisma.service';
import { AttendanceMarkableClassesController } from './attendance-markable-classes.controller';
import { AttendanceMarkableClassesService } from './attendance-markable-classes.service';
import {
  TENANT_A,
  TEACHER,
  OTHER_TEACHER,
  memoryTable,
  type TeacherWorld,
} from './teacher-grant-read.spec-helper';

/**
 * The shared fake ignores `select`, so a class row would reach the wire with
 * its relation graph (which is circular). Project the class reads as Prisma
 * does.
 */
function projectClassReads(world: TeacherWorld): void {
  const read = world.db.classes.findMany;
  world.db.classes.findMany = jest.fn(async (query?: ClassQuery) => {
    const rows = await read(query);
    const select = query?.select;
    if (!select) return rows;
    return rows.map((row) =>
      Object.fromEntries(Object.keys(select).map((key) => [key, row[key]])),
    );
  });
}

type ClassQuery = Parameters<TeacherWorld['db']['classes']['findMany']>[0] & {
  select?: Record<string, unknown>;
};

/** The rows the live snapshot reads: active people and tenants. */
function seedSnapshotRows(world: TeacherWorld, actor: string): void {
  const people = [...new Set([TEACHER, OTHER_TEACHER, actor])].map((id) => ({
    id,
    tenant_id: TENANT_A,
    status: 'active',
    deleted_at: null,
  }));
  for (const tenant of world.db.tenants.rows) {
    Object.assign(tenant, { status: 'active', is_active: true });
  }
  Object.assign(world.db, {
    public_users: memoryTable(people.map((row) => ({ ...row }))),
    profiles: memoryTable(people.map((row) => ({ ...row }))),
    tenant_security_settings: memoryTable([]),
    user_sessions: memoryTable([]),
    user_mfa: memoryTable([]),
  });
}

export async function teacherApp(
  world: TeacherWorld,
  actor: string = TEACHER,
): Promise<INestApplication> {
  seedSnapshotRows(world, actor);
  projectClassReads(world);
  const module = await Test.createTestingModule({
    controllers: [
      AttendanceMarkableClassesController,
      AssessmentsReadController,
      EventsController,
    ],
    providers: [
      AttendanceMarkableClassesService,
      AssessmentsService,
      AssessmentsGradesService,
      EventsService,
      EventFeedCursorService,
      {
        provide: ConfigService,
        useValue: new ConfigService({ SUPABASE_JWT_SECRET: 'cursor-test-key' }),
      },
      { provide: PrismaService, useValue: world.db },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        Object.assign(context.switchToHttp().getRequest<object>(), {
          user: { sub: actor, tenant_id: TENANT_A },
        });
        return true;
      },
    })
    .compile();
  const app: INestApplication = module.createNestApplication({ logger: false });
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  await app.init();
  return app;
}
