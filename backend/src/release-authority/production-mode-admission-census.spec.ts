/**
 * INV-AUTHZ-167: installed production-mode gate census, NOT a provider/domain
 * journey or a production activation. Real catalogued controller identities and
 * metadata, ReleaseAuthorityModule boot factory/registry, both release guards,
 * and the response fence (route-level guards are always-allow doubles; see
 * INV-AUTHZ-190). Authentication and durable reads are in-process
 * doubles. A terminal interceptor substitutes only the domain result, AFTER
 * completeAdmission; no application effect or provider call is performed.
 *
 * Update mode: jest <this file> --maxWorkers=3 --updateSnapshot.
 * Mutation: PRODUCTION_CENSUS_MUTATE=1 runs the SAME comparison after changing
 * one first-release entry's class in memory; no catalogue source is edited.
 */
import { mkdtempSync } from '../../test/temp-root';
import {
  chmodSync,
  readFileSync,
  readdirSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
  type NestInterceptor,
  type Type,
  Logger,
} from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR, Reflector } from '@nestjs/core';
import { BffResponseFenceInterceptor } from './release-response-scope.interceptor';
import { Test } from '@nestjs/testing';
import { of } from 'rxjs';
import request = require('supertest');
import type { Request } from 'express';
import { APP_ROLES } from '../auth/app-roles';
import {
  attachAuthorizationSnapshot,
  buildRequestAuthorizationSnapshot,
} from '../auth/authorization-snapshot.helper';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { deriveCredentialChannel } from '../auth/web-credentials/credential-channel';
import {
  ReleaseAdmissionGuard,
  isReleaseRestrictedRuntime,
} from '../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../common/decorators/release-authority-probe.decorator';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import {
  routeGuards,
  type CompiledRoute,
} from '../common/testing/app-module-routes.spec-helper';
import { discoverReleaseControllers } from '../release-catalogue/adr007-release-inventory.helper';
import { handlerBindings } from '../release-catalogue/release-catalogue-binding.helper';
import { PrismaService } from '../prisma/prisma.service';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../release-catalogue/release-catalogue.tokens';
import { BOOT_INSTALLATION_RECEIPT_SCHEMA } from './boot-installation-receipt.helper';
import { CONTROL_PLANE_V2_ROUTES } from './boot-policy-v2.helper';
import { readBuildCatalogue } from './build-artifact-identity.helper';
import { manifestDigest } from './manifest-admission.helper';
import {
  BUILD_CATALOGUE_PATH,
  TCB_MODULES,
  measureModules,
} from './production-boot-probe.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import { executionOperationId } from './release-authority-execution-registry.helper';
import {
  RELEASE_AUTHORITY_ADMISSION,
  RELEASE_AUTHORITY_BOOT,
  type ReleaseAuthorityAdmission,
  type ReleaseAuthorityBootSource,
} from './release-authority-gate.helper';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ReleaseAuthorityModule } from './release-authority.module';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import {
  RELEASE_AUTHORITY_TCB,
  type SelectableManifest,
  type TaggedProfileScope,
} from './release-authority.types';
import {
  signEnvelope,
  testArtifactBody,
  testPolicy,
  testProfileBody,
  testSigner,
} from './testing/release-authority.fixtures';
import {
  selectionAssignment,
  selectionRow,
  TEST_SELECTION_COHORT,
} from './testing/receipted-selection.fixtures';
import * as identityGate from '../identity/identity-requirement-gate';
import { NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { InvitationIssueGate } from '../identity/identity-invitation-gates.guard';
import { PlatformInvitationGate } from '../identity/platform-administrator-invitations.controller';
import { EMPTY_RELEASE_ADMISSION } from './staging-boot-policy.loader';

const mockValidated = new WeakSet<object>();
jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (input: object) => mockValidated.has(input),
}));

const ROOT = resolve(__dirname, '../..');
// Verbatim repository inputs, freshness-checked by the gate [84] repo contract.
const INPUTS = join(ROOT, 'test/fixtures/canonical-mount');
const INVENTORY = join(
  INPUTS,
  'docs/security/inventories/production-mode-admission-census',
);
const updateMode = () =>
  expect.getState().snapshotState?._updateSnapshot === 'all';
