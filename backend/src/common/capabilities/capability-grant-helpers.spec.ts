import 'reflect-metadata';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import * as academicPublication from './academic-publication.capabilities';
import * as alumniJobs from './alumni-jobs-community.capabilities';
import * as alumniOec from './alumni-onboarding-events-contribution.capabilities';
import * as alumniOutcomes from './alumni-outcomes.capabilities';
import * as apiCohortExport from './api-cohort-export.capabilities';
import * as apiProviderObs from './api-provider-observability.capabilities';
import * as conduct from './conduct-due-process.capabilities';
import * as consentScope from './consent-scope.capabilities';
import * as domainPersistence from './domain-persistence.capabilities';
import * as durableAudit from './durable-process-audit.capabilities';
import * as durableFiles from './durable-process-files-use.capabilities';
import * as durableComms from './durable-process-release-comms.capabilities';
import * as employment from './employment.capabilities';
import * as employmentRel from './employment-relationships.capabilities';
import * as fileIssuance from './file-issuance.capabilities';
import * as institutionSetup from './institution-model-setup.capabilities';
import * as lmsAssignmentJourney from './lms-assignment-journey.capabilities';
import * as lmsAssignmentModel from './lms-assignment-model.capabilities';
import * as lmsContent from './lms-content.capabilities';
import * as lmsForum from './lms-forum.capabilities';
import * as lmsVideo from './lms-video-provider.capabilities';
import * as privacyRights from './privacy-rights.capabilities';
import * as providerDataExchange from './provider-data-exchange.capabilities';
import * as providerMoney from './provider-money-messages-identity.capabilities';
import * as recordBoundaries from './record-boundaries.capabilities';
import * as securityAudit from './security-audit.capabilities';
import * as sessionCustody from './session-custody.capabilities';
import * as tenantIsolation from './tenant-isolation.capabilities';
import * as tertiaryAdmission from './tertiary-admission-progression.capabilities';
import * as tertiaryAttendance from './tertiary-attendance.capabilities';
import * as timetable from './timetable.capabilities';
import * as webNative from './web-native-credentials.capabilities';
import * as workAndLeave from './work-and-leave.capabilities';
import * as workflowContract from './workflow-contract.capabilities';
import * as workflowJobs from './workflow-files-offline-jobs.capabilities';

const ids = (v: unknown): string[] =>
  Array.isArray(v) ? (v as string[]) : (Object.values(v as object) as string[]);
const JUNK_ROLES = ['TECHNICIAN', '*', 'ADMIN_LOOKALIKE', ''];

/**
 * Role-grant predicates share one contract: a role holds a capability exactly
 * when the grant table lists it, an empty or junk role set never holds one,
 * and an injected table is the only source of authority (no role label or
 * rank confers anything on its own).
 */
