import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { SearchController } from './search.controller';
import { SearchService } from './search.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AbuseBudgetGuard } from '../common/abuse-budget/abuse-budget.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

describe('SearchController', () => {
  let controller: SearchController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SearchController],
      providers: [{ provide: SearchService, useValue: {} }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(AbuseBudgetGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<SearchController>(SearchController);
  });

  describe('endpoint methods', () => {
    it('rejects a non-UUID tenant context (SEC-2 filter-injection guard)', async () => {
      const req = Object.assign(new Request('http://localhost'), {
        user: { sub: 'u1', tenant_id: "x' OR 1=1" },
      });
      await expect(controller.globalSearch(req, { q: 'john' })).rejects.toThrow(
        'Invalid tenant context',
      );
    });

    const mockSvc = {
      multiSearch: jest.fn().mockResolvedValue([[], [], []]),
      globalSearch: jest.fn().mockImplementation(async (_t, _s, query) => ({
        query,
        results: { students: [], staff: [], documents: [] },
      })),
      searchStudents: jest.fn().mockResolvedValue([]),
      getStats: jest.fn().mockResolvedValue({ totalSearches: 100 }),
      healthCheck: jest.fn().mockResolvedValue(true),
      INDEXES: { STUDENTS: 'students', STAFF: 'staff', DOCUMENTS: 'documents' },
    };
    let ctrl;
    beforeEach(async () => {
      const mod = await Test.createTestingModule({
        controllers: [SearchController],
        providers: [{ provide: SearchService, useValue: mockSvc }],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(AbuseBudgetGuard)
        .useValue({ canActivate: () => true })
        .compile();
      ctrl = mod.get(SearchController);
    });

    it('globalSearch returns structured results', async () => {
      const req = {
        user: { sub: 'u1', tenant_id: '11111111-2222-4333-8444-555555555555' },
      };
      const result = await ctrl.globalSearch(req, { q: 'test', limit: 5 });
      expect(result.query).toBe('test');
      expect(result.results).toHaveProperty('students');
    });

    it('searchStudents delegates to service', async () => {
      const req = {
        user: { sub: 'u1', tenant_id: '11111111-2222-4333-8444-555555555555' },
      };
      await ctrl.searchStudents(req, {
        q: 'john',
        status: 'active',
        limit: 10,
        offset: 0,
      });
      expect(mockSvc.searchStudents).toHaveBeenCalledWith(
        '11111111-2222-4333-8444-555555555555',
        { tenantWide: false, organizationIds: [] },
        'john',
        expect.any(Object),
      );
    });

    it('getStats returns stats', async () => {
      expect(await ctrl.getStats()).toEqual({ totalSearches: 100 });
    });

    it('denies database-wide search stats to everyone, operator included (FR-002)', () => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        SearchController.prototype.getStats,
      );
      expect(roles).toEqual([]);
      expect(roles).not.toContain(UserRole.PLATFORM_ADMIN);
      expect(roles).not.toContain(UserRole.ADMIN);
    });

    it('health returns ok when healthy', async () => {
      expect(await ctrl.health()).toEqual({ status: 'ok' });
    });

    it('health returns error when unhealthy', async () => {
      mockSvc.healthCheck.mockResolvedValueOnce(false);
      expect(await ctrl.health()).toEqual({ status: 'error' });
    });
  });

  // ========== BRANCH COVERAGE: CORRECT MOCKS ==========

  describe('branch coverage with working mocks', () => {
    const branchSvc = {
      globalSearch: jest.fn().mockResolvedValue({ results: {} }),
      multiSearch: jest.fn().mockResolvedValue([[], [], []]),
      searchStudents: jest.fn().mockResolvedValue([]),
      getStats: jest.fn().mockResolvedValue({}),
      healthCheck: jest.fn().mockResolvedValue(true),
      INDEXES: { STUDENTS: 'students', STAFF: 'staff', DOCUMENTS: 'documents' },
    };
    let branchCtrl: SearchController;

    beforeEach(async () => {
      const mod = await Test.createTestingModule({
        controllers: [SearchController],
        providers: [{ provide: SearchService, useValue: branchSvc }],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(AbuseBudgetGuard)
        .useValue({ canActivate: () => true })
        .compile();
      branchCtrl = mod.get(SearchController);
      branchSvc.globalSearch.mockClear();
      branchSvc.searchStudents.mockClear();
    });

    const TENANT = '11111111-2222-4333-8444-555555555555';
    const asReq = (user: { sub: string; tenant_id?: string }) =>
      Object.assign(new Request('http://localhost'), { user });
    // No organizationScope on the request: the role scope fails closed.
    const noSchools = { tenantWide: false, organizationIds: [] };

    it('globalSearch keeps an explicit limit=0 and binds the JWT tenant and a closed scope', async () => {
      await branchCtrl.globalSearch(asReq({ sub: 'u1', tenant_id: TENANT }), {
        q: 'test',
        limit: 0,
      });
      expect(branchSvc.globalSearch).toHaveBeenCalledWith(
        TENANT,
        noSchools,
        'test',
        0,
      );
    });

    it('globalSearch defaults an absent limit to 10', async () => {
      await branchCtrl.globalSearch(asReq({ sub: 'u1', tenant_id: TENANT }), {
        q: 'test',
      });
      expect(branchSvc.globalSearch).toHaveBeenCalledWith(
        TENANT,
        noSchools,
        'test',
        10,
      );
    });

    it('searchStudents forwards status, limit and offset under the JWT tenant', async () => {
      await branchCtrl.searchStudents(asReq({ sub: 'u1', tenant_id: TENANT }), {
        q: 'john',
        status: 'active',
        limit: 10,
        offset: 5,
      });
      expect(branchSvc.searchStudents).toHaveBeenCalledWith(
        TENANT,
        noSchools,
        'john',
        { status: 'active', limit: 10, offset: 5 },
      );
    });

    it('searchStudents leaves absent paging to the service', async () => {
      await branchCtrl.searchStudents(asReq({ sub: 'u1', tenant_id: TENANT }), {
        q: 'john',
      });
      expect(branchSvc.searchStudents).toHaveBeenCalledWith(
        TENANT,
        noSchools,
        'john',
        { status: undefined, limit: undefined, offset: undefined },
      );
    });

    it('searchStudents with no tenant claim is 400 Invalid tenant context and never searches', async () => {
      await expect(
        branchCtrl.searchStudents(asReq({ sub: 'u1' }), {
          q: 'john',
          limit: 10,
        }),
      ).rejects.toThrow(new BadRequestException('Invalid tenant context'));
      expect(branchSvc.searchStudents).not.toHaveBeenCalled();
    });
  });
});
