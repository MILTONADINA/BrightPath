import {
  callerMayEvaluateOthers,
  evaluatePermissionCheck,
} from './permission-check.policy';
import {
  evaluateJourneyAdmission,
  evaluateMissingInventory,
  securityLifecycleState,
} from '../common/graph-security-principal-threat-policy-helper';

/**
 * INV-SEC-003 — every branch of an authorization decision needs a test that
 * observes its ALLOW, not only its deny.
 *
 * The librarian branch had none: no spec passed a role list containing
 * 'librarian', so every library outcome any test observed was a denial and
 * renaming LIBRARY_ROLES (or dropping a LIBRARIAN_GRANTS key) would silently
 * turn the library create/update/delete UI read-only tenant-wide — POST
 * /auth/permissions/check is the portal's client-side preflight, so a denial
 * here means the button throws locally and the request is never sent.
 */
describe('evaluatePermissionCheck', () => {
  describe('librarian (resource-scoped grants)', () => {
    it.each([
      ['read', 'library_books'],
      ['create', 'library_books'],
      ['update', 'library_books'],
      ['delete', 'library_books'],
      ['read', 'library_borrowings'],
      ['create', 'library_borrowings'],
      ['update', 'library_borrowings'],
    ])('ALLOWS a librarian to %s %s', (action, entityType) => {
      expect(
        evaluatePermissionCheck(['librarian'], { action, entityType }),
      ).toBe(true);
    });

    it('denies an action the library controllers do not admit (delete borrowings)', () => {
      expect(
        evaluatePermissionCheck(['librarian'], {
          action: 'delete',
          entityType: 'library_borrowings',
        }),
      ).toBe(false);
    });

    it('matches the entityType EXACTLY — a neighbouring name never inherits', () => {
      expect(
        evaluatePermissionCheck(['librarian'], {
          action: 'create',
          entityType: 'library_books_import',
        }),
      ).toBe(false);
    });

    it('fails closed with no entityType', () => {
      expect(evaluatePermissionCheck(['librarian'], { action: 'create' })).toBe(
        false,
      );
    });

    it('does not spill the grant onto an unrelated resource', () => {
      expect(
        evaluatePermissionCheck(['librarian'], {
          action: 'create',
          entityType: 'grades',
        }),
      ).toBe(false);
    });

    it('grants the librarian nothing outside the library when multi-roled only as librarian', () => {
      expect(
        evaluatePermissionCheck(['librarian', 'parent'], {
          action: 'delete',
          entityType: 'students',
        }),
      ).toBe(false);
    });
  });

  describe('other branches (kept in step with the controller @Roles allowlists)', () => {
    it.each(['platform_admin', 'super_admin', 'admin', 'owner', 'principal'])(
      '%s is allowed everything',
      (role) => {
        expect(
          evaluatePermissionCheck([role], {
            action: 'delete',
            entityType: 'anything_at_all',
          }),
        ).toBe(true);
      },
    );

    it('teacher/hod may act on grades, attendance and assessments', () => {
      expect(
        evaluatePermissionCheck(['teacher'], {
          action: 'create',
          entityType: 'grades',
        }),
      ).toBe(true);
      expect(
        evaluatePermissionCheck(['hod'], {
          action: 'update',
          entityType: 'attendance',
        }),
      ).toBe(true);
    });

    it('normalizes aliases and expands strict role implications', () => {
      expect(
        evaluatePermissionCheck(['SCHOOL_ADMIN'], {
          action: 'delete',
          entityType: 'anything_at_all',
        }),
      ).toBe(true);
      expect(
        evaluatePermissionCheck(['class_teacher'], {
          action: 'create',
          entityType: 'grades',
        }),
      ).toBe(true);
    });

    it.each(['teacher', 'hod', 'class_teacher'])(
      'allows the supported %s AI message-drafting preflight',
      (role) => {
        expect(
          evaluatePermissionCheck([role], {
            action: 'create',
            entityType: 'ai_messages',
          }),
        ).toBe(true);
      },
    );

    it('keeps AI drafting exact: no delete and no neighboring AI resource', () => {
      expect(
        evaluatePermissionCheck(['teacher'], {
          action: 'delete',
          entityType: 'ai_messages',
        }),
      ).toBe(false);
      expect(
        evaluatePermissionCheck(['teacher'], {
          action: 'create',
          entityType: 'ai_homework',
        }),
      ).toBe(false);
    });

    it.each([
      ['bursar', 'create', 'payment_reminder'],
      ['finance', 'create', 'invoices'],
      ['finance_officer', 'update', 'fee_structures'],
      ['parent', 'create', 'payments'],
      ['student', 'create', 'payments'],
      ['nurse', 'create', 'clinic_visits'],
      ['lab_technician', 'create', 'lab_maintenance'],
      ['technician', 'update', 'lab_equipment'],
    ])(
      'allows the production %s workflow: %s %s',
      (role, action, entityType) => {
        expect(evaluatePermissionCheck([role], { action, entityType })).toBe(
          true,
        );
      },
    );

    it('allows org_admin school-management preflights without granting unrelated resources', () => {
      expect(
        evaluatePermissionCheck(['org_admin'], {
          action: 'create',
          entityType: 'school',
        }),
      ).toBe(true);
      expect(
        evaluatePermissionCheck(['org_admin'], {
          action: 'update',
          entityType: 'school',
        }),
      ).toBe(true);
      expect(
        evaluatePermissionCheck(['org_admin'], {
          action: 'delete',
          entityType: 'students',
        }),
      ).toBe(false);
    });

    it('keeps specialist grants resource- and action-specific', () => {
      expect(
        evaluatePermissionCheck(['nurse'], {
          action: 'delete',
          entityType: 'clinic_visits',
        }),
      ).toBe(false);
      expect(
        evaluatePermissionCheck(['parent'], {
          action: 'update',
          entityType: 'payments',
        }),
      ).toBe(false);
      expect(
        evaluatePermissionCheck(['lab_technician'], {
          action: 'create',
          entityType: 'grades',
        }),
      ).toBe(false);
    });

    it.each(['deputy_academics', 'director_of_studies'])(
      'allows %s exact grade/report preflights without blanket admin authority',
      (role) => {
        expect(
          evaluatePermissionCheck([role], {
            action: 'update',
            entityType: 'grades',
          }),
        ).toBe(true);
        expect(
          evaluatePermissionCheck([role], {
            action: 'create',
            entityType: 'report_cards',
          }),
        ).toBe(true);
        expect(
          evaluatePermissionCheck([role], {
            action: 'delete',
            entityType: 'students',
          }),
        ).toBe(false);
      },
    );

    it('teacher may not delete, and may not touch an unrelated resource', () => {
      expect(
        evaluatePermissionCheck(['teacher'], {
          action: 'delete',
          entityType: 'grades',
        }),
      ).toBe(false);
      expect(
        evaluatePermissionCheck(['teacher'], {
          action: 'create',
          entityType: 'invoices',
        }),
      ).toBe(false);
    });

    it('warden/matron may run the boarding-allocation workflow', () => {
      expect(
        evaluatePermissionCheck(['warden'], {
          action: 'create',
          entityType: 'boarding_allocation',
        }),
      ).toBe(true);
      expect(
        evaluatePermissionCheck(['matron'], {
          action: 'update',
          entityType: 'boarding_allocation',
        }),
      ).toBe(true);
      expect(
        evaluatePermissionCheck(['warden'], {
          action: 'create',
          entityType: 'grades',
        }),
      ).toBe(false);
    });

    it('an unknown role is denied (fail closed)', () => {
      expect(
        evaluatePermissionCheck(['gardener'], {
          action: 'read',
          entityType: 'library_books',
        }),
      ).toBe(false);
      expect(evaluatePermissionCheck([], { action: 'read' })).toBe(false);
    });
  });
});

