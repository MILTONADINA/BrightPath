/**
 * SEC-098: real HTTP over the legacy controllers named by the ledger.
 * Real: global release guards, ADR-007 gate with an uninstalled boot source,
 * catalogue, ICT/counseling profile guards, HTTP filter and controller handlers.
 * Stand-ins: authentication/roles/capabilities, domain services and Prisma.
 * These are local refusal proofs, not hosted-stack or profile-activation proof.
 */
import {
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { AuditService } from '../../audit/audit.service';
import { DisciplinaryController } from '../../disciplinary/disciplinary.controller';
import { DisciplinaryHearingsController } from '../../disciplinary/disciplinary-hearings.controller';
import { DisciplinarySanctionsController } from '../../disciplinary/disciplinary-sanctions.controller';
import { DisciplinaryCounselingController } from '../../disciplinary/disciplinary-counseling.controller';
import { DisciplinaryService } from '../../disciplinary/disciplinary.service';
import { CounselingCapabilityGuard } from '../../counseling/counseling-capability.guard';
import { TransportRoutesController } from '../../transport/transport-routes.controller';
import { TransportStudentAssignmentsController } from '../../transport/transport-student-assignments.controller';
import { TransportService } from '../../transport/transport.service';
import { ItSupportController } from '../../it-support/it-support.controller';
import { ItSupportService } from '../../it-support/it-support.service';
import { ReportCardsController } from '../../academic/report-cards/report-cards.controller';
import { ReportCardsService } from '../../academic/report-cards/report-cards.service';
import { FeatureEntitlementGuard } from '../../entitlements/feature-entitlement.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { QueueService } from '../../queues/queue.service';
import { ReleaseDisableStateService } from '../../release-control/release-disable-state.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../../release-catalogue/release-catalogue.tokens';
import { ReleaseCatalogueGateService } from '../../release-catalogue/release-catalogue-gate.service';
import { ReleaseCatalogueAdmissionService } from '../../release-catalogue/release-catalogue-admission.service';
import { ReleaseAuthorityGate } from '../../release-authority/release-authority-gate.service';
import { ReleaseAuthorityStore } from '../../release-authority/release-authority-store.service';
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
  uninstalledBootSource,
} from '../../release-authority/release-authority-gate.helper';
import { HttpExceptionFilter } from '../filters/http-exception.filter';
import { ParentChildGuard } from './parent-child.guard';
import { ReleaseAdmissionGuard } from './release-admission.guard';
import { ReleaseOperationGuard } from './release-operation.guard';

const ID = '00000000-0000-4000-8000-000000000001';
const ENV_KEYS = ['NODE_ENV', 'VERCEL', 'VERCEL_ENV'] as const;
type Runtime = Partial<Record<(typeof ENV_KEYS)[number], string>>;
const RESTRICTED: readonly [string, Runtime][] = [
  ['production', { NODE_ENV: 'production' }],
  ['unset', {}],
  ['empty', { NODE_ENV: '' }],
  ['unknown', { NODE_ENV: 'staging' }],
  ['mixed-case', { NODE_ENV: 'Production' }],
  ['vercel-development', { NODE_ENV: 'development', VERCEL: '1' }],
  ['vercel-test', { NODE_ENV: 'test', VERCEL_ENV: 'preview' }],
  ['empty-vercel-marker', { NODE_ENV: 'development', VERCEL_ENV: '' }],
];
const ROUTES = [
  ['disciplinary incidents', '/disciplinary/incidents', 200],
  ['disciplinary incident detail', `/disciplinary/incidents/${ID}`, 200],
  ['disciplinary hearings', '/disciplinary/hearings', 200],
  ['disciplinary sanctions', '/disciplinary/sanctions', 200],
  ['disciplinary stats', '/disciplinary/stats', 200],
  // Independent profile refusals must survive report-only global gating.
  ['disciplinary counseling', '/disciplinary/counseling', 404],
  ['disciplinary learner summary', `/disciplinary/students/${ID}/summary`, 404],
  ['transport routes', '/transport/routes', 200],
  ['transport assignments', '/transport/assignments', 200],
  ['ICT tickets', '/it-support/tickets', 200],
  ['report card PDF', `/report-cards/student/${ID}?termId=${ID}`, 200],
] as const;

