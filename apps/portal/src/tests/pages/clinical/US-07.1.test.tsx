/**
 * US-07.1 Separate encounter, medication and emergency authority
 * (BP-CLINICAL-CARE-BOUNDARY-AC-001), portal side:
 * - order and administration are separate screens and separate requests;
 * - wrong-patient and duplicate-dose refusals are typed by code;
 * - FR-009: while no profile admits a clinical operation the clinical routes
 *   are absent (deny by default) and no navigation entry exists.
 */
import { describe, expect, it, vi } from 'vitest';
import type { RouteObject } from 'react-router-dom';

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/components/ProtectedRoute', () => ({ ProtectedRoute: () => null }));

import {
  CLINICAL_RELEASE_OPERATIONS,
  isClinicalOperationAdmitted,
  isClinicalSurfaceAdmitted,
} from '@/lib/clinical/clinical-release-gate';
import { clinicalRouteChildren, nurseRoutes } from '@/routes/nurse.routes';
import { clinicalActionRoutes } from '@/routes/clinical-actions.routes';
import { CLINICAL_ROUTE_SEGMENTS, clinicalPaths } from '@/lib/clinical/clinical-paths';
import { toClinicalError, ADMINISTRATION_REFUSAL_KINDS } from '@/lib/clinical/clinical-errors';
import * as clinicalApi from '@/lib/clinical/clinical-api';

function allPaths(routes: RouteObject[], prefix = ''): string[] {
  return routes.flatMap((route) => {
    const path = route.path ? `${prefix}/${route.path}`.replace(/\/+/g, '/') : prefix;
    return [path, ...allPaths(route.children ?? [], path)];
  });
}

const apiError = (status: number, code: string) => ({
  response: { status, data: { success: false, data: null, error: { code, message: 'x' } } },
});

describe('US-07.1 release gate (FR-009)', () => {
  it('admits no clinical operation by default', () => {
    expect(CLINICAL_RELEASE_OPERATIONS.length).toBeGreaterThan(0);
    for (const operation of CLINICAL_RELEASE_OPERATIONS) {
      expect(isClinicalOperationAdmitted(operation)).toBe(false);
    }
    expect(isClinicalSurfaceAdmitted()).toBe(false);
  });

  it('mounts no clinical route while the gate is closed', () => {
    expect(clinicalRouteChildren(false)).toEqual([]);
    const mounted = allPaths(nurseRoutes);
    expect(mounted.some((path) => path.includes('/clinical'))).toBe(false);
    // The legacy pages are untouched by this feature.
    expect(mounted).toContain('/nurse/visits');
  });

  it('places encounters, orders, administrations and the action routes behind the same gate', () => {
    const gated = allPaths(clinicalRouteChildren(true));
    expect(Object.values(CLINICAL_ROUTE_SEGMENTS).length).toBeGreaterThan(0);
    for (const segment of Object.values(CLINICAL_ROUTE_SEGMENTS)) {
      expect(gated).toContain(`/${segment}`);
    }
    expect(clinicalActionRoutes.length).toBeGreaterThan(0);
    for (const action of clinicalActionRoutes) {
      expect(gated).toContain(`/${action.path}`);
    }
  });
});

describe('US-07.1 order and administration are distinct records', () => {
  it('uses separate screens and separate endpoints for order and administration', () => {
    expect(clinicalPaths.medicationOrderNew()).not.toBe(
      clinicalPaths.medicationAdministration('33333333-3333-4333-8333-333333333333'),
    );
    expect(CLINICAL_ROUTE_SEGMENTS.medicationOrderNew).not.toContain('administrations');
    expect(CLINICAL_ROUTE_SEGMENTS.medicationAdministration).toContain('administrations');
    expect(typeof clinicalApi.recordClinicalMedicationOrder).toBe('function');
    expect(typeof clinicalApi.recordClinicalAdministration).toBe('function');
    expect(clinicalApi.recordClinicalMedicationOrder).not.toBe(clinicalApi.recordClinicalAdministration);
  });

  it('classifies wrong-patient and duplicate-dose refusals by code, not by status', () => {
    expect(toClinicalError(apiError(422, 'CLINICAL.WRONG_LEARNER')).kind).toBe('wrong_learner');
    expect(toClinicalError(apiError(409, 'CLINICAL.DUPLICATE_DOSE')).kind).toBe('duplicate_dose');
    // The same status with another code is not a wrong-patient refusal.
    expect(toClinicalError(apiError(422, 'CLINICAL.CHECK.MISSING')).kind).toBe('check_missing');
    expect(toClinicalError(apiError(409, 'CONFLICT')).kind).not.toBe('duplicate_dose');
    expect(ADMINISTRATION_REFUSAL_KINDS).toEqual(
      expect.arrayContaining(['wrong_learner', 'duplicate_dose', 'order_version_stale', 'check_missing']),
    );
  });

  it('treats a sent request with no response as not confirmed, never as failed', () => {
    const error = toClinicalError({ request: {}, message: 'Network Error' });
    expect(error.kind).toBe('not_confirmed');
    expect(error.message).toMatch(/will not be recorded twice/i);
  });

  it('treats both release-disabled responses as not available', () => {
    expect(toClinicalError(apiError(503, 'RELEASE_AUTHORITY_UNAVAILABLE')).kind).toBe('not_available');
    expect(toClinicalError(apiError(404, 'RELEASE.OPERATION.DISABLED')).kind).toBe('not_available');
    expect(toClinicalError(apiError(404, 'NOT_FOUND')).kind).toBe('not_found');
  });
});
