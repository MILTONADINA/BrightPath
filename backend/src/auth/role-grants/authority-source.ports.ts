/**
 * Feature 30 FR-046: the facts the authority source reads. A port returns
 * records, never a verdict: the rules in authority-source.rules.helper.ts
 * decide. Every shipped default answers nothing, so nothing is granted until
 * the module that owns a record binds its port.
 */
import type { Request } from 'express';
import type { BootPolicy } from '../../release-authority/release-authority.types';
import type { RoleGrantClient } from './role-grant.resolver';

export const SCHOOL_NOMINATION_SOURCE = Symbol('SCHOOL_NOMINATION_SOURCE');
export const TENANT_OWNER_RECORD_SOURCE = Symbol('TENANT_OWNER_RECORD_SOURCE');
export const TENANT_OWNER_STEP_UP_SOURCE = Symbol(
  'TENANT_OWNER_STEP_UP_SOURCE',
);
export const OPERATOR_ROSTER_SOURCE = Symbol('OPERATOR_ROSTER_SOURCE');
export const OPERATOR_ROSTER_MARK = Symbol('OPERATOR_ROSTER_MARK');

export interface SchoolNomination {
  tenantId: string;
  schoolId: string;
  family: string;
  personId: string;
  namedBy: string;
  /** The school the namer belonged to when naming. */
  namerSchoolId: string;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  revokedAt: Date | null;
}

export interface SchoolNominationSource {
  /**
   * Bound by the school approver nomination module. The binder MUST predicate
   * both the tenant and the school (FR-068): the backend bypasses RLS.
   */
  nominationsFor(
    tenantId: string,
    schoolId: string,
    family: string,
    personId: string,
    tx: RoleGrantClient,
  ): Promise<readonly SchoolNomination[]>;
}

export interface TenantOwnerRecord {
  tenantId: string;
  ownerPersonId: string;
  recordedAt: Date;
  endedAt: Date | null;
}

export interface TenantOwnerRecordSource {
  /** Bound to the stored owner record (FR-074). */
  ownerOf(
    tenantId: string,
    tx: RoleGrantClient,
  ): Promise<TenantOwnerRecord | null>;
}

export interface TenantOwnerStepUp {
  personId: string;
  tenantId: string;
  capability: string;
  factor: string;
  verifiedAt: Date;
  expiresAt: Date;
}

/** The request being decided and the instant it is decided at. */
export interface ActingSession {
  request?: Request;
  now: Date;
  /** The writing transaction, on the read after its lock only. */
  tx?: unknown;
}

export interface TenantOwnerStepUpSource {
  /** MUST answer only for the acting session of this request, else null. */
  latestStepUp(
    personId: string,
    tenantId: string,
    capability: string,
    tx: RoleGrantClient,
    acting?: ActingSession,
  ): Promise<TenantOwnerStepUp | null>;
}

export interface OperatorRoster {
  /** The signed roster envelope, byte for byte. */
  record: string;
  /** The installed, already verified release boot policy. */
  anchors: BootPolicy;
  /** ADR-007 D-CP-7: the keys revoked at runtime for this deployment. */
  revokedKeyIds: ReadonlySet<string>;
}

export interface OperatorRosterSource {
  current(tx: RoleGrantClient): Promise<OperatorRoster | null>;
}

/** FR-053: the order of one verified roster. */
export interface RosterMark {
  sequence: number;
  digest: string;
}

export interface OperatorRosterMarkStore {
  /** FR-056: the mark as it stands, null when none or unknown. Writes nothing. */
  read(tx: RoleGrantClient): Promise<RosterMark | null>;
  /**
   * Write paths only, after the signature verified. Bound to a store shared by
   * every instance. Atomically records `verified` when its sequence is higher
   * than the mark, never lowers the mark, keeps the first digest of a
   * sequence, and answers the mark as it then stands; null when unknown.
   */
  raise(verified: RosterMark, tx: RoleGrantClient): Promise<RosterMark | null>;
}

export class NoOperatorRosterMark implements OperatorRosterMarkStore {
  read(): Promise<RosterMark | null> {
    return Promise.resolve(null);
  }

  raise(): Promise<RosterMark | null> {
    return Promise.resolve(null);
  }
}

export class NoSchoolNominations implements SchoolNominationSource {
  nominationsFor(): Promise<readonly SchoolNomination[]> {
    return Promise.resolve([]);
  }
}

export class NoTenantOwnerRecords implements TenantOwnerRecordSource {
  ownerOf(): Promise<TenantOwnerRecord | null> {
    return Promise.resolve(null);
  }
}

export class NoTenantOwnerStepUp implements TenantOwnerStepUpSource {
  latestStepUp(): Promise<TenantOwnerStepUp | null> {
    return Promise.resolve(null);
  }
}

export class NoOperatorRoster implements OperatorRosterSource {
  current(): Promise<OperatorRoster | null> {
    return Promise.resolve(null);
  }
}
