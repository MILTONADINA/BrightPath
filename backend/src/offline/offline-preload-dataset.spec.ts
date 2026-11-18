import { OfflinePreloadService } from './offline-preload.service';
import { describePreloadDataset } from './offline-preload-dataset.helper';
import type { OfflineRecoveryIssuance } from './offline-recovery-issuance.helper';
// Feature 28 FR-001: the preload asserts the profile admission for
// `offline.preload` before any domain read. These cases test the dataset and
// journey layers, so they run under an admitting profile double; the admission
// itself is proven against the real policy in offline-preload.service.spec.ts.
const ADMITTED_STAMP = { profile_id: 'FIXTURE_PROFILE', profile_generation: 1 };
function admittingIssuance(): OfflineRecoveryIssuance {
  return {
    admit: jest.fn().mockResolvedValue({
      operation: 'offline.preload',
      stamp: ADMITTED_STAMP,
      keys: [],
      organizationIds: ['school-a'],
    }),
    filterOperations: jest.fn().mockReturnValue(['offline.preload']),
    isCurrent: jest.fn().mockReturnValue(true),
    assertCurrent: jest.fn(),
  };
}


// FR-029: GET /offline/preload is refused by the release-profile gate before any
// read (see offline-fr029-unlisted-preload-refusal.spec.ts). These cases keep
// the gated legacy bundle logic covered, so the gate is opened here only.
jest.mock('./offline-preload-profile-gate.helper', () => ({
  assertOfflinePreloadBundleListed: jest.fn(),
}));

const OBSERVED = new Date('2026-11-10T08:00:00.000Z');

describe('FR-001 named preload dataset descriptor', () => {
  describe('describePreloadDataset (pure rules)', () => {
    it('labels a complete, scoped, expiring dataset AVAILABLE with its expiry', () => {
      const d = describePreloadDataset({
        scoped: true,
        observedAt: OBSERVED,
        truncated: [],
        maxAgeHours: 12,
      });
      expect(d.status).toBe('AVAILABLE');
      expect(d.completeness).toBe('COMPLETE');
      expect(d.reasons).toEqual([]);
      expect(d.observed_at).toEqual(OBSERVED);
      expect(d.expires_at).toEqual(new Date('2026-11-10T20:00:00.000Z'));
      expect(d.schema_version).toBe(1);
      expect(d.page_count).toBe(1);
    });

    it('never labels a truncated set complete: PARTIAL and UNAVAILABLE', () => {
      const d = describePreloadDataset({
        scoped: true,
        observedAt: OBSERVED,
        truncated: ['students'],
        maxAgeHours: 12,
      });
      expect(d.completeness).toBe('PARTIAL');
      expect(d.status).toBe('UNAVAILABLE');
      expect(d.reasons).toEqual(['CAPACITY_CAP_REACHED']);
      expect(d.truncated_collections).toEqual(['students']);
    });

    it('labels an unscoped (first-run / no tenant) dataset NONE and UNAVAILABLE', () => {
      const d = describePreloadDataset({
        scoped: false,
        observedAt: OBSERVED,
        truncated: [],
        maxAgeHours: 12,
      });
      expect(d.completeness).toBe('NONE');
      expect(d.status).toBe('UNAVAILABLE');
      expect(d.reasons).toEqual(['NO_AUTHORIZED_SCOPE']);
      expect(d.expires_at).toBeNull();
    });

    it('refuses currency while the expiry policy is undecided (no invented default)', () => {
      const d = describePreloadDataset({
        scoped: true,
        observedAt: OBSERVED,
        truncated: [],
        maxAgeHours: null,
      });
      expect(d.status).toBe('UNAVAILABLE');
      expect(d.reasons).toEqual(['EXPIRY_POLICY_UNSET']);
      expect(d.expires_at).toBeNull();
    });
  });

  describe('wired through OfflinePreloadService.preload', () => {
    let prisma: Record<string, any>;
    let service: OfflinePreloadService;

    beforeEach(() => {
      prisma = {
        profiles: {
          findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
        },
        user_roles: {
          findMany: jest
            .fn()
            .mockResolvedValue([
              { role: 'teacher', organization_id: 'school-a' },
            ]),
        },
        students: { findMany: jest.fn().mockResolvedValue([]) },
        classes: { findMany: jest.fn().mockResolvedValue([]) },
        subjects: { findMany: jest.fn().mockResolvedValue([]) },
        attendance_entries: { findMany: jest.fn().mockResolvedValue([]) },
        messages: { findMany: jest.fn().mockResolvedValue([]) },
      };
      service = new OfflinePreloadService(prisma as never, admittingIssuance());
    });

    it('answers UNAVAILABLE with the expiry-policy reason until the owner sets an expiry', async () => {
      const out = await service.preload('user-1');
      expect(out.dataset.dataset_id).toBe('staff_offline_preload');
      expect(out.dataset.status).toBe('UNAVAILABLE');
      expect(out.dataset.reasons).toEqual(['EXPIRY_POLICY_UNSET']);
      // Never COMPLETE while any reason is present (FR-001, US-57.1).
      expect(out.dataset.completeness).toBe('PARTIAL');
    });

    it('marks a collection that hits its cap PARTIAL, not complete', async () => {
      prisma.students.findMany.mockResolvedValue(
        Array.from({ length: 1000 }, (_, i) => ({ id: `s${i}` })),
      );
      const out = await service.preload('user-1');
      expect(out.dataset.completeness).toBe('PARTIAL');
      expect(out.dataset.truncated_collections).toEqual(['students']);
      expect(out.dataset.reasons).toContain('CAPACITY_CAP_REACHED');
      expect(out.dataset.status).toBe('UNAVAILABLE');
    });

    it('labels a caller with no tenant NONE/UNAVAILABLE through the same path', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      const out = await service.preload('user-1');
      expect(out.dataset.completeness).toBe('NONE');
      expect(out.dataset.reasons).toContain('NO_AUTHORIZED_SCOPE');
      expect(out.dataset.status).toBe('UNAVAILABLE');
      expect(prisma.students.findMany).not.toHaveBeenCalled();
    });
  });
});