const NOW = new Date('2026-06-02T00:00:00.000Z');
const TENANT_ID = '10000000-0000-4000-8000-00000000000a';
const SCHOOL_ID = '10000000-0000-4000-8000-0000000000b1';
const TARGET_KEY = 'self-hosted:test-instance-1:local-test';
const SCHOOL_SCOPE: TaggedProfileScope = {
  kind: 'SCHOOL',
  tenant_id: TENANT_ID,
  leaf_school_id: SCHOOL_ID,
};
// SEC-090/092 adds the first TENANT business read; the synthetic all-enabled
// census must supply its own scope, never borrow a school's signed profile.
const TENANT_SCOPE: TaggedProfileScope = {
  kind: 'TENANT',
  tenant_id: TENANT_ID,
};
const dir = mkdtempSync(join(tmpdir(), 'bp-production-census-'));
const owner = testSigner('test-owner-1');
const root = testSigner('test-recovery-root');
const PROVENANCE = 'TEST ONLY production admission census; no owner activation';
let seq = 0;
function file(text: string): string {
  const path = join(dir, `f${++seq}.json`);
  writeFileSync(path, text);
  chmodSync(path, 0o444);
  return path;
}
function measured(component: keyof typeof TCB_MODULES): string {
  const digest = measureModules(__dirname, TCB_MODULES[component]);
  if (digest === null) throw new Error(`unmeasured ${component}`);
  return digest;
}
const catalogueRead = readBuildCatalogue(BUILD_CATALOGUE_PATH);
if (!catalogueRead.ok) throw new Error(catalogueRead.findings.join());
const CATALOGUE = catalogueRead.catalogue;
const POLICY = testPolicy(
  [
    {
      signer: owner,
      roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
    },
    { signer: root, roles: ['RECOVERY_ROOT'] },
  ],
  {
    verifier_digest: measured('MANIFEST_VERIFIER'),
    tcb_components: RELEASE_AUTHORITY_TCB.map((component) => ({
      component,
      digest: measured(component),
    })),
  },
);
const POLICY_BYTES = JSON.stringify(POLICY);
const POLICY_DIGEST = sha256Digest(POLICY_BYTES);
const ARTIFACT_BODY = testArtifactBody({
  catalogue_digest: CATALOGUE.digest,
  provenance_digest: sha256Digest(PROVENANCE),
});
const ARTIFACT_DIGEST = manifestDigest(ARTIFACT_BODY);
const RECEIPT = signEnvelope(
  {
    schema: BOOT_INSTALLATION_RECEIPT_SCHEMA,
    boot_policy_digest: POLICY_DIGEST,
    verifier_digest: POLICY.verifier_digest,
    build_provenance_digest: sha256Digest(PROVENANCE),
    target_key: TARGET_KEY,
    root_key_id: root.key_id,
    owner_ref: 'owner-person-1',
    issued_at: '2026-01-01T00:00:00.000Z',
    anti_rollback_version: 1,
    idempotency_key: 'boot-0001',
  },
  [root],
);
const BOOT_ENV: Record<string, string> = {
  NODE_ENV: 'production',
  BRIGHTPATH_SELF_HOSTED_INSTANCE_ID: 'test-instance-1',
  BRIGHTPATH_RELEASE_ENVIRONMENT: 'local-test',
  BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE: file(POLICY_BYTES),
  BRIGHTPATH_PRODUCTION_BOOT_POLICY_DIGEST: POLICY_DIGEST,
  BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_FILE: file(RECEIPT),
  BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST: sha256Digest(RECEIPT),
  BRIGHTPATH_PRODUCTION_BOOT_ROOT_KEY_ID: root.key_id,
  BRIGHTPATH_PRODUCTION_BOOT_ROOT_PUBLIC_KEY: root.publicKeyB64,
  BRIGHTPATH_PRODUCTION_BUILD_PROVENANCE_FILE: file(PROVENANCE),
  BRIGHTPATH_PRODUCTION_ARTIFACT_MANIFEST_FILE: file(
    signEnvelope(ARTIFACT_BODY, [owner]),
  ),
};

const bootRows: unknown[] = [];
const prerequisiteAuditRows: unknown[] = [];
const fakePrisma = {
  control_plane_audit_facts: {
    create: async ({ data }: { data: unknown }) => {
      prerequisiteAuditRows.push(data);
      return data;
    },
  },
  $queryRaw: async () => [{ now: new Date() }],
  $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      release_authority_boot_installations: {
        findUnique: async () => null,
        findFirst: async () => null,
        create: async ({ data }: { data: unknown }) => {
          bootRows.push(data);
          return data;
        },
      },
    }),
};
let manifests: SelectableManifest[] = [];
const fakeStore = {
  snapshot: async (target_key: string) => ({
    target_key,
    generation: 0n,
    manifests,
    now: NOW,
  }),
  generation: async () => 0n,
  cohortAssignments: async () => [
    selectionAssignment(SCHOOL_SCOPE),
    selectionAssignment(TENANT_SCOPE),
  ],
};
function allOperationsProfile(
  scope: TaggedProfileScope,
  omitted?: string,
): SelectableManifest {
  const enabled = RELEASE_CATALOGUE_ENTRIES.filter(
    (entry) => entry.catalogue_operation_id !== omitted,
  );
  const ids = enabled.map((entry) => executionOperationId(entry.binding));
  const byId = new Map(
    RELEASE_CATALOGUE_ENTRIES.map((entry) => [
      entry.catalogue_operation_id,
      executionOperationId(entry.binding),
    ]),
  );
  const body = testProfileBody(ARTIFACT_DIGEST, {
    enabled_operations: ids,
    dependencies: Object.fromEntries(
      enabled.map((entry) => [
        executionOperationId(entry.binding),
        entry.dependencies.map((id) => {
          const translated = byId.get(id);
          if (!translated) throw new Error(`unknown dependency ${id}`);
          return translated;
        }),
      ]),
    ),
    cohort: scope.kind === 'PUBLICATION' ? null : TEST_SELECTION_COHORT,
    scope,
    surface_channel: { surface: 'PORTAL', channel: 'web-production' },
    credential_channels: Object.fromEntries(
      ids.map((id) => [id, ['BFF_SESSION', 'BEARER']]),
    ),
    stream_bounds: Object.fromEntries(
      ids.map((id) => [id, { max_bytes: 4096, chunk_bytes: 1024 }]),
    ),
  });
  return selectionRow(
    body,
    scope.kind === 'PUBLICATION' ? 'ENABLED' : 'STAGED',
    POLICY_DIGEST,
    owner,
  );
}

type Channel = 'BFF_SESSION' | 'BEARER' | 'NONE';
type Principal = 'SCHOOL_LEAF' | 'TENANT_ADMIN' | 'PLATFORM_OPERATOR' | 'NONE';
interface CensusRow {
  operation: string;
  operation_class: CatalogueEntry['operation_class'];
  scope: CatalogueEntry['scope_kind'];
  binding: string;
  requirement: string;
  first_release: boolean;
  channel: Channel;
  principal: Principal;
  observed: 'ADMITTED' | 'REFUSED';
  status: number;
  response_code: string | null;
  reason: string | null;
  expected: 'ADMITTED' | 'REFUSED';
  classification: 'CONFORMANT' | 'DESIGNED' | 'GAP';
  citation: string | null;
  refusal_site: string | null;
}
const reflector = new Reflector();
const entries = [...RELEASE_CATALOGUE_ENTRIES].sort((a, b) =>
  a.catalogue_operation_id.localeCompare(b.catalogue_operation_id),
);
let routes: CompiledRoute[] = [];
let current: { entry: CatalogueEntry; channel: Channel; principal: Principal };
let matched: string | null = null;
let reached = false;
let selected: ReleaseAuthorityAdmission | undefined;
/** The admitted request's real context, for the route gates the census doubles. */
let selectedContext: ExecutionContext | undefined;
let seenChannel: string | null = null;
const MARKER = 'production-census-domain-double';