const authenticate = jest.fn();
class PrincipalStandIn implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    authenticate();
    const req = context.switchToHttp().getRequest<{
      user: { sub: string; tenant_id: string };
      authorizedRoles: string[];
      userRoles: string[];
    }>();
    req.user = { sub: ID, tenant_id: ID };
    req.authorizedRoles = ['admin'];
    req.userRoles = ['admin'];
    return true;
  }
}
const allow = { canActivate: () => true };
const read = jest.fn(async () => ({ data: [], total: 0 }));
const pdf = jest.fn(async () => Buffer.from('%PDF-1.4\nSEC-098 fixture\n'));
const databaseRead = jest.fn(async () => ({ id: ID, organization_id: null }));
const roleRead = jest.fn(async () => [
  { role: 'admin', organization_id: null },
]);
const audit = jest.fn();
const cachedDisable = jest.fn(async () => false);
const freshDisable = jest.fn(async () => false);
const admissionRead = jest.fn(async () => new Set<string>());
const authorityRead = jest.fn();
const domainCalls = [read, pdf, databaseRead, roleRead];
type Layer = 'authority' | 'catalogue';

async function buildApp(layer: Layer): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    controllers: [
      DisciplinaryController,
      DisciplinaryHearingsController,
      DisciplinarySanctionsController,
      DisciplinaryCounselingController,
      TransportRoutesController,
      TransportStudentAssignmentsController,
      ItSupportController,
      ReportCardsController,
    ],
    providers: [
      // AppModule relative order; catalogue-only independently attacks the
      // second guard rather than allowing blanket containment to mask it.
      ...(layer === 'authority'
        ? [{ provide: APP_GUARD, useClass: ReleaseAdmissionGuard }]
        : []),
      { provide: APP_GUARD, useClass: ReleaseOperationGuard },
      { provide: APP_FILTER, useClass: HttpExceptionFilter },
      ReleaseAuthorityGate,
      { provide: RELEASE_AUTHORITY_GATE, useExisting: ReleaseAuthorityGate },
      {
        provide: RELEASE_AUTHORITY_BOOT,
        useValue: uninstalledBootSource({ NODE_ENV: 'production' }),
      },
      {
        provide: ReleaseAuthorityStore,
        useValue: { snapshot: authorityRead, generation: authorityRead },
      },
      {
        provide: ReleaseDisableStateService,
        useValue: { isDisabled: cachedDisable, isDisabledFresh: freshDisable },
      },
      {
        provide: RELEASE_CATALOGUE_ENTRIES_TOKEN,
        useValue: RELEASE_CATALOGUE_ENTRIES,
      },
      {
        provide: ReleaseCatalogueAdmissionService,
        useValue: { admittedOperationIds: admissionRead },
      },
      ReleaseCatalogueGateService,
      {
        provide: DisciplinaryService,
        useValue: {
          findAllIncidents: read,
          findIncidentById: read,
          findHearings: read,
          findSanctions: read,
          getDisciplinaryStats: read,
          findCounselingSessions: read,
          getStudentBehaviorSummary: read,
        },
      },
      {
        provide: TransportService,
        useValue: { findAllRoutes: read, findStudentAssignments: read },
      },
      { provide: ItSupportService, useValue: { listTickets: read } },
      { provide: ReportCardsService, useValue: { generateReportCard: pdf } },
      { provide: QueueService, useValue: {} },
      { provide: AuditService, useValue: { log: audit } },
      {
        provide: PrismaService,
        useValue: {
          students: { findFirst: databaseRead },
          user_roles: { findMany: roleRead },
        },
      },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useClass(PrincipalStandIn)
    .overrideGuard(RolesGuard)
    .useValue(allow)
    .overrideGuard(ParentChildGuard)
    .useValue(allow)
    .overrideGuard(FeatureEntitlementGuard)
    .useValue(allow)
    .overrideGuard(CounselingCapabilityGuard)
    .useValue(allow)
    .compile();
  const app = moduleRef.createNestApplication({ logger: false });
  app.setGlobalPrefix('api/v1');
  await app.init();
  return app;
}

