import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { AbuseBudgetGuard } from '../common/abuse-budget/abuse-budget.guard';
import { PrismaService } from '../prisma/prisma.service';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { StudentsController } from '../students/students.controller';
import { StudentsService } from '../students/students.service';
import { SearchController } from './search.controller';
import { SearchService } from './search.service';
import { EnrollmentsClassQueriesController } from '../enrollments/enrollments-class-queries.controller';
import { EnrollmentsService } from '../enrollments/enrollments.service';
import {
  securityRouteAuthentication,
  securityRoutePrisma,
} from '../common/testing/security-route-principal.spec-helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const SCOPE_FILTER = `tenant_id = "${TENANT}" AND organization_id IN ["${SCHOOL}"]`;
const scopedHit = {
  id: 'student-a',
  tenant_id: TENANT,
  organization_id: SCHOOL,
};
const engineResult = (query: string) => ({
  hits: [scopedHit],
  query,
  processingTimeMs: 1,
  limit: 20,
  offset: 0,
  estimatedTotalHits: 1,
});
const engineSearch = jest.fn(async (query: string) => engineResult(query));
const engine = {
  index: jest.fn(() => ({ search: engineSearch })),
  multiSearch: jest.fn(async ({ queries }: { queries: { q: string }[] }) => ({
    results: queries.map(({ q }) => engineResult(q)),
  })),
};

// Only the external engine and its index bootstrap are doubled; SearchService is real.
jest.mock('meilisearch', () => ({ MeiliSearch: jest.fn(() => engine) }));
jest.mock('./search-index-bootstrap.helper', () => ({
  initializeSearchIndexes: jest.fn(),
}));

