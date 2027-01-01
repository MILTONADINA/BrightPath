import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  type ActorOrganizationScope,
  assertScopeCoversOrganization,
} from '../common/organization-scope.helper';
import { INSTITUTION_LEAF_TYPE } from '../organization/organization-institutions-taxonomy.constants';
import type { TenancyLifecycleSchoolCreateResponseDto } from './dto/school-create.dto';
import {
  GROUP_ROOT_TYPE,
  loadTenantNode,
  type TopologyNode,
} from './school-move.helper';

/**
 * ADR-006 items 2, 3 and 9: a school leaf is created only directly under a
 * group root of the caller's tenant (the node was read with the tenant
 * predicate, so a cross-tenant parent is already "not found"). No deeper
 * nesting is created by implication.
 */
export async function loadGroupRootForCreate(
  tx: Prisma.TransactionClient,
  tenantId: string,
  groupRootId: string,
): Promise<TopologyNode> {
  const root = await loadTenantNode(tx, tenantId, groupRootId, 'Group');
  if (root.type !== GROUP_ROOT_TYPE || root.parent_organization_id !== null) {
    throw new DomainException(
      ErrorCode.SCHOOL_CREATE_PARENT_INVALID,
      'A school can only be created directly under a group of your organization',
      {
        reason:
          root.type !== GROUP_ROOT_TYPE
            ? 'PARENT_NOT_GROUP_ROOT'
            : 'PARENT_NOT_ROOT',
      },
    );
  }
  return root;
}

/**
 * FR-014 "partial owner authorization is refused": the caller's
 * route-authorizing role rows must cover the group root itself. A school-scoped
 * grant in a sibling leaf never authorizes creating a new leaf in the group.
 */
export function assertGroupOwnerAuthority(
  scope: ActorOrganizationScope,
  groupRootId: string,
): void {
  assertScopeCoversOrganization(scope, groupRootId, 'that group');
}

export interface PairInput {
  tenantId: string;
  groupRootId: string;
  displayName: string;
  schoolType: string;
  contact?: Pick<
    import('./dto/school-create.dto').TenancyLifecycleCreateSchoolDto,
    'address' | 'phone' | 'email' | 'city' | 'country'
  >;
  /** Validated closed-vocabulary level, or null (fail closed). */
  institutionLevel: string | null;
}

/**
 * Insert the leaf organization and its single school profile inside the
 * caller's transaction. A failed profile insert throws and the transaction
 * rolls the leaf back, so no orphan topology can remain (SCHOOL-SCOPE-AC-001).
 * The profile carries the same tenant; `schools.organization_id` is unique, so
 * a second profile for the leaf is impossible at the database.
 */
export async function insertLeafProfilePair(
  tx: Prisma.TransactionClient,
  input: PairInput,
): Promise<{ organizationId: string; schoolId: string }> {
  const now = new Date();
  const leaf = await tx.organizations.create({
    data: {
      tenant_id: input.tenantId,
      parent_organization_id: input.groupRootId,
      name: input.displayName,
      type: INSTITUTION_LEAF_TYPE,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    select: { id: true },
  });
  const profile = await tx.schools.create({
    data: {
      tenant_id: input.tenantId,
      organization_id: leaf.id,
      name: input.displayName,
      type: input.schoolType,
      level: input.institutionLevel,
      ...input.contact,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    select: { id: true },
  });
  return { organizationId: leaf.id, schoolId: profile.id };
}

interface CreationRow {
  id: string;
  tenant_id: string;
  group_root_id: string;
  organization_id: string;
  school_id: string;
  display_name: string;
  school_type: string;
  intent_id: string;
  created_at: Date;
}

/** Response projection: the creation fact only, never another tenant's data. */
export function projectCreation(
  row: CreationRow,
): TenancyLifecycleSchoolCreateResponseDto {
  return {
    id: row.id,
    tenant_id: row.tenant_id,
    group_root_id: row.group_root_id,
    organization_id: row.organization_id,
    school_id: row.school_id,
    display_name: row.display_name,
    school_type: row.school_type,
    intent_id: row.intent_id,
    created_at: row.created_at,
  };
}
