import { randomUUID } from 'node:crypto';
import {
  Global,
  Module,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { command } from '../admissions/admissions-policy-publication.spec-helper';
import {
  FAMILY_OF,
  schoolWorld,
  sessionOf,
} from '../admissions/admissions-named-publication.spec-helper';
import type { PublicationKind } from '../admissions/admissions-policy-publication-input.helper';
import { ApproverGrantsHttpModule } from '../approver-grants/approver-grants-http.module';
import {
  ADMIN,
  OTHER,
  PERSON,
  SCHOOL,
  TENANT,
} from '../approver-grants/approver-grants.spec-helper';
import { AuditService } from '../audit/audit.service';
import { RoleGrantsModule } from '../auth/role-grants/role-grants.module';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { WaveJWiringModule } from '../wiring/wave-j.wiring.module';

// The routes as the application mounts them (WaveJWiringModule), with the real
// services and validation pipe. Only the token check is replaced by a
// principal; everything that decides authority runs. Nobody has a role label:
// the administrator's own grant is seeded (the platform operator issues it,
// POST /access/role-grants/platform), and staff grants and nominations are
// written by their product routes (FR-022, FR-030, FR-072).

export const AUTHOR = OTHER;
export const APPROVER = PERSON;
export const SLUGS: Readonly<Record<PublicationKind, string>> = {
  EVIDENCE_CRITERIA: 'evidence-criteria',
  OFFER_TERMS: 'offer-terms',
  EXPIRY: 'expiry-policy',
  CAPACITY: 'capacity',
};

type Row = Record<string, unknown>;

/** The authorship store with Prisma's newest-first keyset behaviour. */
function authorshipDelegate(rows: Row[]) {
  const matches = (row: Row, where: Row = {}) =>
    Object.entries(where).every(([key, condition]) => {
      if (condition === undefined) return true;
      if (
        typeof condition === 'object' &&
        condition !== null &&
        'equals' in condition
      )
        return JSON.stringify(row[key]) === JSON.stringify(condition.equals);
      return (row[key] ?? null) === condition;
    });
  const newest = (where?: Row) =>
    rows.filter((row) => matches(row, where)).reverse();
  return {
    findFirst: jest.fn(({ where }: { where?: Row }) =>
      Promise.resolve(newest(where)[0] ?? null),
    ),
    findMany: jest.fn(
      (args: {
        where?: Row;
        take?: number;
        skip?: number;
        cursor?: { id: string };
      }) => {
        const found = newest(args.where);
        const from = args.cursor
          ? found.findIndex((row) => row.id === args.cursor?.id) +
            (args.skip ?? 0)
          : 0;
        return Promise.resolve(found.slice(from, from + (args.take ?? 0)));
      },
    ),
    create: jest.fn(({ data }: { data: Row }) => {
      const row = { id: randomUUID(), created_at: new Date(), ...data };
      rows.push(row);
      return Promise.resolve(row);
    }),
  };
}

export async function publicationHttp(options: { restricted?: boolean } = {}) {
  const w = await schoolWorld();
  Object.assign(w.approvers.db, {
    admission_publication_authorships: authorshipDelegate(
      w.tables.admission_publication_authorships,
    ),
  });
  let user: Row = {};
  const as = (userId: string, over: Row = {}) => {
    user = {
      sub: userId,
      tenant_id: TENANT,
      sessionId: sessionOf(userId),
      ...over,
    };
  };
  as(APPROVER);

  @Global()
  @Module({
    providers: [{ provide: AuditService, useValue: w.audit }],
    exports: [AuditService],
  })
  class AuditDoubleModule {}

  w.approvers.db.user_roles.rows.splice(0);
  const moduleRef = await Test.createTestingModule({
    imports: [
      AuditDoubleModule,
      WaveJWiringModule,
      ApproverGrantsHttpModule,
      RoleGrantsModule,
    ],
    providers: options.restricted
      ? [Reflector, { provide: APP_GUARD, useClass: ReleaseAdmissionGuard }]
      : [],
  })
    .overrideProvider(PrismaService)
    .useValue(w.approvers.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: Row }>().user = { ...user };
        return true;
      },
    })
    .compile();
  const app: INestApplication = moduleRef.createNestApplication({
    logger: false,
  });
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();

  /** The administrator's act through a product route, in their own session. */
  async function administer(url: string, body: object): Promise<Row> {
    const before = user;
    as(ADMIN);
    const response = await request(app.getHttpServer())
      .post(`/api/v1${url}`)
      .set('Idempotency-Key', randomUUID())
      .send(body);
    user = before;
    if (response.status !== 201)
      throw new Error(`${url}: ${response.status} ${response.text}`);
    return response.body as Row;
  }

  for (const principal_id of [AUTHOR, APPROVER])
    await administer('/access/role-grants', {
      intent_id: randomUUID(),
      principal_id,
      role: 'teacher',
      organization_id: SCHOOL,
    });
  // The database clock follows the process clock that dated the role grants.
  w.approvers.clock.now = new Date(Date.now() + 1000);

  async function name(
    personId: string,
    kind: PublicationKind,
  ): Promise<string> {
    const made = await administer(`/access/schools/${SCHOOL}/approvers`, {
      intent_id: randomUUID(),
      family: FAMILY_OF[kind],
      person_id: personId,
      effective_to: new Date(Date.now() + 86_400_000).toISOString(),
      reason: 'Appointed by the school board',
    });
    return made.id as string;
  }

  const path = (kind: PublicationKind, tail: string, school: string) =>
    `/api/v1/admissions/schools/${school}/${SLUGS[kind]}/${tail}`;
  return {
    w: { ...w, name },
    app,
    as,
    list: (kind: PublicationKind, query = '', school = SCHOOL) =>
      request(app.getHttpServer()).get(
        `${path(kind, 'records', school)}${query}`,
      ),
    record: (kind: PublicationKind, body: object, school = SCHOOL) =>
      request(app.getHttpServer())
        .post(path(kind, 'records', school))
        .set('Idempotency-Key', randomUUID())
        .send(body),
    publish: (kind: PublicationKind, body: object, school = SCHOOL) =>
      request(app.getHttpServer())
        .post(path(kind, 'publications', school))
        .set('Idempotency-Key', randomUUID())
        .send(body),
    bare: (kind: PublicationKind, tail: string, body: object) =>
      request(app.getHttpServer())
        .post(path(kind, tail, SCHOOL))
        .send(body),
    close: () => app.close(),
  };
}