/** SEC-049: real HTTP parsing, SearchService, RolesGuard and school/relationship guards. */
describe('SEC-049 malformed route input', () => {
  let app: INestApplication;

  let search: {
    globalSearch: jest.SpyInstance;
    searchStudents: jest.SpyInstance;
  };
  const students = { findOne: jest.fn().mockResolvedValue({}) };
  const studentLookup = jest.fn().mockImplementation(async () => {
    throw new Error('invalid input syntax for type uuid');
  });
  const prisma = {
    ...securityRoutePrisma(),
    students: { findFirst: studentLookup },
    student_enrollments: {
      findFirst: jest
        .fn()
        .mockRejectedValue(new Error('invalid input syntax for type uuid')),
    },
    class_sections: {
      findFirst: jest
        .fn()
        .mockRejectedValue(new Error('invalid input syntax for type uuid')),
    },
  };
  const enrollments = { findOne: jest.fn(), findByClass: jest.fn() };

  beforeAll(async () => {
    const mod = await Test.createTestingModule({
      controllers: [
        SearchController,
        StudentsController,
        EnrollmentsClassQueriesController,
      ],
      providers: [
        SearchService,
        {
          provide: ConfigService,
          useValue: {
            get: (_key: string, fallback?: string) =>
              ({
                MEILISEARCH_HOST: 'https://search.example.test',
                MEILISEARCH_API_KEY: 'test-key',
              })[_key] ?? fallback,
          },
        },
        { provide: StudentsService, useValue: students },
        { provide: PrismaService, useValue: prisma },
        { provide: EnrollmentsService, useValue: enrollments },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(securityRouteAuthentication)
      // Budget persistence is independent of input parsing; no authority guard is replaced.
      .overrideGuard(AbuseBudgetGuard)
      .useValue({ canActivate: () => true })
      .compile();
    const service = mod.get(SearchService);
    search = {
      globalSearch: jest.spyOn(service, 'globalSearch'),
      searchStudents: jest.spyOn(service, 'searchStudents'),
    };
    app = mod.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.getHttpAdapter().getInstance().set('query parser', 'extended');
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });
  afterAll(async () => app?.close());
  beforeEach(() => jest.clearAllMocks());

  function expectStudentEngine(
    query: string,
    limit: number,
    offset: number,
    status?: string,
  ) {
    expect(engine.index).toHaveBeenCalledWith('students');
    expect(engineSearch).toHaveBeenCalledTimes(1);
    expect(engineSearch).toHaveBeenCalledWith(query, {
      filter:
        SCOPE_FILTER + (status ? ` AND current_status = "${status}"` : ''),
      limit,
      offset,
      attributesToRetrieve: undefined,
    });
    expect(engine.multiSearch).not.toHaveBeenCalled();
  }

  function expectGlobalEngine(query: string, limit: number) {
    expect(engine.multiSearch).toHaveBeenCalledTimes(1);
    expect(engine.multiSearch).toHaveBeenCalledWith({
      queries: ['students', 'staff', 'documents'].map((indexUid) => ({
        indexUid,
        q: query,
        filter: SCOPE_FILTER,
        limit,
      })),
    });
    expect(engineSearch).not.toHaveBeenCalled();
  }

  describe.each(['/search', '/search/students'])(
    '%s input boundary',
    (route) => {
      it.each([
        'q=ada&limit=-1',
        'q=ada&offset=-1',
        'q[]=ada',
        'q[name]=ada',
        'q=ada&q=other',
        'q=ada&limit=1junk',
        'q=ada&limit=1.5',
        'q=ada&limit=10.5',
        'q=ada&limit=NaN',
        'q=ada&limit=Infinity',
        'q=ada&limit=',
        'q=ada&limit[x]=10',
        'q=ada&limit=10&limit=20',
        'q=ada&limit=101',
        'q=ada&limit[]=2',
        'q=ada&offset=1.2',
        'q=ada&offset=NaN',
        'q=ada&offset=Infinity',
        'q=ada&offset=',
        'q=ada&offset[]=0',
        'q=ada&offset=0&offset=1',
        'q=ada&offset[x]=1',
        'q=ada&limit=0',
        'q=ada&status[]=active',
        'q=ada&status=not-a-status',
        'q=ada&offset=2147483648',
        `q=${'a'.repeat(1001)}`,
        `q=${encodeURIComponent('🙂'.repeat(1001))}`,
        'q=ada&status=active%22%20OR%20tenant_id%20EXISTS',
        'q=ada&status[value]=inactive',
        'q=ada&status=active&status=inactive',
        'limit=10',
      ])('SEC-049 refuses %s before calling the engine', async (query) => {
        await request(app.getHttpServer())
          .get(`/api/v1${route}?${query}`)
          .expect(400);
        expect(search.globalSearch).not.toHaveBeenCalled();
        expect(search.searchStudents).not.toHaveBeenCalled();
        expect(engineSearch).not.toHaveBeenCalled();
        expect(engine.multiSearch).not.toHaveBeenCalled();
      });
    },
  );

  it.each(['/search', '/search/students'])(
    '%s admits a valid school-admin search through RolesGuard',
    async (route) => {
      await request(app.getHttpServer())
        .get(`/api/v1${route}?q=ada&limit=10`)
        .expect(200);
      expect(prisma.user_roles.findMany).toHaveBeenCalled();
      expect(
        search.globalSearch.mock.calls.length +
          search.searchStudents.mock.calls.length,
      ).toBe(1);
      if (route === '/search') expectGlobalEngine('ada', 10);
      else expectStudentEngine('ada', 10, 0);
    },
  );

  it.each([
    ['10', '0'],
    ['10.0', '0.0'],
    ['1e1', '0e0'],
  ])(
    'B1 student search preserves integral numeric wire forms limit=%s&offset=%s',
    async (limit, offset) => {
      await request(app.getHttpServer())
        .get(`/api/v1/search/students?q=ada&limit=${limit}&offset=${offset}`)
        .expect(200);
      expect(search.searchStudents).toHaveBeenCalledWith(
        '11111111-1111-4111-8111-111111111111',
        expect.objectContaining({
          organizationIds: ['22222222-2222-4222-8222-222222222222'],
        }),
        'ada',
        { status: undefined, limit: 10, offset: 0 },
      );
      expect(search.globalSearch).not.toHaveBeenCalled();
      expectStudentEngine('ada', 10, 0);
    },
  );

  it.each(['10', '10.0', '1e1'])(
    'B1 global search preserves integral numeric wire form limit=%s',
    async (limit) => {
      await request(app.getHttpServer())
        .get(`/api/v1/search?q=ada&limit=${limit}`)
        .expect(200);
      expect(search.globalSearch).toHaveBeenCalledWith(
        '11111111-1111-4111-8111-111111111111',
        expect.objectContaining({
          organizationIds: ['22222222-2222-4222-8222-222222222222'],
        }),
        'ada',
        10,
      );
      expect(search.searchStudents).not.toHaveBeenCalled();
      expectGlobalEngine('ada', 10);
    },
  );

  it.each([
    'active',
    'inactive',
    'enrolled',
    'suspended',
    'graduated',
    'withdrawn',
    'transferred',
  ])(
    'student search admits %s and coerces integer pagination',
    async (status) => {
      await request(app.getHttpServer())
        .get(
          `/api/v1/search/students?q=ada&status=${status}&limit=100&offset=0`,
        )
        .expect(200);
      expect(search.searchStudents).toHaveBeenCalledWith(
        '11111111-1111-4111-8111-111111111111',
        expect.objectContaining({
          organizationIds: ['22222222-2222-4222-8222-222222222222'],
        }),
        'ada',
        { status, limit: 100, offset: 0 },
      );
      expectStudentEngine('ada', 100, 0, status);
    },
  );

  describe.each(['/search', '/search/students'])(
    '%s real-service defaults and Unicode',
    (route) => {
      it.each(['ada', 'Élodie 李 محمد', '🙂'.repeat(1000)])(
        'preserves a %s query and the route-specific default limit',
        async (query) => {
          const response = await request(app.getHttpServer())
            .get(`/api/v1${route}?q=${encodeURIComponent(query)}`)
            .expect(200);
          expect(response.body.query).toBe(query);
          if (route === '/search') {
            expectGlobalEngine(query, 10);
            for (const index of ['students', 'staff', 'documents']) {
              expect(response.body.results[index].hits).toEqual([scopedHit]);
            }
          } else {
            expectStudentEngine(query, 20, 0);
            expect(response.body.hits).toEqual([scopedHit]);
          }
        },
      );
    },
  );

  it.each(['school_admin', 'parent'])(
    'GET /students/%%00 refuses before database lookup for %s',
    async (role) => {
      prisma.user_roles.findMany.mockResolvedValueOnce([
        {
          role,
          tenant_id: '11111111-1111-4111-8111-111111111111',
          organization_id: '22222222-2222-4222-8222-222222222222',
        },
      ]);
      await request(app.getHttpServer())
        .get('/api/v1/students/%00')
        .expect(400);
      expect(studentLookup).not.toHaveBeenCalled();
      expect(students.findOne).not.toHaveBeenCalled();
    },
  );

  it.each(['/enrollments/%00', '/enrollments/class/%00'])(
    'SEC-049 sibling %s refuses before school-resource queries',
    async (route) => {
      await request(app.getHttpServer()).get(`/api/v1${route}`).expect(400);
      expect(prisma.student_enrollments.findFirst).not.toHaveBeenCalled();
      expect(prisma.class_sections.findFirst).not.toHaveBeenCalled();
      expect(enrollments.findOne).not.toHaveBeenCalled();
      expect(enrollments.findByClass).not.toHaveBeenCalled();
    },
  );
});
