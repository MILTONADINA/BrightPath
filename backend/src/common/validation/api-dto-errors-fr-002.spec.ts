import { mkdtempSync } from '../../../test/temp-root';
import { mkdirSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join, resolve } from 'path';
import request from 'supertest';
import type { INestApplication, PipeTransform } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { configureApp } from '../../app-setup';
import {
  BRIGHTPATH_VALIDATION_PIPE_OPTIONS,
  BrightPathValidationPipe,
} from './brightpath-validation.pipe';
import {
  findingIds,
  scanNestedValidation,
  scanValidationPipeOverrides,
} from '../testing/api-dto-errors-source-scan';
import {
  createDepartmentsContractApp,
  departmentsServiceSpies,
  failureFields,
  serviceCallCount,
  type DepartmentsServiceSpies,
} from './api-dto-errors-departments.spec-helper';

/**
 * Feature 53 FR-002 (BP-BLUEPRINT-0387-001): the global ValidationPipe keeps
 * whitelist, forbidNonWhitelisted and transform; unknown top-level and nested
 * fields are rejected (never stripped) before any service call; no source file
 * replaces or weakens the pipe (R-3); every nested DTO declares
 * @ValidateNested plus @Type. These used to live only in CI scripts; this file
 * is their Jest anchor.
 */
const SRC_ROOT = resolve(__dirname, '..', '..');
const ORIGINAL_ENV = process.env;

function syntheticSource(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'bp-fr-002-'));
  for (const [name, text] of Object.entries(files)) {
    const target = join(root, name);
    mkdirSync(join(target, '..'), { recursive: true });
    writeFileSync(target, text);
  }
  return root;
}