describe('injected grant tables are the only authority', () => {
  const table = { 'cap.a': ['teacher'], 'cap.empty': [] as string[] };

  it('alumni outcomes', () => {
    const fn = alumniOutcomes.rolesHoldAlumniOutcomesCapability as (
      r: string[] | undefined,
      c: string,
      g: Record<string, string[]>,
    ) => boolean;
    const g = { teacher: ['cap.a'], __proto__x: ['cap.a'] };
    expect(fn(['teacher'], 'cap.a', g)).toBe(true);
    expect(fn(['teacher'], 'cap.b', g)).toBe(false);
    expect(fn(['student'], 'cap.a', g)).toBe(false);
    expect(fn(undefined, 'cap.a', g)).toBe(false);
    expect(fn([], 'cap.a', g)).toBe(false);
    // an inherited key is not a grant
    expect(fn(['constructor'], 'cap.a', g)).toBe(false);
    expect(fn(['teacher', 'student'], 'cap.a', g)).toBe(true);
    // the shipped table is deny-by-default: no role holds any alumni-outcomes capability
    for (const cap of ids(alumniOutcomes.ALUMNI_OUTCOMES_CAPABILITIES)) {
      expect(
        fn(
          ['admin', 'owner', 'platform_admin', ...JUNK_ROLES],
          cap,
          alumniOutcomes.ALUMNI_OUTCOMES_GRANTS as never,
        ),
      ).toBe(false);
    }
  });

  it('cohort export', () => {
    expect(
      apiCohortExport.holdsCohortExportCapability(['teacher'], 'cap.a', table),
    ).toBe(true);
    expect(
      apiCohortExport.holdsCohortExportCapability(
        ['teacher'],
        'cap.empty',
        table,
      ),
    ).toBe(false);
    expect(
      apiCohortExport.holdsCohortExportCapability(
        ['teacher'],
        'cap.none',
        table,
      ),
    ).toBe(false);
    expect(
      apiCohortExport.holdsCohortExportCapability(undefined, 'cap.a', table),
    ).toBe(false);
    expect(
      apiCohortExport.holdsCohortExportCapability(['student'], 'cap.a', table),
    ).toBe(false);
    expect(
      apiCohortExport.cohortExportCapability('RESEARCH' as never, 'REQUEST'),
    ).toBe('export.research.request');
    expect(() =>
      apiCohortExport.assertCohortExportCapability(['student'], 'cap.a', table),
    ).toThrow();
    expect(() =>
      apiCohortExport.assertCohortExportCapability(['teacher'], 'cap.a', table),
    ).not.toThrow();
  });

  it('provider data exchange refuses with a 403 naming only the capability', () => {
    const t = { 'cap.a': ['teacher'] } as never;
    expect(
      providerDataExchange.holdsProviderDataExchangeCapability(
        ['teacher'],
        'cap.a' as never,
        t,
      ),
    ).toBe(true);
    expect(
      providerDataExchange.holdsProviderDataExchangeCapability(
        ['teacher'],
        'cap.zzz' as never,
        t,
      ),
    ).toBe(false);
    expect(() =>
      providerDataExchange.assertProviderDataExchangeCapability(
        ['teacher'],
        'cap.a' as never,
        t,
      ),
    ).not.toThrow();
    let err:
      | { getStatus(): number; getResponse(): Record<string, unknown> }
      | undefined;
    try {
      providerDataExchange.assertProviderDataExchangeCapability(
        ['student'],
        'cap.a' as never,
        t,
      );
    } catch (e) {
      err = e as typeof err;
    }
    expect(err?.getStatus()).toBe(403);
    expect(err?.getResponse()).toMatchObject({
      code: 'CAPABILITY_REQUIRED',
      details: { capability: 'cap.a' },
    });
    for (const cap of ids(
      providerDataExchange.PROVIDER_DATA_EXCHANGE_CAPABILITIES,
    )) {
      expect(() =>
        providerDataExchange.assertProviderDataExchangeCapability(
          [],
          cap as never,
        ),
      ).toThrow();
    }
  });

  it('file issuance, provider money, lms forum, timetable, institution setup', () => {
    expect(
      fileIssuance.rolesHoldFileIssuanceCapability(
        ['a'],
        'c' as never,
        { a: ['c'] } as never,
      ),
    ).toBe(true);
    expect(
      fileIssuance.rolesHoldFileIssuanceCapability(
        ['b'],
        'c' as never,
        { a: ['c'] } as never,
      ),
    ).toBe(false);
    expect(
      fileIssuance.rolesHoldFileIssuanceCapability(
        [],
        'c' as never,
        { a: ['c'] } as never,
      ),
    ).toBe(false);
    // role names are data: an inherited Object.prototype key is never a grant
    expect(
      fileIssuance.rolesHoldFileIssuanceCapability(
        ['constructor', 'toString'],
        'c' as never,
        { a: ['c'] } as never,
      ),
    ).toBe(false);

    expect(
      providerMoney.rolesHoldCapability(
        { c: ['a'] } as never,
        ['a'],
        'c' as never,
      ),
    ).toBe(true);
    expect(
      providerMoney.rolesHoldCapability(
        { c: ['a'] } as never,
        ['b'],
        'c' as never,
      ),
    ).toBe(false);
    expect(
      providerMoney.rolesHoldCapability({} as never, ['a'], 'c' as never),
    ).toBe(false);

    expect(
      lmsForum.roleHoldsForumCapability({ c: ['a'] } as never, 'c' as never, [
        'x',
        'a',
      ]),
    ).toBe(true);
    expect(
      lmsForum.roleHoldsForumCapability({ c: ['a'] } as never, 'c' as never, [
        'x',
      ]),
    ).toBe(false);
    expect(
      lmsForum.roleHoldsForumCapability({} as never, 'c' as never, ['a']),
    ).toBe(false);

    expect(
      timetable.roleHoldsTimetableCapability(
        { c: ['a'] } as never,
        'c' as never,
        'a',
      ),
    ).toBe(true);
    expect(
      timetable.roleHoldsTimetableCapability(
        { c: ['a'] } as never,
        'c' as never,
        'b',
      ),
    ).toBe(false);
    expect(
      timetable.roleHoldsTimetableCapability({} as never, 'c' as never, 'a'),
    ).toBe(false);

    // Creating an institution is the one tenant-level set-up duty.
    expect(institutionSetup.TENANT_LEVEL_SETUP_CAPABILITIES).toEqual([
      institutionSetup.INSTITUTION_SETUP_CAPABILITIES.CREATE,
    ]);
  });

  it('employment relationships: explicit grants only, partition read ids are exact', () => {
    const grants = new Map([['hr', new Set(['hr.x'])]]);
    expect(
      employmentRel.employmentCapabilityGranted(
        'hr.x' as never,
        ['hr'],
        grants as never,
      ),
    ).toBe(true);
    expect(
      employmentRel.employmentCapabilityGranted(
        'hr.y' as never,
        ['hr'],
        grants as never,
      ),
    ).toBe(false);
    expect(
      employmentRel.employmentCapabilityGranted(
        'hr.x' as never,
        ['other'],
        grants as never,
      ),
    ).toBe(false);
    expect(
      employmentRel.employmentCapabilityGranted(
        'hr.x' as never,
        [],
        grants as never,
      ),
    ).toBe(false);
    const partition = employmentRel.STAFF_DATA_PARTITIONS[0];
    expect(employmentRel.partitionReadCapability(partition)).toBe(
      `hr.partition.${partition}.read`,
    );
    for (const cap of ids(employmentRel.EMPLOYMENT_CAPABILITIES)) {
      expect(
        employmentRel.employmentCapabilityGranted(cap as never, JUNK_ROLES),
      ).toBe(false);
    }
  });

  it('lms assignment journey groups held capabilities per role', () => {
    const caps = Object.values(lmsAssignmentJourney.LMS_JOURNEY_CAPABILITY);
    const grants = Object.fromEntries(
      caps.map((c, i) => [c, i === 0 ? ['teacher'] : []]),
    );
    expect([
      ...lmsAssignmentJourney.journeyCapabilitiesForRoles(
        ['teacher'],
        grants as never,
      ),
    ]).toEqual([caps[0]]);
    expect(
      lmsAssignmentJourney.journeyCapabilitiesForRoles(
        ['student'],
        grants as never,
      ).size,
    ).toBe(0);
    expect(
      lmsAssignmentJourney.journeyCapabilitiesForRoles([], grants as never)
        .size,
    ).toBe(0);
    expect(
      lmsAssignmentJourney.journeyCapabilitiesForRoles(JUNK_ROLES).size,
    ).toBe(0);
  });

  it('durable audit capability is scoped per grant: operator rows are global, others are school rows', () => {
    const [cap] = ids(
      durableAudit.DURABLE_PROCESS_AUDIT_CAPABILITIES,
    ) as never[];
    const g = (scope: string, roles: string[]) =>
      ({ [cap as string]: { scope, roles } }) as never;
    const hold = (
      rows: { role: string; organization_id: string | null }[],
      org: string | undefined,
      grants: never,
    ) =>
      durableAudit.holdsDurableProcessAuditCapability(
        cap,
        rows as never,
        org,
        grants,
      );
    // GLOBAL_OPERATOR: only a null-school row counts
    expect(
      hold(
        [{ role: 'op', organization_id: null }],
        undefined,
        g('GLOBAL_OPERATOR', ['op']),
      ),
    ).toBe(true);
    expect(
      hold(
        [{ role: 'op', organization_id: 's1' }],
        undefined,
        g('GLOBAL_OPERATOR', ['op']),
      ),
    ).toBe(false);
    // school scope: a tenant-wide (null) row never satisfies it; the school must match
    expect(
      hold([{ role: 'op', organization_id: null }], 's1', g('SCHOOL', ['op'])),
    ).toBe(false);
    expect(
      hold([{ role: 'op', organization_id: 's1' }], 's1', g('SCHOOL', ['op'])),
    ).toBe(true);
    expect(
      hold([{ role: 'op', organization_id: 's2' }], 's1', g('SCHOOL', ['op'])),
    ).toBe(false);
    expect(
      hold(
        [{ role: 'op', organization_id: 's2' }],
        undefined,
        g('SCHOOL', ['op']),
      ),
    ).toBe(true);
    // wrong role, no grant, empty role list
    expect(
      hold([{ role: 'x', organization_id: 's1' }], 's1', g('SCHOOL', ['op'])),
    ).toBe(false);
    expect(
      hold([{ role: 'op', organization_id: 's1' }], 's1', g('SCHOOL', [])),
    ).toBe(false);
    expect(
      hold([{ role: 'op', organization_id: 's1' }], 's1', {} as never),
    ).toBe(false);
    expect(
      durableAudit.holdsDurableProcessAuditCapability(cap, [
        { role: 'op', organization_id: 's1' },
      ] as never),
    ).toBe(false);
  });
});

