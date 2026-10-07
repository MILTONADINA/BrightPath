// INV-AUTHZ-031 mutation proofs for the operation-catalogue generator.
//
// Every test drives the generator's pure functions with small, explicit
// fixtures. Each hostile mutation must produce at least one problem; the
// healthy fixture must produce none. The live --check run (gate [59]) proves
// the committed catalogue is fresh; these tests prove the detector can fail.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assembleCatalogue,
  catalogueIdsFromModule,
  compositeDecoratorProblems,
  edgeOperations,
  floorProblems,
  globalPrefixProblems,
  httpOperationsFromSources,
  openApiProblems,
  parseRetiredIds,
  queueOperations,
  renderCatalogueModule,
  retirementProblems,
  scheduleOperations,
  startupOperations,
} from './operation-catalogue.mjs';

const CONTROLLER = `
import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Public } from '../auth/public.decorator';

@Controller('students')
@UseGuards(SupabaseGuard, RolesGuard)
export class StudentsController {
  @Get(':id')
  findOne() {}

  @Post()
  create() {}

  @Get('lookup')
  @Public()
  lookup() {}

  helper() {}
}
`;

const CRON_CONTROLLER = `
import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';

@ApiExcludeController()
@Controller('internal/jobs')
@UseGuards(CronSecretGuard)
export class JobQueueController {
  constructor(private readonly drainService: JobDrainService) {}
  @Get('drain')
  drain() {}
}
`;

const HEALTH = `
import { Controller, Get } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { ReleaseAuthorityProbe } from './decorators/release-authority-probe.decorator';

@SkipThrottle()
@Controller('health')
export class HealthController {
  @Get()
  @ReleaseAuthorityProbe()
  getHealth() {}
}
`;

const SOURCES = {
  'backend/src/students/students.controller.ts': CONTROLLER,
  'backend/src/queues/job-queue.controller.ts': CRON_CONTROLLER,
  'backend/src/common/health.controller.ts': HEALTH,
};

const QUEUE = {
  constants: `export const QUEUE_NAMES = { EMAIL: 'email', SMS: 'sms' };`,
  drain: `
export class JobDrainService {
  constructor(
    private readonly emailProcessor: EmailProcessor,
    private readonly smsProcessor: SmsProcessor,
  ) {}
  private async dispatch(job) {
    switch (job.queue) {
      case QUEUE_NAMES.EMAIL:
        return this.emailProcessor.process(shim);
      case QUEUE_NAMES.SMS:
        return this.smsProcessor.process(shim);
      default:
        throw new Error('Unknown queue');
    }
  }
}`,
  processors: {
    'backend/src/queues/processors/email.processor.ts': `
export class EmailProcessor {
  async process(job) {
    switch (job.name) {
      case 'send-email':
        return 1;
      case 'send-bulk-email':
        return 2;
      default:
        throw new Error('Unknown job type');
    }
  }
}`,
    'backend/src/queues/processors/sms.processor.ts': `
export class SmsProcessor {
  async process(job) {
    switch (job.name) {
      case 'send-sms':
        return 1;
    }
  }
}`,
  },
};

const VERCEL = {
  crons: [{ path: '/api/v1/internal/jobs/drain', schedule: '* * * * *' }],
};

const STARTUP_SOURCES = {
  'backend/src/search/search.service.ts':
    'export class SearchService { async onModuleInit() { await this.initializeIndexes(); } }',
  'backend/src/prisma/prisma.service.ts':
    'export class PrismaService { async onModuleInit() { await this.$connect(); } }',
};
const STARTUP_TABLE = {
  'backend/src/search/search.service.ts': {
    id: 'startup.SearchService.initializeIndexes',
    effect: 'PROVIDER_MUTATION',
  },
  'backend/src/prisma/prisma.service.ts': { effect: 'CLIENT_CONNECT' },
};

function healthyParts(overrides = {}) {
  const http = httpOperationsFromSources(overrides.sources ?? SOURCES);
  const queue = queueOperations(overrides.queue ?? QUEUE);
  const startup = startupOperations(
    overrides.startupSources ?? STARTUP_SOURCES,
    overrides.startupTable ?? STARTUP_TABLE,
  );
  return {
    http,
    edge: edgeOperations(overrides.edge ?? ['health', 'send-email']),
    schedules: scheduleOperations(overrides.vercel ?? VERCEL),
    queue,
    startup,
    retired: overrides.retired ?? [],
    queueDispatchRoute: 'http.JobQueueController.drain',
  };
}

function problemsOf(parts) {
  const { problems } = assembleCatalogue(parts);
  return [
    ...parts.http.problems,
    ...parts.queue.problems,
    ...parts.startup.problems,
    ...parts.schedules.problems,
    ...problems,
  ];
}