function channels(entry: CatalogueEntry): Channel[] {
  return ['PUBLIC', 'PRE_PRINCIPAL', 'PROVIDER_CALLBACK'].includes(
    entry.authentication_class,
  )
    ? ['NONE']
    : ['BFF_SESSION', 'BEARER'];
}
function principalFor(entry: CatalogueEntry): Principal {
  if (channels(entry)[0] === 'NONE') return 'NONE';
  if (entry.scope_kind === 'CONTROL_PLANE') return 'PLATFORM_OPERATOR';
  return entry.scope_kind === 'TENANT' ? 'TENANT_ADMIN' : 'SCHOOL_LEAF';
}
/** Auth boundary double, just like release-auth-envelope-e2e.spec.ts. */
class CensusPrincipalGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    matched = `${context.getClass().name}.${context.getHandler().name}`;
    const req = context
      .switchToHttp()
      .getRequest<Request & { user?: { sub: string; tenant_id?: string } }>();
    if (current.principal === 'NONE') return true;
    const platform = current.principal === 'PLATFORM_OPERATOR';
    const subject = platform ? 'test-platform-operator-1' : 'test-actor-1';
    const role = platform
      ? APP_ROLES.PLATFORM_ADMIN
      : current.principal === 'TENANT_ADMIN'
        ? APP_ROLES.ORG_ADMIN
        : APP_ROLES.ADMIN;
    req.user = platform
      ? { sub: subject }
      : { sub: subject, tenant_id: TENANT_ID };
    if (current.channel === 'BFF_SESSION') mockValidated.add(req);
    const leaf = current.principal === 'SCHOOL_LEAF' ? SCHOOL_ID : null;
    attachSnapshot(req, {
      subjectId: subject,
      tenantId: platform ? null : TENANT_ID,
      leafSchoolId: leaf,
      userActive: true,
      tenantActive: true,
      subscriptionActive: true,
      assurance: 'aal2',
      revoked: false,
      capabilities: new Set<string>(),
      takenAt: NOW.toISOString(),
    });
    attachAuthorizationSnapshot(
      req,
      buildRequestAuthorizationSnapshot({
        principalId: subject,
        sessionId: 'test-session-1',
        tenantId: platform ? undefined : TENANT_ID,
        authorizedRoleRows: [{ role, organization_id: leaf }],
        requiredRoles: [role],
        tenantClaim: undefined,
        declaredCrossTenantTarget: false,
        namedOrganizationIds: [],
        now: NOW,
      }),
    );
    seenChannel = deriveCredentialChannel(req);
    return true;
  }
}
/** Runs inside the real fence, never instead of it. Original handler identity stays intact. */
const domainResult: NestInterceptor = {
  intercept(context: ExecutionContext) {
    reached = true;
    selectedContext = context;
    selected = context
      .switchToHttp()
      .getRequest<Record<string, ReleaseAuthorityAdmission>>()[
      RELEASE_AUTHORITY_ADMISSION
    ];
    return of({ marker: MARKER });
  },
};

const PROFILE_PATH = 'docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md';
const profileText = readFileSync(join(INPUTS, PROFILE_PATH), 'utf8');
const firstReleaseRequirements = new Set(
  [
    ...profileText
      .slice(profileText.indexOf('### A.'), profileText.indexOf('### B.'))
      .matchAll(/\| \d+ \| `(BP-[A-Z0-9-]+)`/g),
  ].map((match) => match[1]),
);
function firstRelease(entry: CatalogueEntry): boolean {
  return (
    firstReleaseRequirements.has(entry.requirement_id) ||
    [
      // Supporting/pre-principal/control bindings use TCB or legacy requirement ids.
      'platform.tenant.provision',
      'auth.bff.web_session_login',
      'auth.bff.web_session_refresh',
      'auth.bff.web_session_logout',
      'auth.bff.web_session_status',
      'auth.bff.web_session_elevate',
      'auth.bff.web_session_mfa_challenge',
      'auth.bff.web_session_mfa_verify',
      'enrolment.batch.options.read',
    ].includes(entry.catalogue_operation_id)
  );
}
const GAP_OPERATIONS = new Set([
  'meta.version_policy.check',
  'public.lead.contact_submit',
  'auth.bff.web_session_status',
  'auth.oauth.provider_callback',
  'auth.bff.web_session_elevate',
  'auth.bff.web_session_mfa_challenge',
  'auth.bff.web_session_mfa_verify',
  'sync.reconciliation.conflict_read',
  'finance.provider.callback',
]);
const BEARER_CLAUSE =
  'docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:9550-9552 (INV-SEC-077)';
const DENY_ONLY_CLAUSE =
  'docs/architecture/ADR/ADR-007-AMENDMENT-4-RELEASE-CONTROL-RUNTIME.md:232-234 (OD-RUNTIME-4)';
const GENERIC_CLAUSE =
  'features/feature-39-typed-offline.md:61,68 (FR-003, FR-010); backend/src/common/guards/release-operation.guard.ts:125-126 (no profile enables generic sync)';
