import type {
  ApproverGrantsLifecycle,
  NominationInput,
} from '../approver-grants/approver-grants-lifecycle.helper';
import type { PrincipalCapabilitiesIssueGrantDto } from './dto/principal-capabilities.dto';
import type { PrincipalActor } from './principal-capabilities.guard';
import type { PrincipalCapabilitiesService } from './principal-capabilities.service';
import { issueGrantIn } from './principal-grant-issue.helper';
import type { PrincipalGrantTransitionsService } from './principal-grant-transitions.service';
import type { RoleGrantIssueDto } from './role-grants/dto/role-grants.dto';
import {
  issueRoleGrant,
  writeRoleGrant,
  type RoleGrantWrite,
} from './role-grants/role-grant-issue.helper';
import type { RoleGrantActor } from './role-grants/role-grant-rules.helper';

/**
 * Every function that gives, puts back or narrows a grant of a person at a
 * tenant or a school. The letter-case table walks exactly these entries
 * (feature-30 FR-034): a new writer is added here, and the table then fails
 * until it drives it. Platform-scope writers name no tenant or school and are
 * not listed; endings (exit, erasure) give no duty.
 */
export const GRANT_WRITERS = Object.freeze({
  writeRoleGrant,
  issueRoleGrant,
  issueGrantIn,
  issueGrant: (
    service: PrincipalCapabilitiesService,
    ...args: Parameters<PrincipalCapabilitiesService['issue']>
  ) => service.issue(...args),
  naming: (
    lifecycle: ApproverGrantsLifecycle,
    ...args: Parameters<ApproverGrantsLifecycle['issue']>
  ) => lifecycle.issue(...args),
  reinstate: (
    service: PrincipalGrantTransitionsService,
    ...args: Parameters<PrincipalGrantTransitionsService['reinstate']>
  ) => service.reinstate(...args),
  narrow: (
    service: PrincipalGrantTransitionsService,
    ...args: Parameters<PrincipalGrantTransitionsService['narrow']>
  ) => service.narrow(...args),
});

/** The fields of an input type that carry an id. */
type IdField<T> = Extract<
  keyof T,
  `${string}Id` | `${string}_id` | `${string}By`
>;
/** 'record' is a grant or intent id: no tenant, school or person. */
type IdKind = 'tenant' | 'school' | 'person' | 'record';
type Ids<T extends string> = Record<T, IdKind>;
type Caller<T> = `actor.${IdField<T> & string}`;

const actor = {
  'actor.tenantId': 'tenant',
  'actor.principalId': 'person',
} as const;
const body = {
  ...actor,
  intent_id: 'record',
  principal_id: 'person',
  organization_id: 'school',
} as const;

/**
 * Each id each writer is given. The types make the list complete: an id field
 * added to an input does not compile until it is listed, and a listed tenant,
 * school or person id must be walked by the table.
 */
export const GRANT_WRITER_IDS = Object.freeze({
  writeRoleGrant: {
    tenantId: 'tenant',
    organizationId: 'school',
    principalId: 'person',
    grantedBy: 'person',
    intentId: 'record',
  } satisfies Ids<IdField<RoleGrantWrite>>,
  issueRoleGrant: {
    ...body,
    tenant_id: 'tenant',
  } satisfies Ids<IdField<RoleGrantIssueDto> | Caller<RoleGrantActor>>,
  issueGrantIn: body satisfies Ids<
    IdField<PrincipalCapabilitiesIssueGrantDto> | Caller<PrincipalActor>
  >,
  issueGrant: body satisfies Ids<
    IdField<PrincipalCapabilitiesIssueGrantDto> | Caller<PrincipalActor>
  >,
  naming: {
    ...actor,
    organizationId: 'school',
    personId: 'person',
    intentId: 'record',
    supersedesGrantId: 'record',
  } satisfies Ids<IdField<NominationInput> | Caller<PrincipalActor>>,
  // The school and person of these two come from the grant row.
  reinstate: actor satisfies Ids<Caller<PrincipalActor>>,
  narrow: actor satisfies Ids<Caller<PrincipalActor>>,
});