describe('callerMayEvaluateOthers', () => {
  it('is limited to the blanket-admin roles', () => {
    expect(callerMayEvaluateOthers(['admin'])).toBe(true);
    expect(callerMayEvaluateOthers(['librarian'])).toBe(false);
    expect(callerMayEvaluateOthers(['teacher'])).toBe(false);
  });
});

/**
 * Feature 82 D3 anchors (BP-BLUEPRINT-0416-AC-001 / 0417-AC-001). The
 * permission preflight is advisory and fails closed: a document-status label
 * is not a role, and an un-inventoried health journey is refused admission
 * before any grant is consulted.
 */
describe('BPB-SECURITY-PRINCIPAL-THREAT domain', () => {
  it('BP-BLUEPRINT-0416-AC-001 Approved security draft heading without journey evidence confers nothing', () => {
    for (const label of ['approved', 'security_approved', 'APPROVED']) {
      expect(
        evaluatePermissionCheck([label], {
          action: 'create',
          entityType: 'clinic_visits',
        }),
      ).toBe(false);
      expect(callerMayEvaluateOthers([label])).toBe(false);
    }
    const lifecycle = securityLifecycleState({
      requirementId: 'BP-BLUEPRINT-0416-001',
      journeyId: 'J-CLINIC-VISIT',
      documentStatus: 'approved',
    });
    expect(lifecycle.capabilityCreated).toBe(false);
    expect(lifecycle.missing).toContain('journey_evidence');
  });

  it('BP-BLUEPRINT-0417-AC-001 Health-data journey on a shared device without an inventory is caught before admission', () => {
    const admission = evaluateMissingInventory('J-CLINIC-VISIT');
    expect(admission.admitted).toBe(false);
    expect(admission.missingThreats).toEqual(
      expect.arrayContaining(['SHARED_DEVICE_CUSTODY', 'SENSITIVE_DISCLOSURE']),
    );
    // The preflight never infers an entity: no entityType fails closed even
    // for the role that holds the specialist clinic grant.
    expect(
      evaluatePermissionCheck(['nurse'], { action: 'create' }),
    ).toBe(false);
    expect(
      evaluateJourneyAdmission({
        journeyId: 'J-CLINIC-VISIT',
        version: 1,
        assets: ['HEALTH_RECORD'],
        actors: ['nurse'],
        subjects: [{ kind: 'student', minor: true }],
        deviceContexts: ['SHARED_DEVICE'],
        threats: [],
        boundariesCrossed: ['CLIENT_TO_NESTJS'],
        capabilityOwner: null,
        reviewReceipt: null,
      }).refusals,
    ).toEqual(['MISSING_THREAT', 'NO_CAPABILITY_OWNER', 'NO_REVIEW_RECEIPT']);
  });
});