const SCHEDULED_CLAUSE =
  'docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:17901-17914 (INV-AUTHZ-156)';
const CONTROL_PLANE_CLAUSE =
  'docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:18264-18280 (INV-AUTHZ-160; P10 4ec6c5d2d0, landed through ca451379f8): fixture has a v1 boot policy/installation receipt, not the verified v2 boot policy naming these control operations';
const CONTROL_PLANE_SITE =
  'backend/src/release-authority/release-authority-decision.helper.ts:81-87';
const REGISTRY_SITE =
  'backend/src/release-authority/release-authority-execution-registry.helper.ts:233-235';
const REFUSAL_SITE =
  'backend/src/release-authority/release-authority-gate.service.ts:105-109';

function classify(
  entry: CatalogueEntry,
  channel: Channel,
  observed: CensusRow['observed'],
  reason: string | null,
) {
  if (observed === 'ADMITTED')
    return {
      classification: 'CONFORMANT' as const,
      citation: null,
      refusal_site: null,
    };
  if (entry.deny_only === true)
    return {
      classification: 'DESIGNED' as const,
      citation: DENY_ONLY_CLAUSE,
      refusal_site:
        'backend/src/common/guards/release-operation.guard.ts:100-109; backend/src/release-catalogue/release-catalogue-gate.service.ts:44-51',
    };
  if (entry.operation_class === 'GENERIC_SYNC')
    return {
      classification: 'DESIGNED' as const,
      citation: GENERIC_CLAUSE,
      refusal_site:
        'backend/src/common/guards/release-operation.guard.ts:86-98',
    };
  if (
    entry.operation_class === 'SCHEDULED_JOB' &&
    reason === 'RELEASE.OPERATION.DISABLED'
  )
    return {
      classification: 'DESIGNED' as const,
      citation: SCHEDULED_CLAUSE,
      refusal_site:
        'backend/src/release-authority/release-authority-gate.service.ts:65; backend/src/release-authority/scheduled-control-plane-admission.helper.ts:72-88',
    };
  // P10's six literal bindings refuse at ingress before either channel reaches
  // identity resolution. A signed all-operations profile cannot upgrade v1 boot
  // authority; this is not boot-baseline-install.helper.ts's population refusal.
  if (
    reason === 'NOT_ENABLED' &&
    CONTROL_PLANE_V2_ROUTES.some(
      ([method, path]) => entry.binding === `${method} ${path}`,
    )
  )
    return {
      classification: 'DESIGNED' as const,
      citation: CONTROL_PLANE_CLAUSE,
      refusal_site: CONTROL_PLANE_SITE,
    };
  // Amendment 7 §Closed policy version: only verified v4 names this bound
  // control. This fixture's v1 policy cannot admit it through a user profile.
  if (
    reason === 'NOT_ENABLED' &&
    entry.catalogue_operation_id === 'release.authority.change_cohort' &&
    entry.binding === 'POST /api/v1/release-authority/cohorts/changes'
  )
    return {
      classification: 'DESIGNED' as const,
      citation:
        'docs/architecture/ADR/ADR-007-AMENDMENT-7-COHORT-CHANGE-ROUTE.draft.md:21-28 (Closed policy version); :23-25 (operation-bound PLATFORM_RELEASE_CONTROL and LIVE_RELEASE_OWNER prerequisite)',
      refusal_site:
        'backend/src/release-authority/release-authority-decision.helper.ts:84-92',
    };
  if (channel === 'BEARER')
    return {
      classification: 'DESIGNED' as const,
      citation: BEARER_CLAUSE,
      refusal_site: `${REFUSAL_SITE}; ${REGISTRY_SITE}; backend/src/release-authority/release-authority-execution-registry.helper.ts:161-163`,
    };
  if (
    !GAP_OPERATIONS.has(entry.catalogue_operation_id) ||
    reason !== 'EXECUTION_IDENTITY_UNRESOLVED'
  )
    throw new Error(
      `UNCLASSIFIED REFUSAL ${entry.catalogue_operation_id} ${channel} ${reason}`,
    );
  return {
    classification: 'GAP' as const,
    citation: null,
    refusal_site: `${REFUSAL_SITE}; ${REGISTRY_SITE}`,
  };
}
function isProbe(route: CompiledRoute): boolean {
  return (
    reflector.getAllAndOverride<boolean>(RELEASE_AUTHORITY_PROBE_KEY, [
      route.handler,
      route.controller,
    ]) === true
  );
}
function expected(
  entry: CatalogueEntry,
  channel: Channel,
): CensusRow['expected'] {
  return channel === 'BEARER' ||
    entry.deny_only === true ||
    entry.operation_class === 'SCHEDULED_JOB' ||
    entry.operation_class === 'GENERIC_SYNC'
    ? 'REFUSED'
    : 'ADMITTED';
}
function summary(rows: CensusRow[]) {
  const counts: Record<string, number> = {};
  for (const row of rows) {
    const label = `${row.observed}/${row.reason ?? 'OK'}`;
    counts[label] = (counts[label] ?? 0) + 1;
  }
  return counts;
}
function markdown(rows: CensusRow[]): string {
  return [
    '# Production-mode admission census',
    '',
    'Generated by backend/src/release-authority/production-mode-admission-census.spec.ts.',
    '',
    `Catalogue entries: ${entries.length}; executed requests: ${rows.length}. The task brief named 59 entries; this tree has ${entries.length}; none are omitted.`,
    '',
    `Observed outcomes: ${JSON.stringify(summary(rows))}.`,
    '',
    'Scope: real Nest/Express HTTP transport using the real compiled controller classes located through backend/operation-catalogue.json, installed production boot source, execution registry, ReleaseAdmissionGuard, ReleaseOperationGuard and response fence. Domain output and authentication/durable stores are doubles. The existing G5.5 census separately checks AppModule mounting. This is gate admission evidence, not a domain/provider journey, approved profile, deployment or canonical backend receipt.',
    '',
    'A signed synthetic SCHOOL profile enables EVERY catalogue binding and dependency and names BFF_SESSION and BEARER. A separate signed ENABLED PUBLICATION baseline enables those same bindings so that login/refresh/logout exercise their real pre-principal adapter. School profiles are STAGED with a current school cohort assignment because the selector forbids cohort-free ENABLED SCHOOL profiles. No real owner act is performed.',
    '',
    'Applicable channels: authenticated USER/CONTROL_PLANE/RECONCILIATION entries get BFF_SESSION and BEARER; PUBLIC/PRE_PRINCIPAL/PROVIDER_CALLBACK entries get NONE (no user credential). Provider callbacks have no user principal; provider verification is outside this gate census. Public probes are not Bearer-authenticated business requests.',
    '',
    `First-release membership parses all 55 List A requirement ids from ${PROFILE_PATH}:84-142 and adds the explicitly named session, MFA, provisioning and supporting bindings whose catalogue requirements use TCB/legacy ids. This is a test projection, not release authority. All first-release BFF operations retain expected ADMITTED; missing adapters remain GAPs, while the cited v1 control-plane refusal is DESIGNED for this fixture, not proof of v2 admission. Non-first-release operations are synthetically enabled to expose adapters even for disabled product features.`,
    '',
    'Refusal classification: DESIGNED requires a cited closed decision; missing adapters under the all-enabled test profile are GAPs, even for operations outside V1. P10 installed the six literal v2 control adapters; this v1 fixture now refuses them at ingress as NOT_ENABLED. Bearer rows refused before channel resolution do not prove a Bearer-specific denial branch; the BFF/NONE row identifies any remaining adapter gap.',
    '',
    `V2 control-plane operations: ${CONTROL_PLANE_CLAUSE}; refusal at ${CONTROL_PLANE_SITE}, before execution identity resolution on BOTH BFF_SESSION and BEARER. The signed SCHOOL/PUBLICATION profiles do not supply the missing v2 boot authority or its installation receipt. The separate adr007-control-plane-admission.http.spec.ts exercises signed v2 admission and bound step-up; this census performs no boot baseline installation or account-population query.`,
    '',
    'Scheduled CONTROL_PLANE entries are not user-channel operations: this fixture installs a pre-v3 boot policy, not signed v3 scheduler authority or an exact-job credential. Both BFF_SESSION and BEARER must receive 404 RELEASE.OPERATION.DISABLED before domain work; a signed user profile does not admit a schedule (INV-AUTHZ-156). The separate scheduled-control-plane.practice.spec.ts exercises v3 machine admission and replay.',
    '',
    'Reproduce from backend: pnpm exec jest src/release-authority/production-mode-admission-census.spec.ts --maxWorkers=3. Update mode uses the supported Jest --updateSnapshot flag; JSON AND this table are checked for exact drift. Mutation: PRODUCTION_CENSUS_MUTATE=1 with the same command (without update) removes the first-release attendance.session.open BUSINESS_HTTP mapping in memory and must fail naming that operation. The fixture restores the class on teardown.',
    '',
    '| Operation | Class | Scope | Channel | Observed (reason) | Expected | Refusal decision / citation / exact site |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...rows.map(
      (row) =>
        `| ${row.operation}${row.first_release ? ' [V1]' : ''} | ${row.operation_class} | ${row.scope} | ${row.channel} | ${row.observed}${row.reason ? ` (${row.reason})` : ''} | ${row.expected} | ${row.classification}${row.citation ? `: ${row.citation}` : ''}${row.refusal_site ? `; ${row.refusal_site}` : ''} |`,
    ),
    '',
    '## GAP list (one row per operation)',
    '',
    ...rows
      .filter((row) => row.classification.startsWith('GAP'))
      .map(
        (row) =>
          `- ${row.classification}: ${row.operation} (${row.channel}), ${row.reason}; ${row.refusal_site}.`,
      ),
    '',
    '## DESIGNED decisions',
    '',
    `- Bearer user-channel refusals: ${BEARER_CLAUSE}. For BUSINESS_HTTP this is the uninstalled Bearer surface mapping, not a missing channel in the signed test profile.`,
    `- Retained release.control.* deny-only routes: ${DENY_ONLY_CLAUSE}.`,
    `- Legacy generic-sync writes/offline pack: ${GENERIC_CLAUSE}.`,
    `- Unadmitted scheduled control-plane operations: ${SCHEDULED_CLAUSE}.`,
    `- V1 boot cannot admit the six v2 control-plane bindings: ${CONTROL_PLANE_CLAUSE}; ${CONTROL_PLANE_SITE}.`,
    '',
  ].join('\n');
}

