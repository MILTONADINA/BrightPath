import { randomUUID } from 'node:crypto';
import {
  Global,
  Module,
  type ExecutionContext,
  type INestApplication,
  type Type,
} from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { command } from '../admissions/admissions-policy-publication.spec-helper';
import {
  schoolWorld,
  sessionOf,
} from '../admissions/admissions-named-publication.spec-helper';
import type { PublicationKind } from '../admissions/admissions-policy-publication-input.helper';
import {
  OTHER,
  PERSON,
  SCHOOL,
  TENANT,
} from '../approver-grants/approver-grants.spec-helper';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { WaveJWiringModule } from '../wiring/wave-j.wiring.module';

// The routes as the application mounts them (WaveJWiringModule), with the real
// services, real nominations and the real validation pipe. Only the token check
// is replaced by a principal; everything that decides authority runs.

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

export async function publicationHttp(
  options: { restricted?: boolean; modules?: Type<unknown>[] } = {},
) {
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

  const moduleRef = await Test.createTestingModule({
    imports: [AuditDoubleModule, WaveJWiringModule, ...(options.modules ?? [])],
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

  const path = (kind: PublicationKind, tail: string, school: string) =>
    `/api/v1/admissions/schools/${school}/${SLUGS[kind]}/${tail}`;
  return {
    w,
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
    intent_id: dto.intent_id,
    base_version: baseVersion,
    grant_id: grantId,
    signoff_ref: dto.signoff_ref,
    reason: dto.reason,
    effective_from: dto.effective_from,
    effective_to: dto.effective_to,
    evidence_provenance: dto.evidence_provenance,
  };
}
