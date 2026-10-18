// INV-AUTHZ-031 mutation proofs for the operation-catalogue generator.
//
// Most tests drive the generator's pure functions with small, explicit
// fixtures. Each hostile mutation must produce at least one problem; the
// healthy fixture must produce none. The "gate path" tests at the end run the
// gate itself, main(['--check']), on a committed scratch copy of the real
// inputs, so the retirement and ledger rules are proven where gate [61] runs
// them, not only as functions.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, sep } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  LEDGER_POLICY,
  LEDGER_SCHEMA,
  PATHS,
  anchorProblems,
  assembleCatalogue,
  buildFromRepository,
  catalogueIdsFromModule,
  compositeDecoratorProblems,
  edgeOperations,
  floorProblems,
  globalPrefixProblems,
  httpOperationsFromSources,
  ledgerProblems,
  main,
  openApiProblems,
  parseLedger,
  parseRetiredIds,
  queueOperations,
  readGitAnchors,
  renderCatalogueModule,
  renderLedger,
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

test('an issued identifier missing from the catalogue fails unless it is retired', () => {
  assert.ok(
    ledgerProblems({ ledger: ['http.A.gone', 'http.A.kept'], fresh: ['http.A.kept'], retired: [] })
      .some((problem) => problem.includes('http.A.gone disappeared without retirement')),
  );
  assert.deepEqual(
    ledgerProblems({
      ledger: ['http.A.gone', 'http.A.kept'],
      fresh: ['http.A.kept'],
      retired: ['http.A.gone'],
    }),
    [],
  );
});

test('a catalogued identifier must be issued, and only an issued one can be retired', () => {
  assert.ok(
    ledgerProblems({ ledger: [], fresh: ['http.A.new'], retired: [] })
      .some((problem) => problem.includes('http.A.new is not recorded')),
  );
  assert.ok(
    ledgerProblems({ ledger: ['http.A.kept'], fresh: ['http.A.kept'], retired: ['http.A.never'] })
      .some((problem) => problem.includes('http.A.never was never issued')),
  );
});

test('nothing committed may leave the ledger, the retired list or the HEAD catalogue', () => {
  const anchors = [
    { label: 'HEAD', ledger: ['http.A.kept'], retired: [], catalogue: ['http.A.kept'] },
    { label: 'abc123', ledger: ['http.A.kept', 'http.A.old'], retired: ['http.A.old'], catalogue: null },
  ];
  assert.deepEqual(
    anchorProblems({ ledger: ['http.A.kept', 'http.A.old'], retired: ['http.A.old'], anchors }),
    [],
  );
  const shrunk = anchorProblems({ ledger: ['http.A.kept'], retired: [], anchors });
  assert.ok(shrunk.some((problem) => problem.includes('http.A.old was removed from') && problem.includes('abc123')));
  assert.ok(shrunk.some((problem) => problem.includes('http.A.old was removed from RETIRED_OPERATION_IDS')));
  assert.ok(
    anchorProblems({ ledger: [], retired: [], anchors: [anchors[0]] })
      .some((problem) => problem.includes('catalogue committed at HEAD')),
  );
  // Reported once, naming the newest anchor that still has the identifier.
  const twice = [
    { label: 'HEAD', ledger: ['http.A.x'], retired: null, catalogue: null },
    { label: 'old', ledger: ['http.A.x'], retired: null, catalogue: null },
  ];
  assert.deepEqual(
    anchorProblems({ ledger: [], retired: [], anchors: twice }),
    [`http.A.x was removed from ${PATHS.ledger} (present at HEAD); the ledger is append-only.`],
  );
});

test('the ledger parses strictly and round-trips through its canonical form', () => {
  const text = renderLedger(['http.B.b', 'http.A.a', 'http.A.a']);
  assert.deepEqual(parseLedger(text), { ids: ['http.A.a', 'http.B.b'], problems: [], canonical: true });
  const unsorted = JSON.stringify({ schema: LEDGER_SCHEMA, policy: LEDGER_POLICY, ids: ['http.B.b', 'http.A.a'] }, null, 2);
  assert.equal(parseLedger(`${unsorted}\n`).canonical, false);
  for (const hostile of [
    'not json',
    '[]',
    JSON.stringify({ schema: LEDGER_SCHEMA, ids: [] }),
    JSON.stringify({ schema: 'other/v1', policy: LEDGER_POLICY, ids: [] }),
    JSON.stringify({ schema: LEDGER_SCHEMA, policy: 'Deletions allowed.', ids: [] }),
    JSON.stringify({ schema: LEDGER_SCHEMA, policy: LEDGER_POLICY, ids: ['not-an-operation'] }),
    JSON.stringify({ schema: LEDGER_SCHEMA, policy: LEDGER_POLICY, ids: [7] }),
    JSON.stringify({ schema: LEDGER_SCHEMA, policy: LEDGER_POLICY, ids: [], extra: 1 }),
  ]) {
    assert.ok(parseLedger(hostile).problems.length > 0, hostile);
  }
});