let app: INestApplication | undefined;
let savedEnv: NodeJS.ProcessEnv;
let originalMutationClass: CatalogueEntry['operation_class'] | undefined;
const mutatedEntry = RELEASE_CATALOGUE_ENTRIES.find(
  (entry) => entry.catalogue_operation_id === 'attendance.session.open',
);

describe('INV-AUTHZ-167 production-mode admission census', () => {
  beforeAll(async () => {
    savedEnv = { ...process.env };
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    Object.assign(process.env, BOOT_ENV);
    expect(isReleaseRestrictedRuntime(process.env)).toBe(true);
    expect(firstReleaseRequirements.size).toBe(55);
    if (process.env.PRODUCTION_CENSUS_MUTATE === '1') {
      if (!mutatedEntry)
        throw new Error('mutation target missing: attendance.session.open');
      originalMutationClass = mutatedEntry.operation_class;
      Object.assign(mutatedEntry, { operation_class: 'PUBLIC' });
    }
    const build: { operations: { id: string; source: string }[] } = JSON.parse(
      readFileSync(BUILD_CATALOGUE_PATH, 'utf8'),
    );
    const sources = new Set(
      entries.map((entry) => {
        const operation = build.operations.find(
          (operation) => operation.id === executionOperationId(entry.binding),
        );
        if (!operation)
          throw new Error(
            `missing build operation ${entry.catalogue_operation_id}`,
          );
        return operation.source;
      }),
    );
    const compiled: CompiledRoute[] = [];
    for (const source of sources) {
      const exports = jest.requireActual<Record<string, unknown>>(
        join(ROOT, source.replace(/^backend\//, '')),
      );
      for (const controller of discoverReleaseControllers(
        Object.values(exports).filter((value) => typeof value === 'function'),
      )) {
        for (const handler of controller.handlers) {
          for (const binding of handlerBindings(controller.metatype, handler)) {
            compiled.push({
              binding,
              controller: controller.metatype as Type<unknown>,
              handler: handler as (...args: unknown[]) => unknown,
            });
          }
        }
      }
    }
    routes = entries.map((entry) => {
      const matches = compiled.filter(
        (route) => route.binding === entry.binding,
      );
      expect([entry.catalogue_operation_id, matches.length]).toEqual([
        entry.catalogue_operation_id,
        1,
      ]);
      return matches[0];
    });
    manifests = [
      allOperationsProfile(SCHOOL_SCOPE),
      allOperationsProfile(TENANT_SCOPE),
      allOperationsProfile({ kind: 'PUBLICATION', publication_id: TARGET_KEY }),
    ];
    // Mount specific controllers before parameter catch-alls; the HTTP loop
    // asserts the exact matched handler, so a shadowed route cannot count.
    const specificity = (controller: CompiledRoute['controller']) =>
      Math.max(
        ...compiled
          .filter((route) => route.controller === controller)
          .map((route) => (route.binding.match(/:/g) ?? []).length),
      );
    const controllers = [
      ...new Set(routes.map((route) => route.controller)),
    ].sort((a, b) => specificity(a) - specificity(b));
    const bootLogs = jest.spyOn(Logger.prototype, 'log');
    const builder = Test.createTestingModule({
      imports: [ReleaseAuthorityModule],
      controllers: controllers.map((controller) => controller as Type<unknown>),
      providers: [
        // INV-SEC-236: mirror AppModule's outermost fence registration.
        {
          provide: APP_INTERCEPTOR,
          useClass: BffResponseFenceInterceptor,
        },
        // Observer/auth double precedes release guards solely to record exact handler matching.
        { provide: APP_GUARD, useClass: CensusPrincipalGuard },
        { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
        { provide: APP_GUARD, useClass: ReleaseOperationGuard },
        ReleaseCatalogueGateService,
        {
          provide: RELEASE_CATALOGUE_ENTRIES_TOKEN,
          useValue: RELEASE_CATALOGUE_ENTRIES,
        },
        { provide: ReleaseCatalogueAdmissionService, useValue: {} },
        {
          provide: ReleaseDisableStateService,
          useValue: { isDisabledFresh: async () => false },
        },
      ],
    })
      .useMocker(() => ({}))
      .overrideProvider(PrismaService)
      .useValue(fakePrisma)
      .overrideProvider(ReleaseAuthorityStore)
      .useValue(fakeStore);
    // Not observed here: every route-level guard is an always-allow double, so
    // route-guard, handler and service admission (and their PENDING register
    // cells) are invisible to this census. INV-AUTHZ-190 observes them:
    // manifest-admission-class / -remaining / -census .inv-authz-190.spec.ts.
    for (const guard of new Set(routes.flatMap(routeGuards)))
      builder.overrideGuard(guard).useValue({ canActivate: () => true });
    const moduleRef = await builder.compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1');
    app.useGlobalInterceptors(domainResult);
    await app.init();
    const boot = moduleRef.get<ReleaseAuthorityBootSource>(
      RELEASE_AUTHORITY_BOOT,
    );
    if (boot.policy_bytes === null)
      throw new Error(
        `boot refused: ${JSON.stringify(bootLogs.mock.calls.map((call) => call[0]).filter((line) => typeof line === 'string' && line.startsWith('release_authority_boot_')))}`,
      );
    expect(boot.policy_bytes === POLICY_BYTES).toBe(true);
    expect(boot.anchor_digest).toBe(POLICY_DIGEST);
    expect(boot.artifact_manifest_digest).toBe(ARTIFACT_DIGEST);
    expect(boot.catalogue?.digest).toBe(CATALOGUE.digest);
    expect(bootRows).toHaveLength(1);
    expect(boot.execution?.definitions.size).toBeGreaterThan(0);
  }, 180_000);

  afterAll(async () => {
    await app?.close();
    if (mutatedEntry && originalMutationClass)
      Object.assign(mutatedEntry, { operation_class: originalMutationClass });
    process.env = savedEnv;
    for (const name of readdirSync(dir)) unlinkSync(join(dir, name));
    rmdirSync(dir);
  });

  it('academic.year.create requires its own signed profile contract and refuses its removal', async () => {
    if (!app) throw new Error('Nest application did not initialize');
    const entry = entries.find(
      (candidate) =>
        candidate.catalogue_operation_id === 'academic.year.create',
    );
    if (!entry) throw new Error('academic.year.create missing');
    expect(entry.scope_kind).toBe('TENANT_SCHOOL');
    current = { entry, channel: 'BFF_SESSION', principal: 'SCHOOL_LEAF' };
    const saved = manifests;
    const send = () =>
      request(app!.getHttpServer())
        .post('/api/v1/academic/calendar-years')
        .set('Cookie', 'bp_session=test-session-1')
        .send({});
    try {
      reached = false;
      expect((await send()).status).toBe(201);
      expect(reached).toBe(true);
      manifests = [
        allOperationsProfile(SCHOOL_SCOPE, 'academic.year.create'),
        allOperationsProfile(TENANT_SCOPE, 'academic.year.create'),
        allOperationsProfile(
          { kind: 'PUBLICATION', publication_id: TARGET_KEY },
          'academic.year.create',
        ),
      ];
      reached = false;
      expect((await send()).status).toBe(503);
      expect(reached).toBe(false);
      console.log(
        'YEAR_PROFILE academic.year.create enabled=201 omitted=503 domain_on_omission=false scope=TENANT_SCHOOL',
      );
    } finally {
      manifests = saved;
    }
  });

  it('INV-AUTHZ-356: the first-school invitation journey is admitted per purpose when the manifest names it and refused when omitted', async () => {
    if (!app) throw new Error('Nest application did not initialize');
    const PLATFORM = 'identity.platform_administrator.invitation_issue';
    const ISSUE = 'identity.invitation.issue';
    const ACCEPT = 'auth.bff.setup_complete';
    const find = (id: string) => {
      const entry = entries.find((e) => e.catalogue_operation_id === id);
      if (!entry) throw new Error(`${id} missing`);
      return entry;
    };
    // The real route gates over the real admitted request. `cells` opens the
    // deny-only register-cell term (a test double of the owner step); the
    // admission term is never replaced.
    const routeGate = (id: string, cells: 'open' | 'real'): string => {
      const context = selectedContext;
      if (!context) throw new Error('no admitted request');
      const spy = jest.spyOn(identityGate, 'assertRequirementAdmitted');
      if (cells === 'open')
        spy.mockImplementation((row, admitted) => {
          if (!admitted?.has(row)) throw identityGate.operationDisabled();
        });
      try {
        const gate =
          id === PLATFORM
            ? new PlatformInvitationGate(EMPTY_RELEASE_ADMISSION)
            : new InvitationIssueGate(EMPTY_RELEASE_ADMISSION);
        gate.canActivate(context);
        return 'ADMITTED';
      } catch (error) {
        if (error instanceof DomainException) return `REFUSED:${error.code}`;
        if (error instanceof NotFoundException) {
          const body: unknown = error.getResponse();
          const code =
            typeof body === 'object' && body !== null && 'code' in body
              ? String(body.code)
              : 'other';
          return `REFUSED:${code}`;
        }
        throw error;
      } finally {
        spy.mockRestore();
      }
    };
    const journey: {
      id: string;
      principal: Principal;
      path: string;
      body: object;
      status: number;
    }[] = [
      {
        id: PLATFORM,
        principal: principalFor(find(PLATFORM)),
        path: `/api/v1/platform/tenants/${TENANT_ID}/administrator-invitations`,
        body: {},
        status: 201,
      },
      {
        id: ACCEPT,
        principal: 'NONE',
        path: '/api/v1/auth/web-session/setup/complete',
        body: {},
        status: 200,
      },
      {
        id: ISSUE,
        principal: 'SCHOOL_LEAF',
        path: '/api/v1/identity/invitations',
        body: { purpose: 'staff' },
        status: 201,
      },
    ];
    const send = (step: (typeof journey)[number]) => {
      const entry = find(step.id);
      const channel = channels(entry)[0];
      current = { entry, channel, principal: step.principal };
      reached = false;
      selectedContext = undefined;
      const call = request(app!.getHttpServer()).post(step.path);
      if (channel === 'BFF_SESSION')
        call.set('Cookie', 'bp_session=test-session-1');
      return call.send(step.body);
    };
    const saved = manifests;
    const lines: string[] = [];
    try {
      for (const step of journey) {
        manifests = saved;
        const response = await send(step);
        expect([step.id, response.status, reached]).toEqual([
          step.id,
          step.status,
          true,
        ]);
        expect(selected?.operation_id).toBe(
          executionOperationId(find(step.id).binding),
        );
        if (step.id !== ACCEPT) {
          // Named by the manifest, cells open: the real gate admits.
          expect([step.id, routeGate(step.id, 'open')]).toEqual([
            step.id,
            'ADMITTED',
          ]);
          // The register cells as committed (cell 005 PENDING, owner-only).
          expect([step.id, routeGate(step.id, 'real')]).toEqual([
            step.id,
            'REFUSED:RELEASE.OPERATION.DISABLED',
          ]);
        }
        manifests = [
          allOperationsProfile(SCHOOL_SCOPE, step.id),
          allOperationsProfile(TENANT_SCOPE, step.id),
          allOperationsProfile(
            { kind: 'PUBLICATION', publication_id: TARGET_KEY },
            step.id,
          ),
        ];
        const omitted = await send(step);
        expect([step.id, omitted.status, reached]).toEqual([
          step.id,
          503,
          false,
        ]);
        lines.push(`${step.id} named=${step.status} omitted=503`);
      }
      // One purpose, never all: the guardian purpose of the same admitted
      // route resolves to no operation and is refused with the cells open.
      manifests = saved;
      const guardian = {
        ...journey[2],
        body: { purpose: 'guardian', relationship_id: TENANT_ID },
      };
      const response = await send(guardian);
      expect(response.status).toBe(201); // the manifest decision alone
      expect(routeGate(ISSUE, 'open')).toBe(
        'REFUSED:RELEASE.OPERATION.DISABLED',
      );
      console.log(
        `FIRST_SCHOOL_INVITATION_JOURNEY ${lines.join(' ')} guardian_purpose=refused`,
      );
    } finally {
      manifests = saved;
    }
  });

  it('executes every catalogue entry/channel and matches the classified committed matrix', async () => {
    if (!app) throw new Error('Nest application did not initialize');
    const gate = app.get(ReleaseAuthorityGate);
    const denies = jest.spyOn(gate, 'deny'); // call-through, not a substituted decision
    const rows: CensusRow[] = [];
    const committed: { rows: CensusRow[] } | null = updateMode()
      ? null
      : JSON.parse(readFileSync(`${INVENTORY}.json`, 'utf8'));
    for (let index = 0; index < entries.length; index++) {
      const entry = entries[index];
      const route = routes[index];
      for (const channel of channels(entry)) {
        current = { entry, channel, principal: principalFor(entry) };
        reached = false;
        selected = undefined;
        seenChannel = null;
        matched = null;
        denies.mockClear();
        const [method, pattern] = entry.binding.split(' ');
        const path = pattern.replace(
          /:([A-Za-z0-9_]+)/g,
          (_match, name: string) =>
            name === 'table'
              ? 'students'
              : '10000000-0000-4000-8000-000000000001',
        );
        const agent = request(app.getHttpServer());
        const verb = method.toLowerCase();
        if (!['get', 'post', 'put', 'patch', 'delete'].includes(verb))
          throw new Error(`unsupported census verb ${method}`);
        const send =
          verb === 'get'
            ? agent.get(path)
            : verb === 'post'
              ? agent.post(path)
              : verb === 'put'
                ? agent.put(path)
                : verb === 'patch'
                  ? agent.patch(path)
                  : agent.delete(path);
        if (channel === 'BEARER')
          send.set('Authorization', 'Bearer test-token-1');
        if (channel === 'BFF_SESSION')
          send.set('Cookie', 'bp_session=test-session-1');
        const response = await send.send({});
        expect([entry.catalogue_operation_id, matched]).toEqual([
          entry.catalogue_operation_id,
          `${route.controller.name}.${route.handler.name}`,
        ]);
        expect(seenChannel).toBe(channel === 'NONE' ? null : channel);
        const observed = reached ? 'ADMITTED' : 'REFUSED';
        const responseCode: unknown = response.body.code;
        const code = typeof responseCode === 'string' ? responseCode : null;
        const reason =
          observed === 'ADMITTED'
            ? null
            : (denies.mock.calls.at(-1)?.[0] ?? code);
        if (reached) {
          expect(response.status).toBeGreaterThanOrEqual(200);
          expect(response.status).toBeLessThan(300);
          if (response.status === 204) expect(response.text).toBe('');
          else
            expect([
              entry.catalogue_operation_id,
              response.text.includes(MARKER),
            ]).toEqual([entry.catalogue_operation_id, true]);
          if (!isProbe(route)) {
            expect(selected?.operation_id).toBe(
              executionOperationId(entry.binding),
            );
            expect(selected?.manifest_digest).not.toBeNull();
            expect(selected?.stream_bound?.max_bytes).toBe(4096);
          }
        } else {
          expect([404, 503]).toContain(response.status);
          expect(code).not.toBeNull();
        }
        if (entry.operation_class === 'SCHEDULED_JOB') {
          expect(reached).toBe(false);
          expect(response.status).toBe(404);
          expect(code).toBe('RELEASE.OPERATION.DISABLED');
        }
        const row: CensusRow = {
          operation: entry.catalogue_operation_id,
          operation_class: entry.operation_class,
          scope: entry.scope_kind,
          binding: entry.binding,
          requirement: entry.requirement_id,
          first_release: firstRelease(entry),
          channel,
          principal: current.principal,
          observed,
          status: response.status,
          response_code: code,
          reason,
          expected: expected(entry, channel),
          ...classify(entry, channel, observed, reason),
        };
        // A changed adapter/class cannot be silently blessed, even in update mode.
        if (observed === 'ADMITTED')
          expect([row.operation, observed]).toEqual([
            row.operation,
            row.expected,
          ]);
        if (committed)
          expect({ operation: row.operation, channel, row }).toEqual({
            operation: row.operation,
            channel,
            row: committed.rows.find(
              (prior) =>
                prior.operation === row.operation && prior.channel === channel,
            ),
          });
        rows.push(row);
      }
    }
    expect(prerequisiteAuditRows.length).toBeGreaterThan(0);
    const matrix = {
      schema: 'brightpath.production-mode-admission-census.v1',
      runtime: 'production',
      catalogue_entries: entries.length,
      request_count: rows.length,
      summary: summary(rows),
      rows,
    };
    const json = `${JSON.stringify(matrix, null, 2)}\n`;
    const md = markdown(rows);
    // Authoring can target the canonical inventory explicitly; vendored inputs
    // are then refreshed only by vendor-backend-jest-inputs.mjs --write.
    const output = updateMode()
      ? (process.env.PRODUCTION_CENSUS_OUTPUT ?? INVENTORY)
      : INVENTORY;
    if (updateMode()) {
      writeFileSync(`${output}.json`, json);
      writeFileSync(`${output}.md`, md);
    }
    expect(readFileSync(`${output}.json`, 'utf8')).toBe(json);
    expect(readFileSync(`${output}.md`, 'utf8')).toBe(md);
    console.log(
      `PRODUCTION_CENSUS entries=${entries.length} requests=${rows.length} outcomes=${JSON.stringify(matrix.summary)}`,
    );
    console.log(
      `PRODUCTION_CENSUS gaps=${rows
        .filter((row) => row.classification.startsWith('GAP'))
        .map((row) => `${row.classification}:${row.operation}`)
        .join(',')}`,
    );
    console.log(
      `PRODUCTION_CENSUS designed=${rows.filter((row) => row.classification === 'DESIGNED').length} first_release_bff_admitted=${rows.filter((row) => row.first_release && row.channel === 'BFF_SESSION' && row.observed === 'ADMITTED').length}`,
    );
  }, 180_000);
});
