import { API_DTO_ERRORS_COLLECTION_MAX } from './api-dto-errors.constants';
import request from 'supertest';
import {
  Body,
  Controller,
  Get,
  Logger,
  Param,
  Post,
  Query,
  type INestApplication,
} from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { HttpExceptionFilter } from '../filters/http-exception.filter';
import { ResponseInterceptor } from '../interceptors/response.interceptor';
import {
  MAX_PAYLOAD_DEPTH,
  BrightPathValidationPipe,
} from './brightpath-validation.pipe';
import { ProjectedResponse } from './response-projection';
import { safeConstraintMessage } from './validation-failure';
import { AUTHORITY_FIELD_DENYLIST } from './authority-field-denylist';
import {
  ApiDtoErrorsFixtureCreateDto,
  ApiDtoErrorsFixtureListQueryDto,
  ApiDtoErrorsFixtureResponseDto,
  ApiDtoErrorsFixtureResponseItemDto,
  type ApiDtoErrorsFixtureSpies,
} from './hostile-payload.spec-helper';

async function createHostileFixtureApp(): Promise<{
  app: INestApplication;
  spies: ApiDtoErrorsFixtureSpies;
}> {
  const spies: ApiDtoErrorsFixtureSpies = {
    create: jest.fn((dto: ApiDtoErrorsFixtureCreateDto) => ({
      id: 'fixture-1',
      title: dto.title,
    })),
    list: jest.fn(() => ({ items: [] })),
    // A persistence row with columns the DTO never offered.
    read: jest.fn(() => ({
      id: 'fixture-1',
      title: 'Row',
      tenant_id: 'tenant-internal',
      deleted_at: null,
      items: [{ id: 'i-1', title: 'Item', internal_cost: '9.99' }],
    })),
  };

  @Controller('hostile-fixture')
  class ApiDtoErrorsFixtureController {
    @Post()
    create(@Body() dto: ApiDtoErrorsFixtureCreateDto) {
      return spies.create(dto);
    }

    @Get(':id')
    @ProjectedResponse(ApiDtoErrorsFixtureResponseDto)
    read(@Param('id') id: string) {
      return spies.read(id);
    }

    @Get()
    list(@Query() query: ApiDtoErrorsFixtureListQueryDto) {
      return spies.list(query);
    }
  }

  const moduleRef = await Test.createTestingModule({
    controllers: [ApiDtoErrorsFixtureController],
    providers: [
      { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
      { provide: APP_FILTER, useClass: HttpExceptionFilter },
    ],
  }).compile();
  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  return { app, spies };
}

import {
  declaredResponseKeys,
  projectResponse,
  undeclaredResponseKeys,
} from './response-projection';

const VALID_BODY = { title: 'Term plan', items: [{ name: 'Maths' }] };
const MARKER = 'ZZ-REJECTED-VALUE-ZZ';

describe('feature 53 validation contract over HTTP', () => {
  let app: INestApplication;
  let spies: ApiDtoErrorsFixtureSpies;

  beforeAll(async () => {
    ({ app, spies } = await createHostileFixtureApp());
  });
  afterAll(async () => app.close());
  beforeEach(() => jest.clearAllMocks());

  const post = (body: unknown) =>
    request(app.getHttpServer())
      .post('/hostile-fixture')
      .send(body as object);
  const postRaw = (raw: string) =>
    request(app.getHttpServer())
      .post('/hostile-fixture')
      .set('Content-Type', 'application/json')
      .send(raw);
  const fieldsOf = (res: request.Response) =>
    res.body.error.details.fields as Array<{
      path: string;
      code: string;
      constraint: string;
    }>;
  const nothingRan = () => {
    expect(spies.create).not.toHaveBeenCalled();
    expect(spies.list).not.toHaveBeenCalled();
    expect(spies.read).not.toHaveBeenCalled();
  };

  describe('FR-002 global pipe options and rejection order', () => {
    it('BP-BLUEPRINT-0387-001 FR-002 asserts the pipe options, not just that a pipe is registered', () => {
      const pipe = new BrightPathValidationPipe();
      expect(pipe.brightPathOptions).toMatchObject({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      });
    });

    it('BP-BLUEPRINT-0387-001 FR-002 rejects an unknown nested field with its path instead of stripping it', async () => {
      const res = await post({
        ...VALID_BODY,
        items: [{ name: 'Maths', [MARKER]: 'x', hidden: { deeper: true } }],
      }).expect(400);
      expect(res.body.error.code).toBe('VALIDATION.FIELD.UNKNOWN');
      expect(fieldsOf(res)).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ path: 'items.0.hidden' }),
        ]),
      );
    });

    it('BP-BLUEPRINT-0387-001 FR-002 rejects before any service, repository, audit or provider call', async () => {
      await post({ ...VALID_BODY, surprise: 1 }).expect(400);
      await post({ ...VALID_BODY, tenant_id: 't' }).expect(400);
      await post({ title: 'x' }).expect(400);
      nothingRan();
      await post(VALID_BODY).expect(201);
      expect(spies.create).toHaveBeenCalledTimes(1);
    });

    it('BP-BLUEPRINT-0387-001 FR-002 rejects prototype-pollution keys before they reach the service', async () => {
      const proto = await postRaw(
        '{"title":"a","items":[],"__proto__":{"isAdmin":true}}',
      ).expect(400);
      expect(fieldsOf(proto)[0]).toMatchObject({
        path: '__proto__',
        constraint: 'forbiddenKey',
      });
      const ctor = await postRaw(
        '{"title":"a","items":[{"name":"n","constructor":{"prototype":{"x":1}}}]}',
      ).expect(400);
      expect(fieldsOf(ctor)[0]).toMatchObject({ constraint: 'forbiddenKey' });
      nothingRan();
    });

    it('BP-BLUEPRINT-0387-001 FR-002 rejects a body that is valid JSON but not an object, and a JSON depth bomb', async () => {
      const asArray = await post([{ title: 'a' }]).expect(400);
      expect(fieldsOf(asArray)[0]).toMatchObject({
        path: '(body)',
        constraint: 'notAnObject',
      });
      let nested: unknown = { leaf: true };
      for (let level = 0; level <= MAX_PAYLOAD_DEPTH; level += 1) {
        nested = { down: nested };
      }
      const bomb = await post({ ...VALID_BODY, nested }).expect(400);
      expect(fieldsOf(bomb)[0].constraint).toBe('maxDepth');
      nothingRan();
    });

    it('BP-BLUEPRINT-0387-001 FR-002 accepts a collection at exactly the maximum and rejects one above', async () => {
      const items = (count: number) =>
        Array.from({ length: count }, () => ({ name: 'x' }));
      await post({
        title: 'a',
        items: items(API_DTO_ERRORS_COLLECTION_MAX),
      }).expect(201);
      const over = await post({
        title: 'a',
        items: items(API_DTO_ERRORS_COLLECTION_MAX + 1),
      }).expect(400);
      expect(over.body.error.code).toBe('VALIDATION.COLLECTION.TOO_LARGE');
      expect(spies.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('FR-004 authority fields are never accepted from the caller', () => {
    it.each(AUTHORITY_FIELD_DENYLIST.map((name) => [name]))(
      'FR-004 rejects caller-supplied %s as VALIDATION.FIELD.AUTHORITY_REJECTED',
      async (name) => {
        const res = await post({ ...VALID_BODY, [name]: 'tenant-1' }).expect(
          400,
        );
        expect(res.body.error.code).toBe('VALIDATION.FIELD.AUTHORITY_REJECTED');
        expect(fieldsOf(res)[0]).toMatchObject({ path: name });
        nothingRan();
      },
    );

    it('BP-BLUEPRINT-0387-001 FR-004 rejects an authority field even when its value equals the caller own value, and camelCase variants', async () => {
      const own = await post({ ...VALID_BODY, tenantId: 'tenant-1' }).expect(
        400,
      );
      expect(own.body.error.code).toBe('VALIDATION.FIELD.AUTHORITY_REJECTED');
      const query = await request(app.getHttpServer())
        .get('/hostile-fixture?tenant_id=tenant-1')
        .expect(400);
      expect(query.body.error.code).toBe('VALIDATION.FIELD.AUTHORITY_REJECTED');
      nothingRan();
    });
  });

  describe('FR-005 cross-field validators with typed codes', () => {
    it('BP-BLUEPRINT-0387-001 FR-005 rejects end before start as VALIDATION.COMBINATION.INVALID', async () => {
      const res = await post({
        ...VALID_BODY,
        starts_on: '2026-02-01',
        ends_on: '2026-01-01',
      }).expect(400);
      expect(res.body.error.code).toBe('VALIDATION.COMBINATION.INVALID');
      expect(fieldsOf(res)[0]).toMatchObject({ path: 'ends_on' });
    });

    it('BP-BLUEPRINT-0387-001 FR-005 rejects a currency without an amount and an amount without a currency', async () => {
      for (const partial of [{ amount: '5.00' }, { currency: 'USD' }]) {
        const res = await post({ ...VALID_BODY, ...partial }).expect(400);
        expect(res.body.error.code).toBe('VALIDATION.COMBINATION.INVALID');
      }
      await post({ ...VALID_BODY, amount: '5.00', currency: 'USD' }).expect(
        201,
      );
    });

    it('BP-BLUEPRINT-0387-001 FR-005 rejects a page number combined with a cursor and accepts either alone', async () => {
      const mixed = await request(app.getHttpServer())
        .get('/hostile-fixture?after=abc&page=2')
        .expect(400);
      expect(mixed.body.error.code).toBe('VALIDATION.COMBINATION.INVALID');
      await request(app.getHttpServer())
        .get('/hostile-fixture?after=abc')
        .expect(200);
      await request(app.getHttpServer())
        .get('/hostile-fixture?page=2')
        .expect(200);
      expect(spies.list).toHaveBeenCalledTimes(2);
    });
  });

  describe('FR-007 typed failure envelope', () => {
    it('BP-BLUEPRINT-0387-001 FR-007 carries a namespaced code, a correlation id in body and header, and safe paths', async () => {
      const res = await post({ ...VALID_BODY, surprise: 1 })
        .set('X-Request-Id', 'client-corr-0001')
        .expect(400);
      expect(res.body.error.code).toBe('VALIDATION.FIELD.UNKNOWN');
      expect(res.body.error.request_id).toBe('client-corr-0001');
      expect(res.headers['x-request-id']).toBe('client-corr-0001');
      expect(res.body.error.message).toBe('Validation failed');
    });

    it('BP-BLUEPRINT-0387-001 FR-007 replaces an unsafe inbound correlation id with a fresh one', async () => {
      const res = await post({ ...VALID_BODY, surprise: 1 })
        .set('X-Request-Id', '<script>alert(1)</script>')
        .expect(400);
      expect(res.body.error.request_id).toMatch(/^[0-9a-f-]{36}$/);
    });

    it('BP-BLUEPRINT-0387-001 FR-007 never echoes a rejected value, a hostile key name or a stack trace', async () => {
      const bodies = [
        { title: MARKER.repeat(20), items: [] },
        { ...VALID_BODY, ['<b>' + MARKER + '</b>']: MARKER },
        {
          ...VALID_BODY,
          items: [{ name: 'x', nested: MARKER }],
          tenant_id: MARKER,
        },
      ];
      for (const body of bodies) {
        const res = await post(body).expect(400);
        const text = JSON.stringify(res.body);
        expect(text).not.toContain(MARKER);
        expect(text).not.toMatch(/\bat\s.+\.(ts|js):\d+/);
        expect(text).not.toMatch(/prisma|stack/i);
      }
      const malformed = await postRaw('{"title":"' + MARKER + '"').expect(400);
      expect(JSON.stringify(malformed.body)).not.toContain(MARKER);
      expect(malformed.body.error.message).toBe(
        'Request body is not valid JSON',
      );
    });

    it('BP-BLUEPRINT-0387-001 FR-007 shows value-free guidance but drops any message that would quote the rejected value', async () => {
      const res = await post({ title: 'x'.repeat(101), items: [] }).expect(400);
      expect(fieldsOf(res)[0]).toMatchObject({
        path: 'title',
        message: 'title must be shorter than or equal to 100 characters',
      });
      expect(
        safeConstraintMessage('isIn', `must not be ${MARKER}`, MARKER),
      ).toBeUndefined();
      expect(safeConstraintMessage('isIn', 'must be ab', 'ab')).toBeUndefined();
      expect(safeConstraintMessage('isIn', 'must be one of a, b', 'zz')).toBe(
        'must be one of a, b',
      );
      expect(
        safeConstraintMessage(
          'whitelistValidation',
          'property x should not exist',
          'v',
        ),
      ).toBeUndefined();
      expect(
        safeConstraintMessage('maxLength', 'm'.repeat(201), 'v'),
      ).toBeUndefined();
      expect(
        safeConstraintMessage(
          'isArray',
          `bad ${JSON.stringify({ a: MARKER })}`,
          { a: MARKER },
        ),
      ).toBeUndefined();
    });

    it('BP-BLUEPRINT-0387-001 FR-007 keeps validation distinct from not-found and uses 400 for every DTO failure', async () => {
      const validation = await post({ ...VALID_BODY, surprise: 1 }).expect(400);
      const missing = await request(app.getHttpServer())
        .get('/no-such-route')
        .expect(404);
      expect(validation.body.error.code).toMatch(/^VALIDATION\./);
      expect(missing.body.error.code).not.toMatch(/^VALIDATION\./);
    });

    it('BP-BLUEPRINT-0387-001 FR-007 logs one redacted line per rejection: code and path count, never values', async () => {
      const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
      await post({ ...VALID_BODY, [MARKER]: MARKER }).expect(400);
      const lines = warn.mock.calls.map((call) => String(call[0]));
      warn.mockRestore();
      const line = lines.find((entry) =>
        entry.startsWith('validation_rejected'),
      );
      expect(line).toBe(
        'validation_rejected code=VALIDATION.FIELD.UNKNOWN fields=1',
      );
      expect(lines.join('\n')).not.toContain(MARKER);
    });
  });

  describe('US-53.1 hostile payload is rejected before any write', () => {
    it('US-53.1 rejects unknown nested, oversize, authority and cross-field input together with zero service calls', async () => {
      const res = await post({
        title: 'a',
        items: Array.from(
          { length: API_DTO_ERRORS_COLLECTION_MAX + 1 },
          () => ({
            name: 'x',
            evil: MARKER,
          }),
        ),
        tenant_id: 't',
        role: 'admin',
        created_by: 'u',
        starts_on: '2026-02-01',
        ends_on: '2026-01-01',
      }).expect(400);
      // Most specific code first; every class is individually reported.
      expect(res.body.error.code).toBe('VALIDATION.FIELD.AUTHORITY_REJECTED');
      const codes = new Set(fieldsOf(res).map((field) => field.code));
      expect(codes).toEqual(
        new Set([
          'VALIDATION.FIELD.AUTHORITY_REJECTED',
          'VALIDATION.COLLECTION.TOO_LARGE',
          'VALIDATION.COMBINATION.INVALID',
          'VALIDATION.FIELD.UNKNOWN',
        ]),
      );
      expect(JSON.stringify(res.body)).not.toContain(MARKER);
      nothingRan();
    });
  });

  describe('FR-006 / US-53.2 responses carry only the operation DTO', () => {
    it('BP-BLUEPRINT-0387-001 FR-006 projects a persistence row onto exactly the response DTO keys, nested included', async () => {
      const res = await request(app.getHttpServer())
        .get('/hostile-fixture/fixture-1')
        .expect(200);
      expect(res.body.data).toEqual({
        id: 'fixture-1',
        title: 'Row',
        items: [{ id: 'i-1', title: 'Item' }],
      });
      expect(JSON.stringify(res.body)).not.toMatch(
        /tenant-internal|deleted_at|internal_cost/,
      );
    });

    it('BP-BLUEPRINT-0387-001 FR-006 detects a field outside the DTO (the contract can fail)', () => {
      const row = spies.read();
      expect(
        undeclaredResponseKeys(ApiDtoErrorsFixtureResponseDto, row).sort(),
      ).toEqual(['deleted_at', 'items.0.internal_cost', 'tenant_id']);
      expect(
        undeclaredResponseKeys(
          ApiDtoErrorsFixtureResponseDto,
          projectResponse(ApiDtoErrorsFixtureResponseDto, row),
        ),
      ).toEqual([]);
      expect(declaredResponseKeys(ApiDtoErrorsFixtureResponseItemDto)).toEqual([
        'id',
        'title',
      ]);
    });

    it('BP-BLUEPRINT-0387-001 FR-006 logs the names of extra fields (never values) when a service returns more than its DTO', async () => {
      const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
      await request(app.getHttpServer())
        .get('/hostile-fixture/fixture-1')
        .expect(200);
      const line = warn.mock.calls
        .map((call) => String(call[0]))
        .find((entry) => entry.startsWith('response_contract_extra_fields'));
      warn.mockRestore();
      expect(line).toContain('tenant_id');
      expect(line).not.toContain('tenant-internal');
    });
  });
});