const OPENAPI = {
  paths: {
    '/api/v1/students/{id}': {
      get: { operationId: 'StudentsController_findOne' },
    },
    '/api/v1/students': { post: { operationId: 'StudentsController_create' } },
    '/api/v1/students/lookup': {
      get: { operationId: 'StudentsController_lookup' },
    },
    '/api/v1/health': { get: { operationId: 'HealthController_getHealth' } },
  },
};

test('a healthy fixture yields a complete catalogue with no problems', () => {
  const parts = healthyParts();
  assert.deepEqual(problemsOf(parts), []);
  const { catalogue } = assembleCatalogue(parts);
  const ids = catalogue.entries.map((entry) => entry.id);
  assert.deepEqual(ids, [...ids].sort());
  assert.ok(ids.includes('http.StudentsController.findOne'));
  assert.ok(ids.includes('edge.send-email'));
  assert.ok(ids.includes('cron.internal.jobs.drain'));
  assert.ok(ids.includes('queue.email.send-bulk-email'));
  assert.ok(ids.includes('startup.SearchService.initializeIndexes'));
  assert.equal(catalogue.default_availability, 'DISABLED');
  assert.deepEqual(openApiProblems(catalogue, OPENAPI), []);
});

test('authentication class is derived from guards and decorators', () => {
  const { operations } = httpOperationsFromSources(SOURCES);
  const auth = Object.fromEntries(operations.map((op) => [op.id, op.auth]));
  assert.equal(auth['http.StudentsController.findOne'], 'USER_SESSION');
  assert.equal(auth['http.StudentsController.lookup'], 'PUBLIC');
  assert.equal(auth['http.JobQueueController.drain'], 'CRON_SECRET');
  assert.equal(auth['http.HealthController.getHealth'], 'RELEASE_PROBE');
  const health = operations.find((op) => op.id === 'http.HealthController.getHealth');
  assert.equal(health.throttle, 'SKIPPED');
  const drain = operations.find((op) => op.id === 'http.JobQueueController.drain');
  assert.equal(drain.published, false);
});

test('an unguarded, unmarked handler is recorded as UNRESOLVED, never as user', () => {
  const { operations } = httpOperationsFromSources({
    'backend/src/app.controller.ts': `
import { Controller, Get } from '@nestjs/common';
@Controller()
export class AppController { @Get() getHello() {} }`,
  });
  assert.equal(operations[0].auth, 'UNRESOLVED');
  assert.deepEqual(operations[0].bindings, [['GET', '/api/v1']]);
});

test('a non-literal controller or route path is refused', () => {
  const dynamicController = httpOperationsFromSources({
    'backend/src/x.controller.ts': `
import { Controller, Get } from '@nestjs/common';
const BASE = 'x';
@Controller(BASE)
export class XController { @Get() list() {} }`,
  });
  assert.ok(dynamicController.problems.length > 0);
  const dynamicRoute = httpOperationsFromSources({
    'backend/src/y.controller.ts': `
import { Controller, Get } from '@nestjs/common';
const PATH = 'y';
@Controller('y')
export class YController { @Get(PATH) list() {} }`,
  });
  assert.ok(dynamicRoute.problems.length > 0);
});

test('unsupported route decorators (streaming or wildcard) fail closed', () => {
  for (const decorator of ['Sse', 'All', 'Head', 'Options']) {
    const result = httpOperationsFromSources({
      'backend/src/z.controller.ts': `
import { Controller, ${decorator} } from '@nestjs/common';
@Controller('z')
export class ZController { @${decorator}('s') stream() {} }`,
    });
    assert.ok(result.problems.length > 0, `${decorator} must be refused`);
  }
});

test('aliased Nest imports are still recognized as routes and guards', () => {
  const { operations, problems } = httpOperationsFromSources({
    'backend/src/a.controller.ts': `
import { Controller as C, Get as G, UseGuards as U } from '@nestjs/common';
import { CronSecretGuard as Secret } from '../common/guards/cron-secret.guard';
@C('a')
@U(Secret)
export class AController { @G('b') b() {} }`,
  });
  assert.deepEqual(problems, []);
  assert.equal(operations.length, 1);
  assert.equal(operations[0].auth, 'CRON_SECRET');
});

test('array route paths become alias bindings of one operation', () => {
  const { operations } = httpOperationsFromSources({
    'backend/src/b.controller.ts': `
import { Controller, Get, UseGuards } from '@nestjs/common';
@Controller('b')
@UseGuards(SupabaseGuard)
export class BController { @Get(['one', 'two']) both() {} }`,
  });
  assert.equal(operations.length, 1);
  assert.deepEqual(operations[0].bindings, [
    ['GET', '/api/v1/b/one'],
    ['GET', '/api/v1/b/two'],
  ]);
});

