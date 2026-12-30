import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateCatalogueEntry } from '../common/release-operation-catalogue.helper';
import { IdentityInvitationsController } from '../identity/identity-invitations.controller';
import { RoleGrantsController } from '../auth/role-grants/role-grants.controller';
import {
  buildExecutionRegistry,
  executionOperationId,
} from '../release-authority/release-authority-execution-registry.helper';
import {
  BACKEND_ARTIFACT_MEMBER,
  RELEASE_CATALOGUE_ENTRIES,
} from './release-catalogue.entries';
import {
  handlerBindings,
  type DiscoveredController,
} from './release-catalogue-binding.helper';

/**
 * FIRST_SCHOOL_PORTAL_V1 rows 10-14 (P2 piece P1, CTO decisions OPEN-1 and
 * OPEN-2): each catalogued row has exactly one typed entry, that entry's one
 * binding is the compiled route of the handler that performs the row's effect,
 * and the installed execution registry resolves that handler to
 * `executionOperationId(binding)` at the scope the handler predicates. Row 11
 * (invitation accept) is not catalogued: its handler predicates no session
 * tenant or school, so no entry may name it and the registry declares nothing
 * for it.
 */

const invitations = IdentityInvitationsController.prototype;
const grants = RoleGrantsController.prototype;

const CONTROLLERS: readonly DiscoveredController[] = [
  {
    metatype: IdentityInvitationsController,
    handlers: [invitations.issue, invitations.accept, invitations.revoke],
  },
  {
    metatype: RoleGrantsController,
    handlers: [
      grants.list,
      grants.candidates,
      grants.issue,
      grants.revoke,
      grants.issuePlatform,
      grants.revokePlatform,
    ],
  },
];

const ROWS = [
  {
    row: 10,
    requirement: 'BP-INVITATION-ISSUE-001',
    id: 'identity.invitation.issue',
    binding: 'POST /api/v1/identity/invitations',
    controller: IdentityInvitationsController,
    handler: invitations.issue,
  },
  {
    row: 12,
    requirement: 'BP-INVITATION-REVOKE-001',
    id: 'identity.invitation.revoke',
    binding: 'POST /api/v1/identity/invitations/:id/revoke',
    controller: IdentityInvitationsController,
    handler: invitations.revoke,
  },
  {
    row: 13,
    requirement: 'BP-GRANT-ISSUE-001',
    id: 'access.role_grant.issue',
    binding: 'POST /api/v1/access/role-grants',
    controller: RoleGrantsController,
    handler: grants.issue,
  },
  {
    row: 14,
    requirement: 'BP-GRANT-REVOKE-001',
    id: 'access.role_grant.revoke',
    binding: 'POST /api/v1/access/role-grants/:id/revocations',
    controller: RoleGrantsController,
    handler: grants.revoke,
  },
] as const;

/** The generated static route inventory (scripts/generate-operation-catalogue.mjs). */
function inventoryIds(): Set<string> {
  const raw = readFileSync(
    join(__dirname, '..', '..', 'operation-catalogue.json'),
    'utf8',
  );
  const doc = JSON.parse(raw) as { operations: { id: string }[] };
  return new Set(doc.operations.map((op) => op.id));
}

const registry = buildExecutionRegistry(RELEASE_CATALOGUE_ENTRIES, CONTROLLERS);

describe('FIRST_SCHOOL_PORTAL_V1 rows 10-14 release-catalogue entries', () => {
  it.each(ROWS)(
    'row $row $requirement has exactly one tenant/school typed entry, $id',
    ({ requirement, id, binding }) => {
      const forRow = RELEASE_CATALOGUE_ENTRIES.filter(
        (e) =>
          e.requirement_id === requirement &&
          e.scope_kind === 'TENANT_SCHOOL_RESOURCE',
      );
      expect(forRow.map((e) => e.catalogue_operation_id)).toEqual([id]);
      const entry = forRow[0];
      expect(entry.binding).toBe(binding);
      expect(entry.operation_class).toBe('BUSINESS_HTTP');
      expect(entry.artifact_member).toBe(BACKEND_ARTIFACT_MEMBER);
      expect(entry.scope_kind).toBe('TENANT_SCHOOL_RESOURCE');
      expect(entry.effect_class).toBe('ZERO_OR_ONE');
      expect(entry.idempotency).toBe('INTENT_ID');
      expect(entry.acceptance_ids.length).toBeGreaterThan(0);
      expect(validateCatalogueEntry(entry)).toEqual([]);
    },
  );

  it.each(ROWS)(
    'row $row binding resolves to the registered controller route',
    ({ binding, controller, handler }) => {
      expect(handlerBindings(controller, handler)).toEqual([binding]);
      expect(inventoryIds().has(executionOperationId(binding))).toBe(true);
    },
  );

  it.each(ROWS)(
    'row $row: the execution registry declares the handler as $binding at SCHOOL scope',
    ({ binding, handler }) => {
      const definition = registry.definitions.get(handler);
      expect(definition).toBeDefined();
      expect(definition!.operation_id).toBe(executionOperationId(binding));
      expect(definition!.operation_id).toBe(`backend:${binding}`);
      expect(definition!.kind).toBe('HTTP');
      expect(definition!.scope_kind).toBe('SCHOOL');
      expect(definition!.authentication).toBe('USER');
    },
  );

  it('revoke rows depend on their own issue row, translated to binding ids', () => {
    expect(registry.definitions.get(invitations.revoke)!.dependencies).toEqual([
      'backend:POST /api/v1/identity/invitations',
    ]);
    expect(registry.definitions.get(grants.revoke)!.dependencies).toEqual([
      'backend:POST /api/v1/access/role-grants',
    ]);
  });

  it('row 11 is setup-complete only; separate invitation accept remains unlisted and undeclared', () => {
    expect(
      RELEASE_CATALOGUE_ENTRIES.filter(
        (e) => e.requirement_id === 'BP-INVITATION-ACCEPT-001',
      ).map((e) => e.binding),
    ).toEqual(['POST /api/v1/auth/web-session/setup/complete']);
    const accept = 'POST /api/v1/identity/invitations/accept';
    expect(
      handlerBindings(IdentityInvitationsController, invitations.accept),
    ).toEqual([accept]);
    expect(RELEASE_CATALOGUE_ENTRIES.some((e) => e.binding === accept)).toBe(
      false,
    );
    expect(registry.definitions.has(invitations.accept)).toBe(false);
  });

  it('OPEN-2: no two of the rows share a route, and the platform and read routes stay undeclared', () => {
    const bindings = ROWS.map((r) => r.binding);
    expect(new Set(bindings).size).toBe(bindings.length);
    for (const handler of [
      grants.list,
      grants.candidates,
      grants.issuePlatform,
      grants.revokePlatform,
    ]) {
      expect(registry.definitions.has(handler)).toBe(false);
    }
  });
});
