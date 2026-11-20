import request from 'supertest';
import {
  Body,
  Controller,
  Get,
  Post,
  UsePipes,
  ValidationPipe,
  type INestApplication,
} from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { APP_FILTER, APP_INTERCEPTOR, DiscoveryModule } from '@nestjs/core';
import { ApiOkResponse } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../../auth/roles.decorator';
import { HttpExceptionFilter } from '../filters/http-exception.filter';
import { ResponseInterceptor } from '../interceptors/response.interceptor';
import { BrightPathValidationPipe } from './brightpath-validation.pipe';
import { ApiDtoErrorsContractController } from './api-dto-errors-contract.controller';
import { ApiDtoErrorsContractService } from './api-dto-errors-contract.service';
import { inspectControllerRoutes } from './api-dto-errors-route-inspector';
import { API_DTO_ERRORS_COLLECTION_MAX } from './api-dto-errors.constants';
import { AUTHORITY_FIELD_DENYLIST_VERSION } from './authority-field-denylist';
import {
  ApiDtoErrorsFixtureCreateDto,
  ApiDtoErrorsFixtureResponseDto,
} from './hostile-payload.spec-helper';

/** Fixture routes: one compliant, one per policy violation. */
@Controller('contract-fixture')
class ApiDtoErrorsContractFixtureController {
  @Post('good')
  @ApiOkResponse({ type: ApiDtoErrorsFixtureResponseDto })
  good(@Body() dto: ApiDtoErrorsFixtureCreateDto) {
    return dto;
  }

  @Post('no-schema')
  noSchema(@Body() dto: ApiDtoErrorsFixtureCreateDto) {
    return dto;
  }

  @Post('inline-body')
  @ApiOkResponse({ type: ApiDtoErrorsFixtureResponseDto })
  inlineBody(@Body() body: { anything: string }) {
    return body;
  }

  @Post('local-pipe')
  @ApiOkResponse({ type: ApiDtoErrorsFixtureResponseDto })
  @UsePipes(new ValidationPipe({ whitelist: true }))
  localPipe(@Body() dto: ApiDtoErrorsFixtureCreateDto) {
    return dto;
  }

  @Get('read')
  @ApiOkResponse({ type: ApiDtoErrorsFixtureResponseDto })
  read() {
    return {};
  }
}

const FIXTURE_ROWS = [
  ['ApiDtoErrorsContractFixtureController.good', true, []],
  [
    'ApiDtoErrorsContractFixtureController.inlineBody',
    false,
    ['REQUEST_DTO_MISSING'],
  ],
  [
    'ApiDtoErrorsContractFixtureController.localPipe',
    false,
    ['AUTHORITY_DENYLIST_MISSING'],
  ],
  [
    'ApiDtoErrorsContractFixtureController.noSchema',
    false,
    ['RESPONSE_SCHEMA_MISSING'],
  ],
  ['ApiDtoErrorsContractFixtureController.read', true, []],
] as const;