test('a duplicate controller class name is a duplicate identifier', () => {
  const parts = healthyParts({
    sources: {
      ...SOURCES,
      'backend/src/other/students.controller.ts': CONTROLLER,
    },
  });
  assert.ok(problemsOf(parts).some((problem) => /duplicate/i.test(problem)));
});

test('a cron with no matching route, or a non-cron-secret route, fails', () => {
  const missing = healthyParts({
    vercel: { crons: [{ path: '/api/v1/internal/cron/gone', schedule: '0 * * * *' }] },
  });
  assert.ok(problemsOf(missing).length > 0);
  const wrongAuth = healthyParts({
    vercel: { crons: [{ path: '/api/v1/students/lookup', schedule: '0 * * * *' }] },
  });
  assert.ok(problemsOf(wrongAuth).length > 0);
  const duplicated = healthyParts({
    vercel: {
      crons: [
        { path: '/api/v1/internal/jobs/drain', schedule: '* * * * *' },
        { path: '/api/v1/internal/jobs/drain', schedule: '*/5 * * * *' },
      ],
    },
  });
  assert.ok(problemsOf(duplicated).length > 0);
});

test('a queue without a processor, or a processor without jobs, fails', () => {
  const missingCase = healthyParts({
    queue: {
      ...QUEUE,
      constants: `export const QUEUE_NAMES = { EMAIL: 'email', SMS: 'sms', REPORT: 'report' };`,
    },
  });
  assert.ok(problemsOf(missingCase).length > 0);
  const emptyProcessor = healthyParts({
    queue: {
      ...QUEUE,
      processors: {
        ...QUEUE.processors,
        'backend/src/queues/processors/sms.processor.ts':
          'export class SmsProcessor { async process(job) { return job; } }',
      },
    },
  });
  assert.ok(problemsOf(emptyProcessor).length > 0);
});

test('queue jobs are children of the declared dispatch route', () => {
  const { catalogue } = assembleCatalogue(healthyParts());
  const drain = catalogue.entries.find((entry) => entry.id === 'http.JobQueueController.drain');
  assert.deepEqual(drain.children, [
    'queue.email.send-bulk-email',
    'queue.email.send-email',
    'queue.sms.send-sms',
  ]);
  const cron = catalogue.entries.find((entry) => entry.id === 'cron.internal.jobs.drain');
  assert.deepEqual(cron.children, ['http.JobQueueController.drain']);
});

test('a missing queue dispatch route fails', () => {
  const parts = healthyParts();
  const { problems } = assembleCatalogue({ ...parts, queueDispatchRoute: 'http.Nope.drain' });
  assert.ok(problems.length > 0);
});

test('an unclassified or stale startup hook fails', () => {
  const unknown = startupOperations(
    { ...STARTUP_SOURCES, 'backend/src/new/new.service.ts': 'export class N { onApplicationBootstrap() {} }' },
    STARTUP_TABLE,
  );
  assert.ok(unknown.problems.length > 0);
  const stale = startupOperations(STARTUP_SOURCES, {
    ...STARTUP_TABLE,
    'backend/src/gone/gone.service.ts': { effect: 'CLIENT_INIT' },
  });
  assert.ok(stale.problems.length > 0);
});

test('a reused retired identifier fails', () => {
  const parts = healthyParts({ retired: ['http.StudentsController.create'] });
  assert.ok(problemsOf(parts).some((problem) => /retired/i.test(problem)));
});

test('removing an identifier without retiring it fails, retiring it passes', () => {
  assert.ok(
    retirementProblems(['http.A.gone', 'http.A.kept'], ['http.A.kept'], []).length > 0,
  );
  assert.deepEqual(
    retirementProblems(['http.A.gone', 'http.A.kept'], ['http.A.kept'], ['http.A.gone']),
    [],
  );
});

test('OpenAPI drift in either direction fails', () => {
  const { catalogue } = assembleCatalogue(healthyParts());
  const extra = structuredClone(OPENAPI);
  extra.paths['/api/v1/ghost'] = { get: { operationId: 'GhostController_find' } };
  assert.ok(openApiProblems(catalogue, extra).length > 0);
  const missing = structuredClone(OPENAPI);
  delete missing.paths['/api/v1/students'];
  assert.ok(openApiProblems(catalogue, missing).length > 0);
  const moved = structuredClone(OPENAPI);
  moved.paths['/api/v1/pupils'] = moved.paths['/api/v1/students'];
  delete moved.paths['/api/v1/students'];
  assert.ok(openApiProblems(catalogue, moved).length > 0);
  const malformed = structuredClone(OPENAPI);
  malformed.paths['/api/v1/students'].post.operationId = 'create';
  assert.ok(openApiProblems(catalogue, malformed).length > 0);
});