test('git anchors fail closed without a repository', () => {
  const noGit = () => ({ status: 128, stdout: '' });
  const missing = readGitAnchors(tmpdir(), noGit);
  assert.ok(missing.problems.some((problem) => problem.includes('fails closed')));
  assert.deepEqual(missing.anchors, []);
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

// ---------------------------------------------------------------------------
// Gate path: main() on a committed scratch copy of the real inputs
// ---------------------------------------------------------------------------

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SETTLE = 'http.MobileMoneySettlementController.settle';
const RENAMED = 'http.MobileMoneySettlementController.settleRenamed';
const SETTLEMENT_SOURCE = 'backend/src/finance/mobile-money-settlement.controller.ts';
const scratch = [];

after(() => {
  for (const directory of scratch) {
    // Only remove what this file created under the OS temp directory.
    if (directory.startsWith(`${tmpdir()}${sep}catalogue-ledger-`)) {
      rmSync(directory, { recursive: true, force: true });
    }
  }
});

function git(root, ...args) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')));
  const result = spawnSync(
    'git',
    [
      '-C', root,
      '-c', 'user.name=Catalogue Fixture',
      '-c', 'user.email=fixture@example.invalid',
      '-c', 'commit.gpgsign=false',
      '-c', 'core.hooksPath=/dev/null',
      ...args,
    ],
    { encoding: 'utf8', env },
  );
  assert.equal(result.status, 0, `git ${args.join(' ')} failed: ${result.stderr}`);
  return result.stdout;
}

const PREDICATES = ['@Controller(', 'Controller as ', 'onModuleInit', 'onApplicationBootstrap', 'applyDecorators'];

/** Every input buildFromRepository reads, copied from the working tree. */
function inputPaths() {
  const paths = new Set([
    PATHS.appSetup,
    PATHS.queueConstants,
    PATHS.queueDrain,
    PATHS.output,
    PATHS.retired,
    PATHS.ledger,
    PATHS.vercel,
    PATHS.openapi,
  ]);
  const pending = [join(REPO, PATHS.backendSrc)];
  while (pending.length > 0) {
    const directory = pending.pop();
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const absolute = join(directory, entry.name);
      if (entry.isDirectory()) pending.push(absolute);
      else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.spec.ts') && !entry.name.endsWith('.d.ts')) {
        const text = readFileSync(absolute, 'utf8');
        if (PREDICATES.some((marker) => text.includes(marker))) paths.add(relative(REPO, absolute));
      }
    }
  }
  for (const entry of readdirSync(join(REPO, PATHS.queueProcessors))) {
    if (entry.endsWith('.processor.ts')) paths.add(`${PATHS.queueProcessors}/${entry}`);
  }
  for (const entry of readdirSync(join(REPO, PATHS.edgeRoot), { withFileTypes: true })) {
    const index = `${PATHS.edgeRoot}/${entry.name}/index.ts`;
    if (entry.isDirectory() && entry.name !== '_shared' && existsSync(join(REPO, index))) paths.add(index);
  }
  return [...paths].sort();
}

let base;
function baseFixture() {
  if (base) return base;
  base = mkdtempSync(join(tmpdir(), 'catalogue-ledger-'));
  scratch.push(base);
  for (const path of inputPaths()) {
    mkdirSync(dirname(join(base, path)), { recursive: true });
    cpSync(join(REPO, path), join(base, path));
  }
  git(base, 'init', '-q', '-b', 'fixture');
  git(base, 'add', '-A');
  git(base, 'commit', '-q', '-m', 'fixture: committed catalogue, ledger and retired list');
  return base;
}

/** A private copy of the committed fixture (with or without its .git). */
function fixture({ withGit = true } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'catalogue-ledger-'));
  scratch.push(root);
  cpSync(baseFixture(), root, {
    recursive: true,
    filter: (source) => withGit || !source.split(sep).includes('.git'),
  });
  return root;
}

function runMain(argv, root) {
  const errors = [];
  const logs = [];
  const { log, error } = console;
  console.log = (...parts) => logs.push(parts.join(' '));
  console.error = (...parts) => errors.push(parts.join(' '));
  try {
    return { code: main(argv, { root }), errors, logs };
  } finally {
    console.log = log;
    console.error = error;
  }
}

const readAt = (root, path) => readFileSync(join(root, path), 'utf8');
const writeAt = (root, path, text) => writeFileSync(join(root, path), text);

/** Rename the handler in source: its old identifier disappears. */
function renameSettle(root) {
  const source = readAt(root, SETTLEMENT_SOURCE);
  assert.ok(source.includes('  settle(@Body()'), 'fixture handler moved; update the test');
  writeAt(root, SETTLEMENT_SOURCE, source.replace('  settle(@Body()', '  settleRenamed(@Body()'));
}

/** What a bypass does: rewrite the generated module to match, without the gate. */
function regenerateModuleByHand(root) {
  const { catalogue } = buildFromRepository(root);
  writeAt(root, PATHS.output, renderCatalogueModule(catalogue));
}

