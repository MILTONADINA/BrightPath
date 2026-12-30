/**
 * Feature 14 FR-013 / BP-BLUEPRINT-0038-R01-AC-001 and ADR-006 (school
 * authorization scope): pure shape validation of a tenant's organization
 * topology and the exact group listing.
 *
 *  - A standalone tenant has one root organization that is itself the leaf,
 *    with exactly one school profile paired to it.
 *  - A group tenant has one root organization of kind GROUP; each school is a
 *    direct, non-group leaf child of that root paired to exactly one school
 *    profile in the same tenant.
 *  - A group root is never a leaf, a cross-tenant leaf/school pair is refused,
 *    and a duplicate pair (one leaf or one school used twice) is refused.
 *  - Listing a root traverses only its direct school leaves.
 *
 * SHAPE ONLY. LB-06-F07 decided standalone-only for production: the
 * provisioning service still refuses topology GROUP before any write
 * (SUPPORTED_PROVISIONING_TOPOLOGIES). Nothing here enables GROUP.
 */

export type TopologyOrganizationKind = 'GROUP' | 'SCHOOL';

export interface TopologyOrganization {
  id: string;
  tenant_id: string;
  kind: TopologyOrganizationKind;
  parent_organization_id: string | null;
}

export interface TopologySchoolPair {
  school_id: string;
  tenant_id: string;
  organization_id: string;
}

export interface TenantTopologyInput {
  tenantId: string;
  topology: 'STANDALONE' | 'GROUP';
  rootId: string;
  organizations: readonly TopologyOrganization[];
  pairs: readonly TopologySchoolPair[];
}

export type TopologyRejection =
  | 'ROOT_MISSING'
  | 'ROOT_NOT_TOP_LEVEL'
  | 'ROOT_KIND_MISMATCH'
  | 'CROSS_TENANT_ORGANIZATION'
  | 'CROSS_TENANT_PAIR'
  | 'GROUP_ROOT_AS_LEAF'
  | 'LEAF_NOT_DIRECT_CHILD'
  | 'NESTED_GROUP'
  | 'DUPLICATE_LEAF_PAIR'
  | 'DUPLICATE_SCHOOL_PAIR'
  | 'UNPAIRED_LEAF'
  | 'UNKNOWN_PAIR_ORGANIZATION'
  | 'NO_LEAF';

export type TopologyVerdict =
  { ok: true; leafIds: string[] } | { ok: false; reason: TopologyRejection };

function reject(reason: TopologyRejection): TopologyVerdict {
  return { ok: false, reason };
}

/** Validate a whole topology; the first violated rule is returned. */
export function validateTenantTopology(
  input: TenantTopologyInput,
): TopologyVerdict {
  const byId = new Map(input.organizations.map((org) => [org.id, org]));
  const root = byId.get(input.rootId);
  if (!root) return reject('ROOT_MISSING');
  if (input.organizations.some((org) => org.tenant_id !== input.tenantId)) {
    return reject('CROSS_TENANT_ORGANIZATION');
  }
  if (root.parent_organization_id !== null) return reject('ROOT_NOT_TOP_LEVEL');
  const expectedRootKind: TopologyOrganizationKind =
    input.topology === 'GROUP' ? 'GROUP' : 'SCHOOL';
  if (root.kind !== expectedRootKind) return reject('ROOT_KIND_MISMATCH');

  for (const org of input.organizations) {
    if (org.id === root.id) continue;
    if (input.topology === 'STANDALONE') return reject('LEAF_NOT_DIRECT_CHILD');
    if (org.kind === 'GROUP') return reject('NESTED_GROUP');
    if (org.parent_organization_id !== root.id)
      return reject('LEAF_NOT_DIRECT_CHILD');
  }

  const seenLeaves = new Set<string>();
  const seenSchools = new Set<string>();
  for (const pair of input.pairs) {
    const leaf = byId.get(pair.organization_id);
    if (!leaf) return reject('UNKNOWN_PAIR_ORGANIZATION');
    if (
      pair.tenant_id !== input.tenantId ||
      leaf.tenant_id !== pair.tenant_id
    ) {
      return reject('CROSS_TENANT_PAIR');
    }
    if (leaf.kind === 'GROUP') return reject('GROUP_ROOT_AS_LEAF');
    if (seenLeaves.has(leaf.id)) return reject('DUPLICATE_LEAF_PAIR');
    if (seenSchools.has(pair.school_id)) return reject('DUPLICATE_SCHOOL_PAIR');
    seenLeaves.add(leaf.id);
    seenSchools.add(pair.school_id);
  }

  const leafIds = listDirectSchoolLeaves(input.rootId, input.organizations);
  if (leafIds.length === 0) return reject('NO_LEAF');
  if (leafIds.some((id) => !seenLeaves.has(id))) return reject('UNPAIRED_LEAF');
  return { ok: true, leafIds };
}

/**
 * The exact leaf set a root's listing may traverse: its direct SCHOOL
 * children (never grandchildren, never another root's leaves), or the root
 * itself when it is a standalone school leaf (the one-leaf case).
 */
export function listDirectSchoolLeaves(
  rootId: string,
  organizations: readonly TopologyOrganization[],
): string[] {
  const root = organizations.find((org) => org.id === rootId);
  if (!root) return [];
  if (root.kind === 'SCHOOL') {
    return root.parent_organization_id === null ? [root.id] : [];
  }
  return organizations
    .filter(
      (org) =>
        org.kind === 'SCHOOL' &&
        org.parent_organization_id === root.id &&
        org.tenant_id === root.tenant_id,
    )
    .map((org) => org.id);
}

/** Leaf-school pairs reachable from a root listing, same tenant only. */
export function listRootSchoolPairs(
  rootId: string,
  organizations: readonly TopologyOrganization[],
  pairs: readonly TopologySchoolPair[],
): TopologySchoolPair[] {
  const root = organizations.find((org) => org.id === rootId);
  if (!root) return [];
  const leaves = new Set(listDirectSchoolLeaves(rootId, organizations));
  return pairs.filter(
    (pair) =>
      leaves.has(pair.organization_id) && pair.tenant_id === root.tenant_id,
  );
}