describe('FR-002 the shared bootstrap installs the strict pipe', () => {
  afterEach(() => {
    process.env = ORIGINAL_ENV;
  });

  it('BP-BLUEPRINT-0387-001 FR-002 configureApp registers exactly one BrightPathValidationPipe with whitelist, forbidNonWhitelisted and transform on', async () => {
    process.env = { ...ORIGINAL_ENV, NODE_ENV: 'production' };
    process.env.TRUST_PROXY_HOPS = '1';
    process.env.API_PUBLIC_URL = 'https://api.example.test';
    delete process.env.SWAGGER_EXPORT;
    const moduleRef = await Test.createTestingModule({}).compile();
    const app = moduleRef.createNestApplication();
    const useGlobalPipes = jest.spyOn(app, 'useGlobalPipes');

    configureApp(app, { skipCors: true });

    const pipes: PipeTransform[] = useGlobalPipes.mock.calls.flat();
    expect(pipes).toHaveLength(1);
    const pipe = pipes[0];
    expect(pipe).toBeInstanceOf(BrightPathValidationPipe);
    const options =
      pipe instanceof BrightPathValidationPipe
        ? pipe.brightPathOptions
        : undefined;
    expect(options).toBe(BRIGHTPATH_VALIDATION_PIPE_OPTIONS);
    expect(options).toEqual(
      expect.objectContaining({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    // The instance target is never attached to a failure.
    expect(options?.validationError).toEqual(
      expect.objectContaining({ target: false }),
    );
    await app.close();
  });
});

describe('FR-002 no source file replaces or weakens the global pipe (R-3)', () => {
  it('BP-BLUEPRINT-0387-001 FR-002 finds no local ValidationPipe, @UsePipes or whitelist switch in production source', () => {
    expect(findingIds(scanValidationPipeOverrides(SRC_ROOT))).toEqual([]);
  });

  it('BP-BLUEPRINT-0387-001 FR-002 every nested DTO property declares @ValidateNested together with @Type', () => {
    expect(findingIds(scanNestedValidation(SRC_ROOT))).toEqual([]);
  });

  it('BP-BLUEPRINT-0387-001 FR-002 the scans can fail: a local pipe, a whitelist switch and an untyped nested DTO are each reported', () => {
    const root = syntheticSource({
      'x/x.controller.ts': [
        "import { UsePipes, ValidationPipe } from '@nestjs/common';",
        'export class XController {',
        '  @UsePipes(new ValidationPipe({ whitelist: false }))',
        '  handle() { return 1; }',
        '}',
      ].join('\n'),
      'x/dto/x.dto.ts': [
        "import { ValidateNested } from 'class-validator';",
        'export class XDto {',
        '  @ValidateNested()',
        '  child!: object;',
        '}',
        'export const opts = { forbidNonWhitelisted: false };',
      ].join('\n'),
      'x/x.spec.ts':
        'const ignored = new ValidationPipe({ whitelist: false });',
    });
    expect(findingIds(scanValidationPipeOverrides(root))).toEqual([
      'x/dto/x.dto.ts::(module):forbidNonWhitelisted-false',
      'x/x.controller.ts::XController.handle:new-validation-pipe',
      'x/x.controller.ts::XController.handle:use-pipes',
      'x/x.controller.ts::XController.handle:whitelist-false',
    ]);
    expect(findingIds(scanNestedValidation(root))).toEqual([
      'x/dto/x.dto.ts::XDto.child:nested-without-type',
    ]);
  });
});

describe('FR-002 POST /departments/bulk rejects unknown fields before the service', () => {
  let app: INestApplication;
  let spies: DepartmentsServiceSpies;

  beforeAll(async () => {
    spies = departmentsServiceSpies();
    app = await createDepartmentsContractApp(spies);
  });
  afterAll(async () => app.close());
  beforeEach(() => {
    jest.clearAllMocks();
    spies.createBulk.mockResolvedValue({ success: true, created: 1 });
  });

  const post = (body: object) =>
    request(app.getHttpServer()).post('/departments/bulk').send(body);

  it('BP-BLUEPRINT-0387-001 FR-002 rejects an unknown field nested inside an array element with its path instead of stripping it', async () => {
    const res = await post({
      departments: [{ name: 'Science' }, { name: 'Maths', nickname: 'x' }],
    }).expect(400);
    expect(res.body.error.code).toBe('VALIDATION.FIELD.UNKNOWN');
    expect(failureFields(res.body)).toEqual([
      expect.objectContaining({
        path: 'departments.1.nickname',
        code: 'VALIDATION.FIELD.UNKNOWN',
        constraint: 'whitelistValidation',
      }),
    ]);
    expect(serviceCallCount(spies)).toBe(0);
  });

  it('BP-BLUEPRINT-0387-001 FR-002 rejects an unknown top-level field before the service runs', async () => {
    const res = await post({
      departments: [{ name: 'Science' }],
      replace_all: true,
    }).expect(400);
    expect(res.body.error.code).toBe('VALIDATION.FIELD.UNKNOWN');
    expect(failureFields(res.body).map((field) => field.path)).toEqual([
      'replace_all',
    ]);
    expect(serviceCallCount(spies)).toBe(0);
  });

  it('BP-BLUEPRINT-0387-001 FR-002 rejects prototype-pollution keys inside an element before the service runs', async () => {
    const res = await request(app.getHttpServer())
      .post('/departments/bulk')
      .set('Content-Type', 'application/json')
      .send(
        '{"departments":[{"name":"Science","__proto__":{"is_admin":true}}]}',
      )
      .expect(400);
    expect(res.body.error.code).toMatch(/^VALIDATION\./);
    expect(serviceCallCount(spies)).toBe(0);
  });

  it('BP-BLUEPRINT-0387-001 FR-002 transforms a valid body into the DTO and calls the service exactly once', async () => {
    await post({ departments: [{ name: 'Science', code: 'SCI' }] }).expect(201);
    expect(spies.createBulk).toHaveBeenCalledTimes(1);
    const [items] = spies.createBulk.mock.calls[0] as [object[]];
    expect(items).toEqual([{ name: 'Science', code: 'SCI' }]);
    expect(items[0].constructor.name).toBe('BulkDepartmentItemDto');
  });
});