function editLedger(root, edit) {
  writeAt(root, PATHS.ledger, renderLedger(edit(parseLedger(readAt(root, PATHS.ledger)).ids)));
}

function retire(root, ids) {
  const text = readAt(root, PATHS.retired);
  // The committed fixture may already retire identifiers (the D3-FILE handlers
  // retired when the lanes were integrated). A test retires only what it renames,
  // on top of those, so un-retiring means returning to the committed list.
  const inherited = parseRetiredIds(readAt(baseFixture(), PATHS.retired)).ids;
  const list = [...inherited, ...ids].map((id) => `'${id}'`).join(', ');
  writeAt(root, PATHS.retired, text.replace(/= \[[^\]]*\];/, `= [${list}];`));
}

function commitAll(root, message) {
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', message);
}

test('gate path: --check passes on a faithful committed copy of the inputs', () => {
  const result = runMain(['--check'], fixture());
  assert.deepEqual(result.errors, []);
  assert.equal(result.code, 0);
});

test('gate path: --check fails when an identifier disappears without retirement, even with the module edited to match', () => {
  const root = fixture();
  renameSettle(root);
  regenerateModuleByHand(root);
  editLedger(root, (ids) => [...ids, RENAMED]);
  commitAll(root, 'rename a handler without retiring its identifier');
  const result = runMain(['--check'], root);
  assert.equal(result.code, 1);
  assert.deepEqual(result.errors, [
    `FAIL: ${SETTLE} disappeared without retirement; add it to RETIRED_OPERATION_IDS in ${PATHS.retired}.`,
  ]);
});

test('gate path: retiring the removed identifier lets --write record the rename', () => {
  const root = fixture();
  renameSettle(root);
  assert.equal(runMain(['--write'], root).code, 1, '--write must refuse an unretired removal');
  assert.equal(readAt(root, PATHS.output), readAt(baseFixture(), PATHS.output), 'a refused --write writes nothing');
  retire(root, [SETTLE]);
  assert.equal(runMain(['--write'], root).code, 0);
  const ledger = parseLedger(readAt(root, PATHS.ledger)).ids;
  assert.ok(ledger.includes(SETTLE) && ledger.includes(RENAMED), 'the ledger keeps the old and adds the new');
  assert.equal(runMain(['--check'], root).code, 0);
});

test('gate path: deleting the identifier from the ledger too fails against HEAD, then against history', () => {
  const root = fixture();
  renameSettle(root);
  regenerateModuleByHand(root);
  editLedger(root, (ids) => [...ids.filter((id) => id !== SETTLE), RENAMED]);
  const uncommitted = runMain(['--check'], root);
  assert.equal(uncommitted.code, 1);
  assert.ok(uncommitted.errors.some((line) => line.includes(`${SETTLE} was removed from ${PATHS.ledger} (present at HEAD)`)));
  commitAll(root, 'hide the removal by shrinking the ledger');
  const committed = runMain(['--check'], root);
  assert.equal(committed.code, 1);
  assert.ok(committed.errors.some((line) => line.includes(`${SETTLE} was removed from ${PATHS.ledger}`) && !line.includes('(present at HEAD)')));
});

test('gate path: un-retiring an identifier fails against HEAD', () => {
  const root = fixture();
  renameSettle(root);
  retire(root, [SETTLE]);
  assert.equal(runMain(['--write'], root).code, 0);
  commitAll(root, 'retire the renamed identifier');
  retire(root, []);
  regenerateModuleByHand(root);
  const result = runMain(['--check'], root);
  assert.equal(result.code, 1);
  assert.ok(result.errors.some((line) => line.includes(`${SETTLE} was removed from RETIRED_OPERATION_IDS (present at HEAD)`)));
});

test('gate path: --write --bootstrap is refused once a catalogue was ever committed', () => {
  const root = fixture();
  unlinkSync(join(root, PATHS.output));
  unlinkSync(join(root, PATHS.ledger));
  const result = runMain(['--write', '--bootstrap'], root);
  assert.equal(result.code, 1);
  assert.ok(result.errors.some((line) => line.includes('--bootstrap is refused')));
  assert.equal(existsSync(join(root, PATHS.output)), false);
  assert.equal(existsSync(join(root, PATHS.ledger)), false);
  commitAll(root, 'delete the catalogue and the ledger');
  assert.equal(runMain(['--write', '--bootstrap'], root).code, 1, 'history still forbids a bootstrap');
});

test('gate path: a missing ledger fails, and the check fails closed without git', () => {
  const missing = fixture();
  unlinkSync(join(missing, PATHS.ledger));
  const result = runMain(['--check'], missing);
  assert.equal(result.code, 1);
  assert.ok(result.errors.some((line) => line.includes(`${PATHS.ledger} is missing`)));
  const detached = fixture({ withGit: false });
  const noGit = runMain(['--check'], detached);
  assert.equal(noGit.code, 1);
  assert.ok(noGit.errors.some((line) => line.includes('no git repository')));
});
