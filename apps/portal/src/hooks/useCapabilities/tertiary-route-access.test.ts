/**
 * Feature 41 FR-010 (BP-UX-WORKFLOW-SURFACE-001): tertiary/TVET prototype screens "MUST stay unavailable at every
 * authoritative boundary (UI, API, jobs) and MUST NOT be enabled by navigation or by a generic role label".
 * Presentation only: the backend authorizes every call. The generic school administrator labels (`admin`,
 * `school_admin`) own no tertiary screen; the tertiary institution labels keep theirs.
 * Staging evidence: docs/evidence/staging-journeys-20261127-run4.md (full-tertiary-tvet, the generic label opened
 * /tertiary/graduation).
 */
import { describe, expect, it } from 'vitest';
import { capabilityOwnersForRoute } from './capability-route-policy';

const TERTIARY_SCREENS = ['/tertiary/graduation', '/tertiary/catalogue', '/tertiary/offerings/publish'];
const GENERIC_SCHOOL_ADMIN_LABELS = ['admin', 'school_admin'];

describe('tertiary route access (feature 41 FR-010)', () => {
  it('BP-UX-WORKFLOW-SURFACE-001: no generic school administrator label opens a tertiary graduation, catalogue or offering publication screen', () => {
    for (const path of TERTIARY_SCREENS) {
      for (const label of GENERIC_SCHOOL_ADMIN_LABELS) {
        expect(capabilityOwnersForRoute(path), `${label} must not own ${path}`).not.toContain(label);
      }
    }
  });

  it('the tertiary registrar label keeps the tertiary screens it already had', () => {
    for (const path of TERTIARY_SCREENS) {
      expect(capabilityOwnersForRoute(path)).toContain('registrar');
    }
  });
});