function setRuntime(runtime: Runtime) {
  for (const name of ENV_KEYS) {
    if (runtime[name] === undefined) delete process.env[name];
    else process.env[name] = runtime[name];
  }
}

function get(app: INestApplication, path: string) {
  return (
    request(app.getHttpServer())
      .get(`/api/v1${path}`)
      // Caller-controlled hints cannot turn a production request report-only.
      .set('x-release-gate-mode', 'report-only')
      .set('x-node-env', 'development')
  );
}

describe.each<Layer>(['authority', 'catalogue'])(
  'SEC-098 %s real-controller HTTP',
  (layer) => {
    let app: INestApplication;
    const saved: Runtime = {};
    beforeAll(async () => {
      for (const name of ENV_KEYS) saved[name] = process.env[name];
      app = await buildApp(layer);
    });
    beforeEach(() => jest.clearAllMocks());
    afterEach(() => setRuntime(saved));
    afterAll(async () => {
      setRuntime(saved);
      await app?.close();
    });

    describe.each(RESTRICTED)(
      '%s refuses instead of report-only',
      (_label, env) => {
        it.each(ROUTES)('%s', async (_module, path) => {
          setRuntime(env);
          const response = await get(app, path);
          const status = layer === 'authority' ? 503 : 404;
          const code =
            layer === 'authority'
              ? 'RELEASE_AUTHORITY_UNAVAILABLE'
              : 'RELEASE.OPERATION.DISABLED';
          expect(response.status).toBe(status);
          expect(response.body.error.code).toBe(code);
          expect(authenticate).not.toHaveBeenCalled();
          for (const call of domainCalls) expect(call).not.toHaveBeenCalled();
          expect(audit).not.toHaveBeenCalled();
          expect(cachedDisable).not.toHaveBeenCalled();
          expect(admissionRead).not.toHaveBeenCalled();
          expect(authorityRead).not.toHaveBeenCalled();
          if (layer === 'catalogue')
            expect(freshDisable).toHaveBeenCalledTimes(1);
          process.stdout.write(
            `SEC-098 ${layer} ${_label} GET ${path} status=${response.status} code=${response.body.error.code} domain_calls=0\n`,
          );
        });
      },
    );

    describe.each(['development', 'test'])(
      '%s local report-only',
      (NODE_ENV) => {
        it.each(ROUTES)('%s', async (_module, path, status) => {
          setRuntime({ NODE_ENV });
          const response = await get(app, path);
          expect(response.status).toBe(status);
          expect(authenticate).toHaveBeenCalledTimes(1);
          expect(cachedDisable).toHaveBeenCalledTimes(1);
          expect(freshDisable).not.toHaveBeenCalled();
          if (status === 404) {
            expect(response.body.error.code).toBe('RELEASE.OPERATION.DISABLED');
            for (const call of domainCalls) expect(call).not.toHaveBeenCalled();
          } else if (path.startsWith('/report-cards/')) {
            expect(response.headers['content-type']).toBe('application/pdf');
            expect(response.body).toEqual(await pdf.mock.results[0].value);
            expect(pdf).toHaveBeenCalledTimes(1);
          } else {
            expect(read).toHaveBeenCalledTimes(1);
          }
          process.stdout.write(
            `SEC-098 ${layer} ${NODE_ENV} GET ${path} status=${response.status}\n`,
          );
        });
      },
    );
  },
);