describe('shipped grant tables are deny-by-default and consistent with their lookups', () => {
  it('release-comms: lookups, admission first, then capability', () => {
    const caps = ids(
      durableComms.DURABLE_PROCESS_RELEASE_COMMS_CAPABILITIES,
    ) as never[];
    expect(caps.length).toBeGreaterThan(0);
    for (const cap of caps) {
      expect(durableComms.holdsDurableProcessCapability(cap, undefined)).toBe(
        false,
      );
      expect(durableComms.holdsDurableProcessCapability(cap, [])).toBe(false);
      const granted: string[] =
        (
          durableComms.DURABLE_PROCESS_RELEASE_COMMS_GRANTS as Record<
            string,
            string[]
          >
        )[cap] ?? [];
      for (const role of granted) {
        expect(
          durableComms.holdsDurableProcessCapability(cap, [role.toUpperCase()]),
        ).toBe(true);
      }
      expect(durableComms.holdsDurableProcessCapability(cap, JUNK_ROLES)).toBe(
        false,
      );
      const admitted =
        durableComms.DURABLE_PROCESS_COMMS_ADMITTED_OPERATIONS.has(cap);
      const expectCode = (fn: () => void, code: ErrorCode) => {
        try {
          fn();
          throw new Error('expected refusal');
        } catch (e) {
          expect(e).toBeInstanceOf(DomainException);
          expect((e as DomainException).getResponse()).toMatchObject({ code });
        }
      };
      if (admitted) {
        expect(() =>
          durableComms.assertDurableCommsOperationAdmitted(cap),
        ).not.toThrow();
      } else {
        expectCode(
          () => durableComms.assertDurableCommsOperationAdmitted(cap),
          ErrorCode.RELEASE_OPERATION_DISABLED,
        );
        // a disabled operation answers disabled even for a caller who would hold the capability
        expectCode(
          () => durableComms.authorizeDurableCommsOperation(cap, granted),
          ErrorCode.RELEASE_OPERATION_DISABLED,
        );
      }
      if (granted.length === 0) {
        expectCode(
          () => durableComms.assertDurableProcessCapability(cap, JUNK_ROLES),
          ErrorCode.OPERATION_NOT_PERMITTED,
        );
      } else {
        expect(() =>
          durableComms.assertDurableProcessCapability(cap, granted),
        ).not.toThrow();
      }
    }
  });

  it('role-list lookups: deny-by-default tables answer [], and unknown capabilities grant nothing', () => {
    type Lookup = (c: never) => readonly string[];
    const emptyByDefault: Array<[string, Lookup, unknown]> = [
      [
        'consent',
        consentScope.consentScopeGrants as never,
        consentScope.CONSENT_SCOPE_CAPABILITIES,
      ],
      [
        'privacy',
        privacyRights.privacyGrants as never,
        privacyRights.PRIVACY_RIGHTS_CAPABILITIES,
      ],
      [
        'record boundaries',
        recordBoundaries.recordBoundaryRoles as never,
        recordBoundaries.RECORD_BOUNDARY_OPERATIONS,
      ],
      [
        'api provider observability',
        apiProviderObs.apiProviderObservabilityGrantRoles as never,
        apiProviderObs.API_PROVIDER_OBSERVABILITY_CAPABILITIES,
      ],
    ];
    for (const [name, lookup, vocab] of emptyByDefault) {
      for (const cap of ids(vocab)) {
        expect({ name, cap, roles: lookup(cap as never) }).toEqual({
          name,
          cap,
          roles: [],
        });
      }
    }
    const unknownIsEmpty: Array<[string, Lookup]> = [
      ['employment', employment.rolesForEmploymentCapability as never],
      [
        'session custody',
        sessionCustody.rolesGrantedCustodyCapability as never,
      ],
      [
        'tertiary admission',
        tertiaryAdmission.rolesForTertiaryCapability as never,
      ],
      [
        'domain persistence',
        domainPersistence.rolesForDomainPersistenceCapability as never,
      ],
      ['jobs', workflowJobs.rolesForJobsCapability as never],
      [
        'api provider observability',
        apiProviderObs.apiProviderObservabilityGrantRoles as never,
      ],
    ];
    for (const [name, lookup] of unknownIsEmpty) {
      expect({ name, roles: lookup('no.such.capability' as never) }).toEqual({
        name,
        roles: [],
      });
    }
  });

  it('role-list lookups with real grants return the declared roles as fresh copies', () => {
    const jobsRoles = workflowJobs.rolesForJobsCapability(
      workflowJobs.JOBS_CAPABILITIES.QUEUE_STATUS_READ,
    );
    expect([...jobsRoles].sort()).toEqual(['admin', 'owner', 'platform_admin']);
    const emp = employment.rolesForEmploymentCapability(
      ids(employment.EMPLOYMENT_CAPABILITIES)[0],
    );
    const again = employment.rolesForEmploymentCapability(
      ids(employment.EMPLOYMENT_CAPABILITIES)[0],
    );
    expect(emp).toEqual(again);
    emp.push('hacker' as never);
    expect(
      employment.rolesForEmploymentCapability(
        ids(employment.EMPLOYMENT_CAPABILITIES)[0],
      ),
    ).not.toContain('hacker');
    const copy = consentScope.consentScopeGrants(
      ids(consentScope.CONSENT_SCOPE_CAPABILITIES)[0] as never,
    );
    copy.push('hacker' as never);
    expect(
      consentScope.consentScopeGrants(
        ids(consentScope.CONSENT_SCOPE_CAPABILITIES)[0] as never,
      ),
    ).toEqual([]);
  });

  it('record boundaries and academic publication: no role holds any operation; profile-denied operations are fixed', () => {
    for (const op of ids(recordBoundaries.RECORD_BOUNDARY_OPERATIONS)) {
      expect(
        recordBoundaries.isRecordBoundaryGranted(op as never, [
          'admin',
          'owner',
          'platform_admin',
          ...JUNK_ROLES,
        ]),
      ).toBe(false);
      expect(recordBoundaries.isRecordBoundaryGranted(op as never, [])).toBe(
        false,
      );
    }
    for (const op of ids(academicPublication.ACADEMIC_PUBLICATION_OPERATIONS)) {
      expect(
        academicPublication.isAcademicPublicationGranted(op as never, [
          'admin',
          'owner',
          ...JUNK_ROLES,
        ]),
      ).toBe(false);
    }
    expect(academicPublication.ACADEMIC_PUBLICATION_PROFILE_DENIED.size).toBe(
      3,
    );
  });

  it('lms video provider: nothing is listed by the release profile and no role is granted', () => {
    for (const op of ids(lmsVideo.LMS_VIDEO_PROVIDER_OPERATIONS)) {
      expect(lmsVideo.isVideoOperationListedByReleaseProfile(op as never)).toBe(
        false,
      );
      expect(
        lmsVideo.isLmsVideoProviderGranted(op as never, [
          'admin',
          'owner',
          ...JUNK_ROLES,
        ]),
      ).toBe(false);
    }
    expect(lmsVideo.isLmsVideoProviderGranted('no.such' as never, ['x'])).toBe(
      false,
    );
    expect(
      lmsVideo.isVideoOperationListedByReleaseProfile('no.such' as never),
    ).toBe(false);
  });

  it('web-native credentials, tertiary attendance, workflow contract, api observability', () => {
    expect(
      Array.from(ids(webNative.WEB_NATIVE_CREDENTIAL_OPERATIONS)).length,
    ).toBeGreaterThan(0);
    for (const op of ids(webNative.WEB_NATIVE_CREDENTIAL_OPERATIONS)) {
      expect(webNative.hasWebNativeCredentialGrant([], op as never)).toBe(
        false,
      );
      expect(
        webNative.hasWebNativeCredentialGrant(
          ['constructor', '__proto__'],
          op as never,
        ),
      ).toBe(false);
    }
    for (const cap of ids(
      tertiaryAttendance.TERTIARY_ATTENDANCE_CAPABILITIES,
    )) {
      expect(
        tertiaryAttendance.holdsTertiaryAttendanceCapability([], cap),
      ).toBe(false);
      expect(
        tertiaryAttendance.holdsTertiaryAttendanceCapability(
          ['constructor'],
          cap,
        ),
      ).toBe(false);
    }
    for (const cap of ids(workflowContract.WORKFLOW_CONTRACT_CAPABILITIES)) {
      expect(
        workflowContract.workflowContractCapabilityGranted(cap as never, []),
      ).toBe(false);
      expect(
        workflowContract.workflowContractCapabilityGranted(
          cap as never,
          JUNK_ROLES,
        ),
      ).toBe(false);
    }
    for (const cap of ids(
      apiProviderObs.API_PROVIDER_OBSERVABILITY_CAPABILITIES,
    )) {
      expect(
        apiProviderObs.holdsApiProviderObservabilityCapability(
          [],
          cap as never,
        ),
      ).toBe(false);
      expect(
        apiProviderObs.holdsApiProviderObservabilityCapability(
          JUNK_ROLES,
          cap as never,
        ),
      ).toBe(false);
    }
  });

  it('security audit, tenant isolation, conduct, lms content', () => {
    for (const cap of ids(securityAudit.SECURITY_AUDIT_CAPABILITIES)) {
      expect(
        securityAudit.deniedByDefaultSecurityAuditCapabilities.holds(
          [],
          cap as never,
        ),
      ).toBe(false);
      expect(
        securityAudit.deniedByDefaultSecurityAuditCapabilities.holds(
          JUNK_ROLES,
          cap as never,
        ),
      ).toBe(false);
    }
    expect(tenantIsolation.grantedTenantIsolationCapabilities()).toEqual([]);
    expect(tenantIsolation.reportViewCapability('attendance')).toBe(
      `${tenantIsolation.TENANT_ISOLATION_CAPABILITIES.REPORT_VIEW_PREFIX}attendance`,
    );
    expect(conduct.conductPurposeCapability('witness')).toBe(
      'conduct_purpose_witness',
    );
    expect(lmsContent.isLmsCapability(lmsContent.LMS_CAPABILITIES[0])).toBe(
      true,
    );
    expect(lmsContent.isLmsCapability('lms.*')).toBe(false);
    const [c0] = lmsContent.LMS_CAPABILITIES;
    const row = (o: Record<string, unknown>) => ({
      capability: c0,
      enabled: true,
      outcome_id: 'o1',
      ...o,
    });
    expect(
      lmsContent.enabledLmsCapabilities([row({}) as never, row({}) as never]),
    ).toEqual([c0]);
    expect(
      lmsContent.enabledLmsCapabilities([row({ enabled: false }) as never]),
    ).toEqual([]);
    expect(
      lmsContent.enabledLmsCapabilities([row({ outcome_id: '  ' }) as never]),
    ).toEqual([]);
    expect(
      lmsContent.enabledLmsCapabilities([
        row({ capability: 'lms.unknown' }) as never,
      ]),
    ).toEqual([]);
  });
});

describe('deny-all grant sources', () => {
  it('answer no for everyone', async () => {
    expect(alumniJobs.denyAllCapabilities()).toBe(false);
    expect([
      ...(await alumniOec.DENY_ALL_ALUMNI_OEC_GRANTS.capabilitiesFor({
        tenantId: 't',
        organizationId: 's',
        userId: 'u',
      })),
    ]).toEqual([]);
    for (const flag of alumniOec.ALUMNI_OEC_FLAGS) {
      expect(alumniOec.UNSIGNED_PROFILE_ALUMNI_OEC_FLAGS.isEnabled(flag)).toBe(
        false,
      );
    }
    expect(
      await durableFiles.DENY_ALL_FILES_USE_GRANTS.holds(
        {} as never,
        {} as never,
      ),
    ).toBe(false);
    expect(
      await workAndLeave.DENY_ALL_WORK_LEAVE_GRANTS.scopeFor({} as never),
    ).toBeNull();
    expect(
      await new lmsAssignmentModel.DenyAllLmsCapabilityGrants().has(),
    ).toBe(false);
  });
});
