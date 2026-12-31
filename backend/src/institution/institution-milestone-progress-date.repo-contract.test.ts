/**
 * Ledger BM-196: POST /institution/pre-primary/milestones/progress over HTTP on
 * the MIGRATED schema. observed_date is optional and the column is a DATE; left
 * out, the stored day is the school's own calendar day. Only the session is
 * stubbed; the guards, services and database client are the real ones.
 */
import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  signUpSchool,
  startWholeChain,
} from '../common/testing/whole-chain-school.spec-helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import type { ReleaseAuthorityDb } from '../release-authority/testing/release-authority-pglite.fixtures';
import { InstitutionPrePrimaryController } from './institution-pre-primary.controller';
import { PrePrimaryAssessmentsService } from './services/pre-primary-assessments.service';
import { PrePrimaryLogsService } from './services/pre-primary-logs.service';
import { PrePrimaryMilestonesService } from './services/pre-primary-milestones.service';
import { PrePrimaryService } from './services/pre-primary.service';

jest.setTimeout(900_000);

let db: ReleaseAuthorityDb;
let app: INestApplication;
let prisma: PrismaService;
let acting: { sub: string; tenant_id: string };
const ids = { student: '', milestone: '' };

beforeAll(async () => {
  db = await startWholeChain();
  prisma = db.prisma;
  const own = await signUpSchool(prisma);
  acting = { sub: own.person, tenant_id: own.tenant };
  const tenant_id = own.tenant;
  ids.student = (
    await prisma.students.create({
      data: {
        tenant_id,
        organization_id: own.school,
        admission_number: 'BM196',
        first_name: 'Learner',
        last_name: 'One',
      },
    })
  ).id;
  ids.milestone = (
    await prisma.developmental_milestones.create({
      data: {
        tenant_id,
        domain: 'motor',
        milestone_name: 'Walks',
        age_range_months_min: 12,
        age_range_months_max: 18,
      },
    })
  ).id;

  const module = await Test.createTestingModule({
    controllers: [InstitutionPrePrimaryController],
    providers: [
      PrePrimaryService,
      PrePrimaryAssessmentsService,
      PrePrimaryLogsService,
      PrePrimaryMilestonesService,
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          ...acting,
        };
        return true;
      },
    })
    .compile();
  app = module.createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
});

afterAll(async () => {
  await app?.close();
  await db?.stop();
});

const record = (extra: object) =>
  request(app.getHttpServer())
    .post('/institution/pre-primary/milestones/progress')
    .send({
      student_id: ids.student,
      milestone_id: ids.milestone,
      status: 'achieved',
      ...extra,
    });

const stored = async () =>
  (
    await prisma.child_milestone_progress.findFirstOrThrow({
      where: { student_id: ids.student },
    })
  ).observed_date;

describe('milestone progress without observed_date (BM-196)', () => {
  it("creates the row on the school's own day", async () => {
    const answer = await record({});
    expect(answer.status).toBe(201);
    const today = await resolveTenantLocalDate(prisma, acting.tenant_id);
    expect(await stored()).toEqual(new Date(today));
  });

  it('keeps a named day, and a later entry without one takes today', async () => {
    expect((await record({ observed_date: '2026-01-05' })).status).toBe(201);
    expect(await stored()).toEqual(new Date('2026-01-05'));
    expect((await record({})).status).toBe(201);
    const today = await resolveTenantLocalDate(prisma, acting.tenant_id);
    expect(await stored()).toEqual(new Date(today));
  });
});
