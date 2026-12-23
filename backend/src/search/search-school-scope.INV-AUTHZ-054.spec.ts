import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { AbuseBudgetGuard } from '../common/abuse-budget/abuse-budget.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  SearchController,
  type AuthenticatedRequest,
} from './search.controller';
import { SearchService } from './search.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

// INV-AUTHZ-054: search is school-scoped in the engine query AND on the rows returned.

type Doc = Record<string, unknown>;
const T1 = '11111111-1111-4111-8111-111111111111';
const T2 = '22222222-2222-4222-8222-222222222222';
const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const C = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

const docs = (kind: string): Doc[] => [
  { id: `${kind}-a`, tenant_id: T1, organization_id: A, first_name: 'Ada' },
  { id: `${kind}-b`, tenant_id: T1, organization_id: B, first_name: 'Ada' },
  { id: `${kind}-c`, tenant_id: T2, organization_id: C, first_name: 'Ada' },
  { id: `${kind}-legacy`, tenant_id: T1, first_name: 'Ada' },
];

/** Minimal evaluator for the filter grammar the service emits: `f = "v"` and `f IN ["v",..]`, joined by AND. */
function matches(doc: Doc, filter: string | undefined): boolean {
  if (!filter) return true;
  return filter.split(' AND ').every((clause) => {
    const eq = /^(\w+) = "(.*)"$/.exec(clause);
    if (eq) return doc[eq[1]] === eq[2];
    const inn = /^(\w+) IN \[(.*)\]$/.exec(clause);
    if (inn) {
      const values =
        inn[2] === '' ? [] : (JSON.parse(`[${inn[2]}]`) as string[]);
      return values.includes(doc[inn[1]] as string);
    }
    throw new Error(`unparseable filter clause: ${clause}`);
  });
}

const sent: Array<{ index: string; filter?: string }> = [];
let leakyEngine = false; // true: the engine ignores the filter (a bug or stale settings)

const run = (index: string, filter?: string) => {
  sent.push({ index, filter });
  const hits = docs(index).filter((d) => leakyEngine || matches(d, filter));
  return {
    hits,
    query: '',
    processingTimeMs: 1,
    limit: 20,
    offset: 0,
    estimatedTotalHits: hits.length,
  };
};

const fakeClient = {
  index: (uid: string) => ({
    search: async (_q: string, o: { filter?: string }) => run(uid, o.filter),
  }),
  multiSearch: async (r: {
    queries: Array<{ indexUid: string; filter?: string }>;
  }) => ({
    results: r.queries.map((q) => run(q.indexUid, q.filter)),
  }),
};

jest.mock('meilisearch', () => ({ MeiliSearch: jest.fn(() => fakeClient) }));
jest.mock('./search-index-bootstrap.helper', () => ({
  initializeSearchIndexes: jest.fn(),
}));

const PRINCIPAL_A: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [A],
};
const TENANT_ADMIN: ActorOrganizationScope = {
  tenantWide: true,
  organizationIds: [],
};
const NO_SCHOOL: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [],
};

const req = (
  tenant_id: string,
  organizationScope?: ActorOrganizationScope,
): AuthenticatedRequest =>
  Object.assign(new Request('http://localhost/'), {
    user: { sub: 'u', tenant_id },
    organizationScope,
  });
const ids = (hits: Doc[]) => hits.map((h) => h.id);

describe('INV-AUTHZ-054 search school scope', () => {
  let controller: SearchController;
  beforeEach(async () => {
    sent.length = 0;
    leakyEngine = false;
    const mod = await Test.createTestingModule({
      controllers: [SearchController],
      providers: [
        SearchService,
        {
          provide: ConfigService,
          useValue: {
            get: (_k: string, d?: string) =>
              ({
                MEILISEARCH_HOST: 'https://search.example.test',
                MEILISEARCH_API_KEY: 'test-key',
              })[_k] ?? d,
          },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(AbuseBudgetGuard)
      .useValue({ canActivate: () => true })
      .compile();
    await mod.init();
    controller = mod.get(SearchController);
  });

  describe.each([false, true])('engine ignores the filter = %s', (leaky) => {
    beforeEach(() => {
      leakyEngine = leaky;
    });

    it('student search: school-A principal sees A only, never school B or legacy unfiled rows', async () => {
      const r = await controller.searchStudents(req(T1, PRINCIPAL_A), {
        q: 'Ada',
      });
      expect(ids(r.hits)).toEqual(['students-a']);
    });

    it('global search: school-A principal sees A only in students, staff and documents', async () => {
      const r = await controller.globalSearch(req(T1, PRINCIPAL_A), {
        q: 'Ada',
      });
      expect(ids(r.results.students.hits)).toEqual(['students-a']);
      expect(ids(r.results.staff.hits)).toEqual(['staff-a']);
      expect(ids(r.results.documents.hits)).toEqual(['documents-a']);
    });

    it('tenant-B principal never receives tenant-A rows', async () => {
      const r = await controller.searchStudents(
        req(T2, { tenantWide: false, organizationIds: [C] }),
        { q: 'Ada' },
      );
      expect(ids(r.hits)).toEqual(['students-c']);
      const wide = await controller.searchStudents(req(T2, TENANT_ADMIN), {
        q: 'Ada',
      });
      expect(ids(wide.hits)).toEqual(['students-c']);
    });

    it('a principal with no school sees nothing', async () => {
      const r = await controller.searchStudents(req(T1, NO_SCHOOL), {
        q: 'Ada',
      });
      expect(r.hits).toEqual([]);
      const g = await controller.globalSearch(req(T1, NO_SCHOOL), { q: 'Ada' });
      expect(g.results.students.hits).toEqual([]);
    });

    it('tenant-wide principal sees every school of own tenant (and unfiled legacy rows), not tenant B', async () => {
      const r = await controller.searchStudents(req(T1, TENANT_ADMIN), {
        q: 'Ada',
      });
      expect(ids(r.hits)).toEqual([
        'students-a',
        'students-b',
        'students-legacy',
      ]);
    });
  });

  it('the school predicate is sent to the engine (query), not only applied afterwards', async () => {
    await controller.searchStudents(req(T1, PRINCIPAL_A), {
      q: 'Ada',
      status: 'active',
    });
    await controller.globalSearch(req(T1, PRINCIPAL_A), { q: 'Ada' });
    expect(sent).toHaveLength(4);
    for (const s of sent) {
      expect(s.filter).toContain(`organization_id IN ["${A}"]`);
      expect(s.filter).toContain(`tenant_id = "${T1}"`);
    }
  });

  it('a tenant-wide principal sends no school clause', async () => {
    await controller.searchStudents(req(T1, TENANT_ADMIN), { q: 'Ada' });
    expect(sent[0].filter).toBe(`tenant_id = "${T1}"`);
  });

  it('a principal with no school never reaches the engine', async () => {
    await controller.searchStudents(req(T1, NO_SCHOOL), { q: 'Ada' });
    await controller.globalSearch(req(T1, NO_SCHOOL), { q: 'Ada' });
    expect(sent).toEqual([]);
  });

  it('a request carrying no resolved scope is treated as no authority', async () => {
    const r = await controller.searchStudents(req(T1), { q: 'Ada' });
    expect(r.hits).toEqual([]);
    expect(sent).toEqual([]);
  });
});