export type PublicationHttp = Awaited<ReturnType<typeof publicationHttp>>;

/** What a client sends: the policy values and nothing that names a scope. */
export function valuesOf(kind: PublicationKind): Row {
  const dto = command(kind);
  if (dto.kind === 'CAPACITY')
    return {
      programme_id: dto.programme_id,
      period_id: dto.period_id,
      capacity: dto.capacity,
    };
  if (dto.kind === 'EXPIRY')
    return { deadline_policy_ref: dto.deadline_policy_ref };
  if (dto.kind === 'OFFER_TERMS')
    return {
      deadline_policy_ref: dto.deadline_policy_ref,
      terms_version: dto.terms_version,
    };
  return {
    deadline_policy_ref: dto.deadline_policy_ref,
    allowed_evidence_purposes: dto.allowed_evidence_purposes,
  };
}

/** The approval an approver signs, on the version and nomination they read. */
export function approvalOf(
  kind: PublicationKind,
  grantId: string,
  baseVersion = 0,
): Row {
  const dto = command(kind);
  return {
    ...valuesOf(kind),
    intent_id: '00000000-0000-4000-8000-0000000000b1',
    base_version: baseVersion,
    grant_id: grantId,
    signoff_ref: dto.signoff_ref,
    reason: dto.reason,
    effective_from: dto.effective_from,
    effective_to: dto.effective_to,
    evidence_provenance: dto.evidence_provenance,
  };
}