test('a swagger-excluded handler that appears in OpenAPI fails', () => {
  const { catalogue } = assembleCatalogue(healthyParts());
  const leaked = structuredClone(OPENAPI);
  leaked.paths['/api/v1/internal/jobs/drain'] = {
    get: { operationId: 'JobQueueController_drain' },
  };
  assert.ok(openApiProblems(catalogue, leaked).length > 0);
});

test('a composite decorator that hides a route or guard fails', () => {
  assert.ok(
    compositeDecoratorProblems(
      {
        'backend/src/auth/auth.decorator.ts':
          "import { applyDecorators, UseGuards } from '@nestjs/common';\nexport const Auth = () => applyDecorators(UseGuards(SupabaseGuard));",
      },
      {},
    ).length > 0,
  );
  assert.ok(
    compositeDecoratorProblems(
      {
        'backend/src/auth/route.decorator.ts':
          "import { applyDecorators, Get } from '@nestjs/common';\nexport const Hidden = () => applyDecorators(Get('secret'));",
      },
      {},
    ).length > 0,
  );
  assert.deepEqual(
    compositeDecoratorProblems(
      {
        'backend/src/docs.ts':
          "import { applyDecorators } from '@nestjs/common';\nexport const Docs = () => applyDecorators(ApiOkResponse({}));",
      },
      {},
    ),
    [],
  );
});

test('a known guard composite must match its declared guard set exactly', () => {
  const composites = {
    RequireThing: { source: 'backend/src/thing.guard.ts', guards: ['ThingGuard'] },
  };
  const source = (guard) => ({
    'backend/src/thing.guard.ts': `import { applyDecorators, UseGuards } from '@nestjs/common';\nexport const RequireThing = () => applyDecorators(SetMetadata('k', true), UseGuards(${guard}));`,
  });
  assert.deepEqual(compositeDecoratorProblems(source('ThingGuard'), composites), []);
  assert.ok(compositeDecoratorProblems(source('OtherGuard'), composites).length > 0);
  assert.ok(compositeDecoratorProblems({}, composites).length > 0);
});

test('a known composite expands into the guards of every handler it decorates', () => {
  const { operations, problems } = httpOperationsFromSources({
    'backend/src/pay.controller.ts': `
import { Controller, Post, UseGuards } from '@nestjs/common';
import { RequireMobileMoney } from './mobile-money-entitlement.guard';
@Controller('pay')
@UseGuards(SupabaseGuard)
export class PayController { @Post() @RequireMobileMoney() pay() {} }`,
  });
  assert.deepEqual(problems, []);
  assert.deepEqual(operations[0].guards, ['MobileMoneyEntitlementGuard', 'SupabaseGuard']);
});

test('the global prefix must stay the one the catalogue assumes', () => {
  assert.deepEqual(globalPrefixProblems("app.setGlobalPrefix('api/v1');"), []);
  assert.ok(globalPrefixProblems("app.setGlobalPrefix('api/v2');").length > 0);
  assert.ok(globalPrefixProblems('').length > 0);
});

test('under-scanned trees fail their floors', () => {
  assert.deepEqual(
    floorProblems(
      { controllers: 400, http: 1500, edge: 60, schedules: 5, queue: 8, startupFiles: 5, processors: 4 },
    ),
    [],
  );
  assert.ok(
    floorProblems(
      { controllers: 0, http: 0, edge: 60, schedules: 5, queue: 8, startupFiles: 5, processors: 4 },
    ).length > 0,
  );
});

test('the rendered module round-trips and rejects template-breaking content', () => {
  const { catalogue } = assembleCatalogue(healthyParts());
  const rendered = renderCatalogueModule(catalogue);
  assert.deepEqual(
    catalogueIdsFromModule(rendered),
    catalogue.entries.map((entry) => entry.id),
  );
  const hostile = structuredClone(catalogue);
  hostile.entries[0].source = 'backend/src/`evil`.ts';
  assert.throws(() => renderCatalogueModule(hostile));
  const interpolation = structuredClone(catalogue);
  interpolation.entries[0].source = 'backend/src/${x}.ts';
  assert.throws(() => renderCatalogueModule(interpolation));
});

test('the retired ledger accepts only string literals', () => {
  assert.deepEqual(
    parseRetiredIds("export const RETIRED_OPERATION_IDS: readonly string[] = ['http.A.b'];"),
    { ids: ['http.A.b'], problems: [] },
  );
  assert.ok(
    parseRetiredIds('export const RETIRED_OPERATION_IDS: readonly string[] = [x];').problems
      .length > 0,
  );
  assert.ok(parseRetiredIds('export const OTHER = [];').problems.length > 0);
});

test('edge entrypoints are catalogued as contained functions', () => {
  const { operations } = edgeOperations(['health']);
  assert.deepEqual(operations[0].bindings, [['EDGE', 'supabase/functions/health/index.ts']]);
  assert.equal(operations[0].auth, 'EDGE_CONTAINED');
});
