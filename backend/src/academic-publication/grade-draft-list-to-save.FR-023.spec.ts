/**
 * FR-023-AC-004: the identifier the teacher's list answers is the one the
 * roster read and the draft save take, for both kinds the draft routes accept
 * (a defined assessment and a legacy `assessments` row). Real controllers with
 * the guards they declare; only `SupabaseGuard` is replaced, to supply the
 * session. The admitted people hold `access_grants` rows and no `user_roles`
 * row. The application-wide release guards of `app.module` are not booted here.
 */
import type { ExecutionContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AcademicStructureController } from '../academic/academic-structure.controller';
import {
  COHORT,
  ORG,
  SUBJECT,
  TENANT,
  defineDto,
} from '../academic/academic-structure-wired.spec-helper';
import { AssessmentDefinitionBindingService } from '../academic/assessment-definition-binding.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { AcademicPublicationDraftAssessmentsController } from './academic-publication-draft-assessments.controller';
import { AcademicPublicationGradesController } from './academic-publication-grades.controller';
import {
  ADMIN,
  SIBLING_TEACHER,
  TEACHER,
  world,
} from './grade-chain-on-definition.spec-helper';
import { GradeDraftService } from './grade-draft.service';
import { GradeSubmissionService } from './grade-submission.service';

const LEGACY = '33333333-3333-4333-8333-3333333333aa';
const UNASSIGNED = '33333333-3333-4333-8333-3333333333bb';
const OTHER_SUBJECT = '55555555-5555-4555-8555-5555555555ff';
const GRADES = '/academic-publication/grades';

describe('BP-GRADE-DRAFT-001 FR-023-AC-001 FR-023-AC-004 from the teacher list to a saved draft', () => {
  it('saves a draft against each listed identifier, of both kinds, for a grant-only teacher', async () => {
    const store = world({ storedLegacy: true });
    const legacy = {
      id: LEGACY,
      tenant_id: TENANT,
      organization_id: ORG,
      deleted_at: null,
      class_section_id: COHORT,
      subject_id: SUBJECT,
      name: 'Older maths exam',
      max_marks_exact: new Prisma.Decimal(50),
    };
    // The same school, a subject the teacher is not assigned to.
    store.db.tables.assessments = [
      legacy,
      { ...legacy, id: UNASSIGNED, subject_id: OTHER_SUBJECT },
    ];
    const module = await Test.createTestingModule({
      controllers: [
        AcademicStructureController,
        AcademicPublicationDraftAssessmentsController,
        AcademicPublicationGradesController,
      ],
      providers: [
        { provide: PrismaService, useValue: store.prisma },
        AssessmentDefinitionBindingService,
        GradeDraftService,
        GradeSubmissionService,
      ],
    })
      // Dependencies of routes outside this chain.
      .useMocker(() => ({}))
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest<{
            headers: Record<string, string>;
            user?: object;
          }>();
          req.user = { sub: req.headers['x-who'], tenant_id: TENANT };
          return true;
        },
      })
      .compile();
    const app = module.createNestApplication();
    await app.init();
    const as = (who: string) => ({
      'x-who': who,
      'idempotency-key': `list-to-save-${randomUUID()}`,
    });
    const server = () => request(app.getHttpServer());

    await server()
      .post('/academic/assessments')
      .set(as(ADMIN))
      .send(defineDto() as object)
      .expect(201);
    const defined = String(
      (store.seed.definitions as { id: string }[]).at(-1)?.id,
    );

    const list = await server()
      .get(`${GRADES}/draft-assessments`)
      .set(as(TEACHER))
      .expect(200);
    const listed = (list.body as { items: { id: string }[] }).items.map(
      (item) => item.id,
    );
    expect([...listed].sort()).toEqual([LEGACY, defined].sort());

    const sibling = await server()
      .get(`${GRADES}/draft-assessments`)
      .set(as(SIBLING_TEACHER))
      .expect(200);
    expect((sibling.body as { items: unknown[] }).items).toEqual([]);

    for (const assessmentId of listed) {
      const cohort = (
        await server()
          .get(`${GRADES}/drafts/${assessmentId}/cohort`)
          .set(as(TEACHER))
          .expect(200)
      ).body as { max_value: string; learners: { learner_id: string }[] };
      const learner = cohort.learners[0].learner_id;
      await server()
        .put(`${GRADES}/drafts/${assessmentId}/${learner}`)
        .set(as(TEACHER))
        .send({
          intent_id: randomUUID(),
          base_version: null,
          value: '15',
          drafted_max_value: cohort.max_value,
        })
        .expect(200);
    }

    expect(
      store.db
        .rows('grade_versions')
        .map((row) => row.assessment_id as string)
        .sort(),
    ).toEqual([LEGACY, defined].sort());
    expect(store.db.rows('user_roles')).toEqual([]);
    await app.close();
  }, 60_000);
});