describe('FR-001 contract report applies the D2 policy verdict to live routes', () => {
  let app: INestApplication;
  let service: ApiDtoErrorsContractService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [DiscoveryModule],
      controllers: [
        ApiDtoErrorsContractController,
        ApiDtoErrorsContractFixtureController,
      ],
      providers: [
        ApiDtoErrorsContractService,
        { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
    service = moduleRef.get(ApiDtoErrorsContractService);
  });
  afterAll(async () => app.close());
  afterEach(() => jest.restoreAllMocks());

  const get = (query = '') =>
    request(app.getHttpServer()).get(`/health/api-contract${query}`);
  const fixtureRows = (items: Array<{ operation_id: string }>) =>
    items.filter((row) => row.operation_id.includes('ContractFixture'));

  it('BP-BLUEPRINT-0387-001 FR-001 reports the verdict of each registered route, including every violation kind', async () => {
    const res = await get('?limit=100').expect(200);
    const rows = fixtureRows(res.body.data.items);
    expect(
      rows.map((row: { operation_id: string; admissible: boolean }) => [
        row.operation_id,
        row.admissible,
        (row as unknown as { violations: string[] }).violations,
      ]),
    ).toEqual(FIXTURE_ROWS.map((row) => [row[0], row[1], row[2]]));
    expect(res.body.data.denylist_version).toBe(
      AUTHORITY_FIELD_DENYLIST_VERSION,
    );
    expect(res.body.data.inadmissible_operations).toBe(
      res.body.data.items.filter(
        (row: { admissible: boolean }) => !row.admissible,
      ).length,
    );
  });

  it('BP-BLUEPRINT-0387-001 FR-001 filters by violation and pages by keyset without skipping or repeating a route', async () => {
    const filtered = await get('?violation=RESPONSE_SCHEMA_MISSING').expect(
      200,
    );
    expect(
      fixtureRows(filtered.body.data.items).map(
        (row: { operation_id: string }) => row.operation_id,
      ),
    ).toEqual(['ApiDtoErrorsContractFixtureController.noSchema']);

    const seen: string[] = [];
    let after: string | null = null;
    for (let page = 0; page < 1000; page += 1) {
      const res = await get(`?limit=3${after ? `&after=${after}` : ''}`).expect(
        200,
      );
      expect(res.body.data.items.length).toBeLessThanOrEqual(3);
      seen.push(
        ...res.body.data.items.map(
          (row: { operation_id: string }) => row.operation_id,
        ),
      );
      after = res.body.data.next_cursor;
      if (after === null) break;
    }
    expect(seen).toEqual([...new Set(seen)].sort());
    expect(seen).toEqual(service.inspect().map((row) => row.operation_id));
  });

  it('BP-BLUEPRINT-0387-001 FR-001 a successful body carries exactly the response DTO keys', async () => {
    const res = await get().expect(200);
    expect(Object.keys(res.body.data).sort()).toEqual([
      'denylist_version',
      'inadmissible_operations',
      'items',
      'next_cursor',
      'total_operations',
    ]);
    expect(Object.keys(res.body.data.items[0]).sort()).toEqual([
      'admissible',
      'http_method',
      'operation_id',
      'path',
      'projects_response',
      'violations',
    ]);
  });

  it('BP-BLUEPRINT-0387-001 FR-001 rejects hostile queries with a typed failure before the service runs', async () => {
    const report = jest.spyOn(service, 'report');
    const hostile = [
      `?limit=${API_DTO_ERRORS_COLLECTION_MAX + 1}`,
      '?limit=0',
      '?limit=1&limit=2',
      '?limit=1.5',
      '?violation=NOT_A_VIOLATION',
      '?after=a%20b',
      `?after=${'a'.repeat(201)}`,
      '?tenant_id=tenant-1',
      '?unknown=1',
    ];
    for (const query of hostile) {
      const res = await get(query).expect(400);
      expect(res.body.success).toBe(false);
      expect(JSON.stringify(res.body)).not.toContain('tenant-1');
    }
    expect(report).not.toHaveBeenCalled();
    await get(`?limit=${API_DTO_ERRORS_COLLECTION_MAX}`).expect(200);
    expect(report).toHaveBeenCalledTimes(1);
  });

  it('BP-BLUEPRINT-0387-001 FR-001 the route is admin-only behind the session and roles guards', () => {
    const handler = ApiDtoErrorsContractController.prototype.report;
    expect(Reflect.getMetadata(GUARDS_METADATA, handler)).toEqual([
      SupabaseGuard,
      RolesGuard,
    ]);
    expect(Reflect.getMetadata(ROLES_KEY, handler)).toEqual([UserRole.ADMIN]);
  });

  it('BP-BLUEPRINT-0387-001 FR-001 the report route itself satisfies the policy it reports', () => {
    const [route] = inspectControllerRoutes(ApiDtoErrorsContractController);
    expect(route).toMatchObject({
      verb: 'GET',
      path: '/health/api-contract',
      projectsResponse: true,
      policy: { takesBody: false, hasResponseSchema: true },
    });
    expect(
      service
        .inspect()
        .find(
          (row) => row.operation_id === 'ApiDtoErrorsContractController.report',
        ),
    ).toMatchObject({ admissible: true, violations: [] });
  });
});
