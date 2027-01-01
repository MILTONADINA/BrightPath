import { Test } from '@nestjs/testing';
import { APP_INTERCEPTOR } from '@nestjs/core';
import type { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { approverOperation } from '../approver-grants/approver-families';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { startLifecycleDatabase } from '../locale-policy/locale-policy-pglite.spec-helper';
import { createSubjectEffect } from '../locale-policy/locale-policy-subject-effects.helper';
import { PrismaService } from '../prisma/prisma.service';
import { OptionsController } from './options.controller';
import { OptionsService } from './options.service';
import { intake } from './options-session.spec-helper';
import { SUBJECT_CATALOGUE_APPROVER_FAMILY } from './subject-catalogue.ports';

jest.setTimeout(180_000);

it('AC2: subject publication to a linked proposal and one real enrolment on the migration chain', async () => {
  const db = await startLifecycleDatabase();
  let app: INestApplication | undefined;
  try {
    expect(db.failures).toEqual([]);
    const { tenantId, organizationId } = await db.seedSchool();
    const [
      author,
      publisher,
      learner,
      studentId,
      yearId,
      gradeId,
      groupId,
      id,
    ] = Array.from({ length: 8 }, () => randomUUID());
    await db.seedPeople([author, publisher, learner]);
    // Only the prerequisite identities, grants and class roster are fixtures.
    // All tested commands below run with triggers and constraints enabled.
    await db.sql('set session_replication_role = replica');
    await db.sql('update organizations set is_active=true where id=$1', [
      organizationId,
    ]);
    await db.sql(
      `insert into schools(tenant_id,organization_id,name,is_active) values($1,$2,'Test school',true)`,
      [tenantId, organizationId],
    );
    for (const person of [author, publisher, learner])
      await db.sql(
        `insert into profiles(id,tenant_id,status) values ($1,$2,'active') on conflict(id) do update set tenant_id=$2,status='active'`,
        [person, tenantId],
      );
    for (const [person, role, operations] of [
      [
        author,
        'school_administrator',
        ['BP-ACADEMIC-SUBJECT-001', 'BP-ENROLMENT-CREATE-001'],
      ],
      [publisher, 'school_administrator', ['BP-ACADEMIC-SUBJECT-001']],
      [author, null, [approverOperation(SUBJECT_CATALOGUE_APPROVER_FAMILY)]],
      [publisher, null, [approverOperation(SUBJECT_CATALOGUE_APPROVER_FAMILY)]],
    ]) {
      await db.sql(
        `insert into access_grants(tenant_id,organization_id,scope_kind,principal_id,role,operations,effective_from,status,granted_by,intent_id,request_digest,grant_key)
        values ($1,$2,'SCHOOL',$3,$4,$5,now(),'ACTIVE',gen_random_uuid(),gen_random_uuid(),'test',$6)`,
        [
          tenantId,
          organizationId,
          person,
          role,
          operations,
          role ? 'staff' : 'approver',
        ],
      );
    }
    await db.sql(
      `insert into academic_years(id,tenant_id,name,start_date,end_date,status) values($1,$2,'Year','2026-01-01','2026-12-31','active')`,
      [yearId, tenantId],
    );
    await db.sql(
      `insert into grade_levels(id,tenant_id,organization_id,name,code,level,is_active) values($1,$2,$3,'Grade','G',1,true)`,
      [gradeId, tenantId, organizationId],
    );
    await db.sql(
      `insert into students(id,tenant_id,organization_id,profile_id,admission_number,first_name,last_name,current_status) values($1,$2,$3,$4,'one','Test','Learner','active')`,
      [studentId, tenantId, organizationId, learner],
    );
    await db.sql(
      `insert into student_enrollments(student_id,tenant_id,grade_level_id,academic_year_id,class_section_id,enrollment_date,status,deleted_at) values($1,$2,$3,$4,gen_random_uuid(),current_date,'enrolled',now())`,
      [studentId, tenantId, gradeId, yearId],
    );
    await db.sql('set session_replication_role = default');
    // J081-AC8: every staff write reads this session's second factor again in
    // its own transaction, from the elevation tables of the chain.
    await db.sql(
      'create table if not exists auth.mfa_factors(user_id uuid, status text)',
    );
    for (const person of [author, publisher]) {
      await db.sql(
        'insert into auth.users(id) values($1) on conflict do nothing',
        [person],
      );
      await db.sql(
        'insert into bff_session_principals(user_id) values($1) on conflict do nothing',
        [person],
      );
      await db.sql(
        `insert into auth_mfa_elevations(subject_user_id,provider_session_id,factor_id,principal_epoch) values($1,$2,'factor',0)`,
        [person, person],
      );
    }
    const session = intake(tenantId, author, () => 'fresh');
    // Observe the actual database collision; don't manufacture a replay
    // response or translate any database error for the interceptor.
    const collisions: string[] = [];
    const client = db.prisma.$extends({
      query: {
        idempotency_keys: {
          async create({ query, args }) {
            try {
              return await query(args);
            } catch (error) {
              if (error instanceof Error && 'code' in error) {
                collisions.push(String(error.code));
                // PGlite may close the wire after a failed INSERT. Retire
                // that socket before the interceptor reads the stored row.
                if (error.code === 'P2002') (await db.connect()).release(true);
              }
              throw error;
            }
          },
        },
      },
    });
    const module = await Test.createTestingModule({
      controllers: [OptionsController],
      providers: [
        OptionsService,
        NamedApproverService,
        session.provider,
        { provide: PrismaService, useValue: client },
        { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(session.guard)
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
    const server = app.getHttpServer();
    const picker = (kind: string, own = false) =>
      request(server)
        .get(own ? '/subject-options/mine' : '/subject-options')
        .set('x-as', own ? learner : author)
        .query({ kind, organizationId });
    const post = (
      actor: string,
      act: string,
      data: object,
      intent = randomUUID(),
    ) =>
      request(server)
        .post(`/subject-options/${act}`)
        .set('x-as', actor)
        .set('Idempotency-Key', intent)
        .send({ ...data, organizationId, intent_id: intent });
    expect((await picker('subjects').expect(200)).body.data).toEqual([]);
    const variant = await db.prisma.institution_schema_variants.create({
      data: {
        code: 'TEST',
        name: 'Test curriculum',
        kind: 'curriculum',
        version: '1',
        institution_types: ['school'],
        status: 'admitted',
        admitted_by_decision: 'test',
      },
    });
    await db.prisma.$transaction((tx) =>
      createSubjectEffect(
        tx,
        { tenantId, organizationId, actorId: author },
        {
          organization_id: organizationId,
          code: 'FR',
          name: 'French',
          curriculum_version: '1',
          effective_from: '2026-01-01',
          intent_id: randomUUID(),
          schema_variant_id: variant.id,
        },
        'fr',
      ),
    );
    expect((await picker('subjects').expect(200)).body.data).toEqual([
      { id: 'FR', name: 'French' },
    ]);
    const draft = {
      yearId,
      gradeId,
      name: 'Languages',
      subjects: ['FR'],
      minimum: 1,
      maximum: 1,
      exclusions: [],
      prerequisites: [],
    };
    const old = randomUUID();
    await post(author, 'draft', { ...draft, id: old }).expect(201);
    await post(author, 'draft', { ...draft, id: groupId }).expect(201);
    // J081-AC8: the acting school narrows, also for people who hold both.
    const other = (await db.seedSchool(tenantId)).organizationId;
    await db.sql('set session_replication_role = replica');
    await db.sql('update organizations set is_active=true where id=$1', [
      other,
    ]);
    await db.sql(
      `insert into schools(tenant_id,organization_id,name,is_active) values($1,$2,'Other school',true)`,
      [tenantId, other],
    );
    await db.sql(
      `insert into access_grants(tenant_id,organization_id,scope_kind,principal_id,role,operations,effective_from,status,granted_by,intent_id,request_digest,grant_key)
      select tenant_id,$1,scope_kind,principal_id,role,operations,effective_from,status,granted_by,gen_random_uuid(),request_digest,grant_key||'-other'
      from access_grants where organization_id=$2`,
      [other, organizationId],
    );
    await db.sql('set session_replication_role = default');
    const atOther = (
      actor: string,
      act: string,
      data: object,
      intent = randomUUID(),
    ) =>
      request(server)
        .post(`/subject-options/${act}`)
        .set('x-as', actor)
        .set('Idempotency-Key', randomUUID())
        .send({ ...data, organizationId: other, intent_id: intent });
    expect(
      (
        await request(server)
          .get('/subject-options')
          .set('x-as', author)
          .query({ kind: 'drafts', organizationId: other })
          .expect(200)
      ).body.data,
    ).toEqual([]);
    await atOther(publisher, 'publish', {
      id: groupId,
      reason: 'Reviewed',
    }).expect(404);
    const drafted = await db.sql(
      'select intent_id from school_option_intents where tenant_id=$1 and record_id=$2',
      [tenantId, groupId],
    );
    await atOther(
      author,
      'draft',
      { ...draft, id: randomUUID() },
      drafted[0].intent_id as string,
    )
      .expect(409)
      .expect(({ body }) => expect(body.message).toBe('INTENT_REUSED'));

    // J081-AC8: the intent row is this chain's own, kept once per intent.
    expect(
      await db.sql(
        'select act, record_id from school_option_intents where tenant_id=$1 and actor_id=$2 order by created_at',
        [tenantId, author],
      ),
    ).toEqual([
      { act: 'draft', record_id: old },
      { act: 'draft', record_id: groupId },
    ]);
    // A second factor that ends after the guards refuses the write itself.
    const factor = (ended: boolean) =>
      db.sql(
        'update auth_mfa_elevations set revoked_at=$1 where subject_user_id=$2',
        [ended ? new Date() : null, author],
      );
    await factor(true);
    await post(author, 'draft', { ...draft, id: randomUUID() })
      .expect(403)
      .expect(({ body }) =>
        expect(JSON.stringify(body)).toContain('SECURITY.STEP_UP.REQUIRED'),
      );
    await factor(false);
    await post(publisher, 'publish', { id: old, reason: 'Reviewed' }).expect(
      409,
    );
    await post(author, 'publish', { id: groupId, reason: 'Reviewed' })
      .expect(403)
      .expect(({ body }) => expect(body.message).toBe('SELF_PUBLICATION'));
    await post(publisher, 'publish', {
      id: groupId,
      reason: 'Reviewed',
    }).expect(201);
    expect((await picker('groups', true).expect(200)).body.data).toMatchObject([
      { id: groupId, subjects: ['FR'], subjectNames: ['French'] },
    ]);
    const choice = { id, groupId, studentId, subjects: ['FR'] };
    await post(author, 'select', choice).expect(422);
    const propose = randomUUID();
    await post(learner, 'propose', choice, propose).expect(422);
    const membership = (deleted: boolean) =>
      db.sql(
        `update student_enrollments set deleted_at=$1 where tenant_id=$2 and student_id=$3`,
        [deleted ? new Date() : null, tenantId, studentId],
      );
    await membership(false);
    await post(learner, 'propose', choice, propose).expect(201);
    await membership(true);
    const confirm = randomUUID();
    await post(author, 'confirm', { id }, confirm).expect(422);
    const active = () =>
      db.sql(
        'select subject_code from student_subject_enrollments where tenant_id=$1 and student_id=$2 and withdrawn_at is null',
        [tenantId, studentId],
      );
    expect(await active()).toEqual([]);
    await membership(false);
    await atOther(author, 'confirm', { id }).expect(404);
    await atOther(author, 'withdraw', { id }).expect(404);
    expect(await active()).toEqual([]);
    await post(author, 'confirm', { id }, confirm).expect(201);
    await post(author, 'confirm', { id }, confirm)
      .expect(({ body }) => expect(body).toEqual({ id }))
      .expect(201);
    expect(collisions).toEqual(['P2002']);
    expect(await active()).toEqual([{ subject_code: 'FR' }]);
    await post(author, 'withdraw', { id }).expect(201);
    expect(await active()).toEqual([]);
  } finally {
    await app?.close();
    await db.stop();
  }
});
