/**
 * BPA-UX-JOURNEYS D5 acceptance anchors (features/feature-41-ux-journeys.md,
 * Test Coverage Map). Each case drives the policy helper and, where a
 * runtime path exists, the NestJS service behind it.
 */
import {
  OUTCOME_SAFE_ACTION,
  SIDE_STATES,
  appendCorrection,
  evaluateJourneyPackage,
  evaluateParticipation,
  evaluateProfileMatrix,
  evaluateTokenChange,
  implicitEnrolments,
  planRestore,
  projectNavigation,
  viewStateForList,
} from './graph-ux-journeys-policy-helper';
import { UxJourneysCapabilitiesService } from '../ux-journeys/ux-journeys-capabilities.service';
import {
  DenyAllUxOperationGrants,
  UnsignedUxReleaseCatalogue,
} from '../ux-journeys/release-catalogue.port';
import {
  CREATE_BODY,
  ORG_A,
  STAFF,
  TENANT_A,
  handoffService,
} from '../ux-journeys/testing/ux-journeys.fixtures';

const NOW = Date.UTC(2026, 10, 10, 15, 0, 0);

describe('graph-ux-journeys acceptance', () => {
  it('BP-UX-JOURNEY-PACKAGE-AC-001 An incomplete journey package cannot authorize UI implementation', () => {
    const verdict = evaluateJourneyPackage({
      journeyId: 'daily-attendance',
      authorId: 'ux-1',
      actorContext: { actor: 'teacher', profileId: 'P', evidenceIds: ['e'] },
    });
    expect(verdict).toMatchObject({
      authorizesUi: false,
      dependentUiTask: 'blocked',
    });
    expect(verdict.missing).toContain('state_family.offline');
  });

  it('BP-PROFILE-AC-MATRIX-AC-001 Missing matrix cell or blanket N/A blocks acceptance', () => {
    const verdict = evaluateProfileMatrix({
      profileId: 'FIRST_SCHOOL_PORTAL_V1',
      journeyCriteria: ['UX-JOURNEY-AC-001'],
      cells: [
        {
          criterionId: 'BP-GLOBAL-AC-001',
          applicability: 'N/A',
          reason: 'n/a',
        },
      ],
      scenarios: [],
    });
    expect(verdict.accepted).toBe(false);
    expect(verdict.failures).toEqual(
      expect.arrayContaining([
        { kind: 'blanket_na', ref: 'BP-GLOBAL-AC-001' },
        { kind: 'missing_cell', ref: 'UX-JOURNEY-AC-001' },
      ]),
    );
  });

  it('BP-UX-STATE-MODEL-AC-001 Load failure is not empty and pending is not committed', async () => {
    expect(viewStateForList({ ok: false })).toBe('error');
    const { service } = handoffService(ORG_A);
    const page = await service.list(
      { tenantId: TENANT_A, userId: STAFF },
      { organization_id: ORG_A },
    );
    // A list read always carries completeness metadata.
    expect(page.meta.complete).toBe(true);
    expect(
      viewStateForList({ ok: true, itemCount: 0, completeness: page.meta }),
    ).toBe('empty');
  });

  it('BP-UX-STATE-MODEL-AC-002 Side states render distinct safe actions', () => {
    const actions = SIDE_STATES.map((s) => OUTCOME_SAFE_ACTION[s]);
    expect(new Set(actions).size).toBe(SIDE_STATES.length);
  });

  it('BP-UX-STATUS-CORRECTION-AC-001 Durable intent survives process death and committed corrections are versioned', () => {
    const plan = planRestore(
      [
        {
          intentId: 'i',
          catalogueOperationId: 'ATTENDANCE_MARK',
          status: 'pending',
          createdAtMs: NOW - 60_000,
        },
      ],
      NOW,
    );
    expect(plan.restored[0]).toMatchObject({
      ageSeconds: 60,
      presentsAsSaved: false,
    });
    const v1 = {
      versionId: 'v1',
      aggregate: 'grade' as const,
      recordId: 'g',
      version: 1,
      priorVersionId: null,
      reason: null,
      actorId: 't',
      authority: null,
      snapshot: { score: '61' },
    };
    const result = appendCorrection([v1], {
      newVersionId: 'v2',
      actorId: 't',
      reason: 'Marking error on question 4',
      authority: 'grade.result.correct',
      actorAuthorized: true,
      snapshot: { score: '64' },
    });
    expect(result.ok && result.history.map((v) => v.version)).toEqual([1, 2]);
  });

  it('BP-UX-SURFACE-AUTHORITY-AC-001 Inventory, generated types and prototypes grant no authority', async () => {
    const svc = new UxJourneysCapabilitiesService(
      new UnsignedUxReleaseCatalogue(),
      new DenyAllUxOperationGrants(),
    );
    const projection = await svc.project(TENANT_A, STAFF, {
      surface: 'portal',
    });
    expect(projection.items).toEqual([]);
    expect(projection.reason_code).toBe('release_authority_unavailable');
  });

  it('BP-UX-WORKFLOW-SURFACE-AC-001 Only admitted workflows appear and prototypes stay disabled', () => {
    expect(
      projectNavigation({
        releaseState: 'ADMITTED',
        published: [
          { operationId: 'SETUP', surfaces: ['portal'] },
          { operationId: 'HR', surfaces: ['portal'], module: 'hr' },
          { operationId: 'LMS', surfaces: ['portal'], module: 'lms' },
          { operationId: 'HEALTH', surfaces: ['portal'], module: 'health' },
        ],
        grantedOperations: new Set(['SETUP', 'HR', 'LMS', 'HEALTH']),
        surface: 'portal',
      }),
    ).toEqual(['SETUP']);
  });

  it('BP-UX-NATIVE-TOKENS-AC-001 A shared token change keeps native semantics and credentials separate', () => {
    const verdict = evaluateTokenChange(
      {
        tokens: [
          {
            name: 'color.brand',
            category: 'color',
            values: { light: '#0b57d0' },
          },
        ],
        contrastPairs: [],
        addedDependencies: [
          { surface: 'native', name: 'flutter_inappwebview' },
        ],
        webStorageKeys: [],
        nativeStorageKeys: [],
        artifacts: [],
      },
      'canary-x',
    );
    expect(verdict.failures).toEqual([
      { kind: 'webview_dependency', ref: 'flutter_inappwebview' },
    ]);
  });

  it('BP-COMMUNITY-CAPABILITY-AC-001 Graduation or guardianship enrols nobody in a directory', () => {
    expect(
      evaluateParticipation(
        { personId: 'g', graduated: true },
        'directory',
        [],
        true,
        NOW,
      ),
    ).toEqual({ allowed: false, refusal: 'no_current_consent' });
    expect(implicitEnrolments([], [], NOW)).toEqual([]);
  });

  it('BP-MANUAL-SUPPORT-HANDOFF-AC-001 Manual support cannot bypass tenant, money or custody', async () => {
    const { service, rows, audits } = handoffService(null);
    await expect(
      service.create({ tenantId: TENANT_A, userId: STAFF }, CREATE_BODY),
    ).rejects.toMatchObject({ status: 403 });
    expect(rows).toHaveLength(0);
    expect(audits[0]).toMatchObject({ status: 'denied', resource_id: null });
    // The create body has no amount, approval or custody field to carry.
    expect(Object.keys(CREATE_BODY).sort()).toEqual([
      'intent_id',
      'minimum_data_ref',
      'organization_id',
      'subject_kind',
      'subject_ref',
    ]);
  });
});
