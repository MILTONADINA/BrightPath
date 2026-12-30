/**
 * TEST support: the wave's drafting routes over HTTP, with the application's
 * ValidationPipe, the real controllers and services, and the stored two-school
 * world of the authority rows. Only the session and the drafting sources (none
 * is shipped) are stood in for.
 */
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  TEAM,
  recordWorld,
} from '../common/tenancy/G3.3.record-world.spec-helper';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { DepartmentCapabilityDrafters } from '../departments/school-records/department-capability.drafters';
import { DepartmentMembershipModule } from '../departments/school-records/department-membership.module';
import { W } from '../departments/school-records/school-record-world.spec-helper';
import { SubjectAssignmentModule } from '../hod/subject-assignments/subject-assignment.module';
import { SUBJECT_ASSIGNMENT_DRAFTERS } from '../hod/subject-assignments/subject-assignment.service';
import { MilestoneDefinitionModule } from '../institution/services/milestone-definitions/milestone-definition.module';
import { MILESTONE_DEFINITION_DRAFTERS } from '../institution/services/milestone-definitions/milestone-definition.service';
import { PrismaService } from '../prisma/prisma.service';
import { LEARNER_RECORD_AUTHORITY } from '../students/learner-records/learner-record-authority.port';
import { LearnerRecordsModule } from '../students/learner-records/learner-records.module';

export interface DraftingRoute {
  readonly name: string;
  /** The path, given the school the caller names in it. */
  readonly path: (school: string) => string;
  readonly table: 'school_record_versions' | 'learner_record_versions';
  readonly body: () => Record<string, unknown>;
}

let intents = 0;
const intent = () =>
  `abcdef00-0000-4000-8000-${String(6000 + intents++).padStart(12, '0')}`;

const school = (content: Record<string, unknown>) => () => ({
  intent_id: intent(),
  effective_from: '2026-01-01T00:00:00.000Z',
  reason: 'Drafting route check',
  ...content,
});

const learner = (content: Record<string, unknown>) => () => ({
  intent_id: intent(),
  student_id: W.studentA,
  ...content,
});

/** The three governed school records: the school is named in the path. */
export const SCHOOL_DRAFT_ROUTES: readonly DraftingRoute[] = [
  {
    name: 'department membership',
    path: (id) => `/staffing/schools/${id}/department-memberships/versions`,
    table: 'school_record_versions',
    body: school({ staff_id: W.member, department_id: W.deptA }),
  },
  {
    name: 'staff subject assignment',
    path: (id) => `/staffing/schools/${id}/subject-assignments/versions`,
    table: 'school_record_versions',
    body: school({ staff_id: W.member, subject_id: W.subject }),
  },
  {
    name: 'developmental milestone',
    path: (id) =>
      `/institution/schools/${id}/pre-primary/milestone-definitions/versions`,
    table: 'school_record_versions',
    body: school({
      domain: 'motor',
      milestone_name: 'Hops on one foot',
      age_range_months_min: 36,
      age_range_months_max: 48,
      indicators: [],
    }),
  },
];

/** The three learner records: the server derives the school. */
export const LEARNER_DRAFT_ROUTES: readonly DraftingRoute[] = [
  {
    name: 'student achievement',
    path: () => '/learner-records/student-achievement/versions',
    table: 'learner_record_versions',
    body: learner({
      achievement: {
        achievement_type: 'sport',
        title: 'Relay',
        achievement_date: '2026-03-01',
      },
    }),
  },
  {
    name: 'school certificate',
    path: () => '/learner-records/student-certificate/versions',
    table: 'learner_record_versions',
    body: learner({
      certificate: { certificate_type: 'completion', title: 'Term one' },
    }),
  },
  {
    name: 'sports team membership',
    path: () => '/learner-records/sports-team-membership/versions',
    table: 'learner_record_versions',
    body: learner({ membership: { team_id: TEAM } }),
  },
];

export async function draftingApp(impersonated = false) {
  const world = await recordWorld();
  const held = (userId: string) =>
    userId === W.drafterUser ? W.schoolA : null;
  const drafters = {
    draftingSchools: (_tenant: string, userId: string) =>
      Promise.resolve([held(userId)].filter((id) => id !== null)),
  };
  const moduleRef = await Test.createTestingModule({
    imports: [
      DepartmentMembershipModule,
      SubjectAssignmentModule,
      MilestoneDefinitionModule,
      LearnerRecordsModule,
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(world.prisma)
    .overrideProvider(DepartmentCapabilityDrafters)
    .useValue(drafters)
    .overrideProvider(SUBJECT_ASSIGNMENT_DRAFTERS)
    .useValue(drafters)
    .overrideProvider(MILESTONE_DEFINITION_DRAFTERS)
    .useValue(drafters)
    .overrideProvider(LEARNER_RECORD_AUTHORITY)
    .useValue({
      draftingSchoolId: (_tenant: string, userId: string) =>
        Promise.resolve(held(userId)),
      isNamedApprover: () => Promise.resolve(false),
    })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app: INestApplication = moduleRef.createNestApplication({
    logger: false,
  });
  app.use((req: { user?: unknown }, _res: unknown, next: () => void) => {
    req.user = {
      sub: W.drafterUser,
      tenant_id: W.tenant,
      ...(impersonated
        ? { actorSub: W.otherUser, impersonationSessionId: 'imp-1' }
        : {}),
    };
    next();
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();
  return { app, world };
}
