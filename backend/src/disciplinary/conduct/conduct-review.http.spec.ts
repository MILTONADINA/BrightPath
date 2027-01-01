import { type ExecutionContext, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { Request } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { policySnapshotFor } from '../../learner-membership/testing/progression-policy-world';
import { PrismaService } from '../../prisma/prisma.service';
import { ConductReviewController } from './conduct-review.controller';
import { ConductReviewListService } from './conduct-review-list.service';
import { ConductReviewService, reviewReplay } from './conduct-review.service';
import {
  ACTOR,
  RECIPIENT,
  SCHOOL,
  TENANT,
  SAFETY_MANDATE,
  MANDATE,
  dto,
  uid,
  world,
  seedNomination,
  inOneYear,
} from './conduct-authority-db.spec-helper';
import {
  decidePartitions,
  loadPrincipalGrants,
} from './conduct-purpose-access.helper';

const route = '/disciplinary/conduct/record-reviews';
const second = uid(80);
const incident = uid(81);
const measure = uid(82);
const student = uid(83);
const scope = { tenant_id: TENANT, organization_id: SCHOOL };

test.each(['purpose', 'safety'] as const)(
  'FR-024 %s draft, approve, consume and end under live grants',
  async (family) => {
    const { db } = world(true);
    db.sessionLive = true;
    const safety = family === 'safety';
    db.seed('profiles', {
      id: second,
      tenant_id: TENANT,
      status: 'active',
      archived_at: null,
    });
    db.seed('public_users', {
      id: second,
      tenant_id: TENANT,
      status: 'active',
    });
    const duty = safety
      ? 'conduct.safety_appointments'
      : 'conduct.purpose_grants';
    seedNomination(db, duty, { id: uid(84), principal_id: second });
    seedNomination(db, duty, {
      principal_id: second,
      role: 'teacher',
      operations: [],
    });
    db.seed('students', {
      ...scope,
      id: student,
      first_name: 'Test',
      last_name: 'Learner',
      deleted_at: null,
    });
    db.seed('behavior_incidents', {
      id: incident,
      tenant_id: TENANT,
      deleted_at: null,
      student_id: student,
      students: db.rows('students')[0],
    });
    db.seed('conduct_protective_measures', {
      ...scope,
      id: measure,
      student_id: student,
      behavior_incident_id: incident,
      action: 'support',
      expires_at: inOneYear(),
    });
    const client = db.client();
    let person = ACTOR;
    let last!: Request;
    const module = await Test.createTestingModule({
      controllers: [ConductReviewController],
      providers: [
        ConductReviewService,
        ConductReviewListService,
        NamedApproverService,
        { provide: PrismaService, useValue: client },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(ctx: ExecutionContext) {
          last = ctx.switchToHttp().getRequest<Request>();
          last.user = Object.assign(
            { sub: person, userId: person, tenant_id: TENANT },
            { sessionId: 'session-1' },
          );
          attachSnapshot(
            last,
            policySnapshotFor({
              id: person,
              tenantId: TENANT,
              schoolId: SCHOOL,
              proofUntil: Date.now() + 60000,
            }),
          );
          return true;
        },
      })
      .compile();
    const app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
    const http = request(app.getHttpServer());
    const input = {
      ...dto(),
      authority_grant_id: safety ? SAFETY_MANDATE : MANDATE,
      family,
      principal_id: RECIPIENT,
      behavior_incident_id: incident,
      ...(safety
        ? { measure_id: measure }
        : { partition: 'witness', expires_at: inOneYear().toISOString() }),
    };
    let draft_id: string | undefined;
    try {
      expect(db.rows('user_roles')).toHaveLength(0);
      for (const [index, act] of ['draft', 'approve', 'end'].entries()) {
        person = index === 1 ? second : ACTOR;
        const body = {
          ...input,
          act,
          expected_version: index,
          draft_id,
          intent_id: uid(200 + index),
          authority_grant_id: index === 1 ? uid(84) : input.authority_grant_id,
        };
        db.afterLock = () => {
          db.sessionLive = false;
        };
        await http.post(route).send(body).expect(403);
        expect(db.rows('conduct_record_reviews')).toHaveLength(index);
        db.sessionLive = true;
        const revoke = () => {
          for (const grant of db.rows('access_grants')) {
            if (grant.id === body.authority_grant_id) grant.status = 'REVOKED';
          }
        };
        db.afterLock = revoke;
        await http.post(route).send(body).expect(403);
        expect(db.rows('conduct_record_reviews')).toHaveLength(index);
        db.afterLock = undefined;
        await http
          .post(route)
          .send({ ...body, organization_id: uid(90) })
          .expect(403);
        const response = await http
          .post(route)
          .send(body)
          .expect((res) => {
            if (res.status !== 201)
              throw new Error(
                `${act}: ${JSON.stringify(res.body)} after ${db.queries
                  .slice(-8)
                  .map((q) => q.table)
                  .join(',')}`,
              );
          })
          .expect(201);
        draft_id = String(response.body.id);
        expect(response.body.version).toBe(index + 1);
        if (act !== 'end')
          await expect(
            reviewReplay(client, TENANT, response.body, last),
          ).resolves.toEqual(response.body);
        db.sessionLive = false;
        await expect(
          reviewReplay(client, TENANT, response.body, last),
        ).rejects.toMatchObject({ provenNoEffect: true });
        db.sessionLive = true;
        db.afterLock = revoke;
        await expect(
          reviewReplay(client, TENANT, response.body, last),
        ).rejects.toMatchObject({ status: 403 });
        db.afterLock = undefined;
        await http
          .post(route)
          .send({ ...body, reason_code: 'different' })
          .expect(409);
        expect(db.rows('conduct_record_reviews')).toHaveLength(index + 1);
        if (safety) {
          const query = { organization_id: SCHOOL, family, view: 'mine' };
          expect(
            (await http.get(route).query(query).expect(200)).body.data,
          ).toEqual([]);
          person = RECIPIENT;
          const page = await http.get(route).query(query).expect(200);
          expect(page.body.data).toHaveLength(index === 1 ? 1 : 0);
        } else {
          const grants = await loadPrincipalGrants(
            client,
            TENANT,
            RECIPIENT,
            SCHOOL,
          );
          const read = (id: string) =>
            decidePartitions(grants, RECIPIENT, TENANT, SCHOOL, new Date(), id)
              .granted;
          expect(read(incident)).toEqual(index === 1 ? ['witness'] : []);
          expect(read(uid(95))).toEqual([]);
        }
      }
    } finally {
      await app.close();
    }
  },
);
