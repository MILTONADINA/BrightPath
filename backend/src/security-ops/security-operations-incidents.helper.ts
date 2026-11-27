import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  hasSecurityOperationsIncidentsCapability,
  type SecurityOperationsIncidentsCapability,
} from '../common/capabilities/security-operations-incidents.capabilities';
import {
  TRACKED_ITEMS,
  evaluateIncidentAccess,
  evaluateIncidentTransition,
  projectIncidentView,
  resolveNotificationDeadline,
  validateIncidentGrant,
  type IncidentAccessGrant,
  type IncidentAccessPurpose,
  type IncidentFacts,
  type IncidentState,
  type IncidentTransitionRefusal,
  type NotificationDecision,
  type TrackedItem,
  type TrackedItemStatus,
} from '../common/graph-security-operations-incidents-policy-helper';
import type {
  PrivacyIncidentDecisionDto,
  PrivacyIncidentGrantDto,
  PrivacyIncidentItemDto,
  PrivacyIncidentListQueryDto,
  PrivacyIncidentReportDto,
  PrivacyIncidentTransitionDto,
} from './dto/security-operations-incidents.dto';

// ------------------------------------------------------------ admission

/**
 * Privacy-incident register operations admitted by the active release
 * profile. FIRST_SCHOOL_PORTAL_V1 admits none: BP-INCIDENT-MANAGE-001 is a
 * list-B row handled by the manual runbook (LB-08-RIGHTS-MANUAL, FR-013). A
 * code-level profile constant, never an environment switch.
 */
export const ENABLED_PRIVACY_INCIDENT_OPERATIONS: ReadonlySet<string> =
  new Set<string>();

export const PRIVACY_INCIDENT_OPERATION_KEY = 'privacyIncidentOperation';

/** Declares the closed-catalogue operation id a register route serves. */
export const PrivacyIncidentOperation = (operationId: string) =>
  SetMetadata(PRIVACY_INCIDENT_OPERATION_KEY, operationId);

/**
 * Answers the registered disabled-operation response (O-53-4: 404
 * RELEASE.OPERATION.DISABLED) before any domain read for every register route
 * the profile does not admit. Fails closed on an undeclared operation. The
 * log line carries the operation id only.
 */
@Injectable()
export class PrivacyIncidentProfileGuard implements CanActivate {
  private readonly logger = new Logger(PrivacyIncidentProfileGuard.name);

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const operationId = this.reflector.getAllAndOverride<string | undefined>(
      PRIVACY_INCIDENT_OPERATION_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (operationId && ENABLED_PRIVACY_INCIDENT_OPERATIONS.has(operationId)) {
      return true;
    }
    this.logger.warn(
      `Privacy-incident operation not admitted by release profile: ${operationId ?? 'undeclared'}`,
    );
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'This operation is not available in this release.',
    );
  }
}

/** Deny-by-default capability source (OWNER-GRANT-001 undecided). */
@Injectable()
export class PrivacyIncidentCapabilitySource {
  has(actorId: string, capability: SecurityOperationsIncidentsCapability) {
    return hasSecurityOperationsIncidentsCapability(actorId, capability);
  }
}

// ------------------------------------------------------------ helpers

/** Every register mutation carries an Idempotency-Key (API Requirements). */
export function requireIncidentIdempotencyKey(
  idempotencyKey: string | string[] | undefined,
  legacyKey: string | string[] | undefined,
): string {
  const raw = idempotencyKey ?? legacyKey;
  const key = Array.isArray(raw) ? raw[0] : raw;
  if (typeof key !== 'string' || key.trim().length === 0 || key.length > 255) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_REQUIRED,
      'An Idempotency-Key header is required.',
      { field: 'Idempotency-Key' },
    );
  }
  return key;
}

const digest = (value: unknown) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');

const REFUSAL_CODES: Record<IncidentTransitionRefusal, ErrorCode> = {
  TRANSITION_NOT_ALLOWED: ErrorCode.PRIVACY_INCIDENT_TRANSITION_NOT_ALLOWED,
  STATE_CONFLICT: ErrorCode.PRIVACY_INCIDENT_STATE_CONFLICT,
  ACCOUNT_UNVERIFIED: ErrorCode.PRIVACY_INCIDENT_TRANSITION_NOT_ALLOWED,
  AUTHORITY_DECISION_PENDING: ErrorCode.PRIVACY_INCIDENT_TRANSITION_NOT_ALLOWED,
  INCIDENT_NOT_CLOSABLE: ErrorCode.PRIVACY_INCIDENT_TRANSITION_NOT_ALLOWED,
};

type IncidentRow = Prisma.privacy_incidentsGetPayload<object>;

const notFound = () =>
  new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Incident not found.');

const initialItems = (): Record<TrackedItem, TrackedItemStatus> =>
  Object.fromEntries(TRACKED_ITEMS.map((k) => [k, 'UNRESOLVED'])) as Record<
    TrackedItem,
    TrackedItemStatus
  >;

function toFacts(row: IncidentRow): IncidentFacts {
  const decision = row.notification_decision as
    (Omit<NotificationDecision, 'decidedAt'> & { decidedAt: string }) | null;
  return {
    state: row.state as IncidentState,
    version: row.version,
    suspectedOrConfirmed:
      row.suspected_or_confirmed as IncidentFacts['suspectedOrConfirmed'],
    accountVerified: row.account_verified,
    scopeUncertain: row.scope_uncertain,
    items: {
      ...initialItems(),
      ...(row.tracked_items as object),
    } as IncidentFacts['items'],
    itemExceptions: row.item_exceptions as IncidentFacts['itemExceptions'],
    notificationDecision: decision
      ? { ...decision, decidedAt: new Date(decision.decidedAt) }
      : null,
  };
}

function toGrant(row: {
  id: string;
  incident_id: string;
  grantee_id: string;
  granted_by: string;
  purposes: string[];
  content_tenant_id: string | null;
  content_organization_id: string | null;
  expires_at: Date;
  revoked_at: Date | null;
}): IncidentAccessGrant {
  return {
    grantId: row.id,
    incidentId: row.incident_id,
    granteeId: row.grantee_id,
    grantedBy: row.granted_by,
    purposes: row.purposes as IncidentAccessPurpose[],
    contentScope:
      row.content_tenant_id && row.content_organization_id
        ? {
            tenantId: row.content_tenant_id,
            organizationId: row.content_organization_id,
          }
        : null,
    expiresAt: row.expires_at,
    revokedAt: row.revoked_at,
  };
}

// ------------------------------------------------------------ service

/**
 * Feature 81 US-81.5 / US-81.6 privacy-incident register. Control-plane
 * class: incidents carry no tenant_id; every read and write is predicated on
 * the incident id AND a live, time-bounded grant for the calling actor. No
 * method reads school content. Lifecycle decisions come only from the D2
 * policy helper; deadlines stay UNDECIDED until counsel supplies a
 * jurisdiction policy (LB-08), so none is ever invented.
 */
@Injectable()
export class SecurityOperationsIncidentsHelper {
  constructor(
    private readonly prisma: PrismaService,
    private readonly capabilities: PrivacyIncidentCapabilitySource,
  ) {}

  private requireCapability(
    actorId: string,
    cap: SecurityOperationsIncidentsCapability,
  ) {
    if (!this.capabilities.has(actorId, cap)) {
      throw new DomainException(
        ErrorCode.OPERATION_NOT_PERMITTED,
        'Not permitted.',
      );
    }
  }

  /** Live grants of this actor for this incident (exact predicates). */
  private async grantsFor(actorId: string, incidentId: string, now: Date) {
    const rows = await this.prisma.privacy_incident_access_grants.findMany({
      where: {
        incident_id: incidentId,
        grantee_id: actorId,
        revoked_at: null,
        expires_at: { gt: now },
      },
      take: 20,
    });
    return rows.map(toGrant);
  }

  /** Grant check first; a denial is audited and never discloses existence. */
  private async authorize(
    actorId: string,
    incidentId: string,
    purpose: IncidentAccessPurpose,
    now: Date,
  ): Promise<IncidentRow> {
    const verdict = evaluateIncidentAccess({
      actorId,
      incidentId,
      purpose,
      grants: await this.grantsFor(actorId, incidentId, now),
      now,
    });
    const row = verdict.allowed
      ? await this.prisma.privacy_incidents.findUnique({
          where: { id: incidentId },
        })
      : null;
    if (verdict.allowed && row) return row;
    const exists = await this.prisma.privacy_incidents.count({
      where: { id: incidentId },
    });
    if (exists > 0) {
      await this.prisma.privacy_incident_events.create({
        data: {
          incident_id: incidentId,
          kind: 'ACCESS_DENIED',
          outcome: 'REFUSED',
          refusal_code: 'NO_LIVE_GRANT',
          actor_id: actorId,
          reason: purpose,
        },
      });
    }
    throw notFound();
  }

  private view(row: IncidentRow, now: Date) {
    // No jurisdiction policy store exists yet (LB-08): the deadline basis
    // stays UNDECIDED and the decision is routed to the competent authority.
    const deadline = resolveNotificationDeadline({
      policy: null,
      dataClass: 'unclassified',
      harm: row.harm as 'CONFIRMED' | 'UNCERTAIN' | 'UNLIKELY',
      clockOriginAt: row.clock_origin_at,
    });
    return {
      id: row.id,
      version: row.version,
      ...projectIncidentView(toFacts(row), deadline, null, now),
      routeTo: deadline.routeTo,
    };
  }

  async list(
    actorId: string,
    query: PrivacyIncidentListQueryDto,
    now = new Date(),
  ) {
    const limit = Math.min(query.limit ?? 25, 100);
    const grants = await this.prisma.privacy_incident_access_grants.findMany({
      where: {
        grantee_id: actorId,
        revoked_at: null,
        expires_at: { gt: now },
        purposes: { has: 'VIEW_INCIDENT' },
        ...(query.cursor ? { incident_id: { gt: query.cursor } } : {}),
      },
      select: { incident_id: true },
      distinct: ['incident_id'],
      orderBy: { incident_id: 'asc' },
      take: limit + 1,
    });
    const ids = grants.slice(0, limit).map((g) => g.incident_id);
    const rows = await this.prisma.privacy_incidents.findMany({
      where: { id: { in: ids } },
      orderBy: { id: 'asc' },
      take: limit,
    });
    return {
      data: rows.map((r) => this.view(r, now)),
      meta: {
        limit,
        hasMore: grants.length > limit,
        nextCursor: grants.length > limit ? ids[ids.length - 1] : null,
      },
    };
  }

  async get(actorId: string, incidentId: string, now = new Date()) {
    return this.view(
      await this.authorize(actorId, incidentId, 'VIEW_INCIDENT', now),
      now,
    );
  }

  async report(actorId: string, dto: PrivacyIncidentReportDto, key: string) {
    this.requireCapability(actorId, 'privacy_incident.register.report');
    const existing = await this.prisma.privacy_incidents.findUnique({
      where: { intent_id: dto.intent_id },
    });
    if (existing) {
      if (
        existing.reported_by !== actorId ||
        existing.summary !== dto.summary
      ) {
        throw new DomainException(
          ErrorCode.RESOURCE_ALREADY_EXISTS,
          'This intent was already used for a different report.',
        );
      }
      return {
        id: existing.id,
        version: existing.version,
        state: existing.state,
      };
    }
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.privacy_incidents.create({
        data: {
          intent_id: dto.intent_id,
          summary: dto.summary,
          reported_by: actorId,
          tracked_items: initialItems(),
        },
      });
      await tx.privacy_incident_events.create({
        data: {
          incident_id: row.id,
          kind: 'REPORT',
          to_state: 'REPORTED',
          outcome: 'APPLIED',
          actor_id: actorId,
          idempotency_key: key,
          request_digest: digest(dto),
        },
      });
      return { id: row.id, version: row.version, state: row.state };
    });
  }

  /** Same key + same request replays; same key + different request is 409. */
  private async replay(incidentId: string, key: string, requestDigest: string) {
    const prior = await this.prisma.privacy_incident_events.findFirst({
      where: { incident_id: incidentId, idempotency_key: key },
    });
    if (!prior) return false;
    if (prior.request_digest !== requestDigest) {
      throw new DomainException(
        ErrorCode.PRIVACY_INCIDENT_IDEMPOTENCY_CONFLICT,
        'This Idempotency-Key was already used with a different request.',
      );
    }
    return true;
  }

  private async refuse(
    incidentId: string,
    actorId: string,
    from: string,
    to: string | null,
    refusal: IncidentTransitionRefusal,
    unresolvedItems: TrackedItem[],
  ): Promise<never> {
    await this.prisma.privacy_incident_events.create({
      data: {
        incident_id: incidentId,
        kind: 'REFUSAL',
        from_state: from,
        to_state: to,
        outcome: 'REFUSED',
        refusal_code: refusal,
        actor_id: actorId,
      },
    });
    throw new DomainException(REFUSAL_CODES[refusal], 'Transition refused.', {
      refusal,
      unresolvedItems,
    });
  }

  /** Optimistic write bound to baseVersion; a lost race is STATE_CONFLICT. */
  private async commit(
    row: IncidentRow,
    actorId: string,
    data: Prisma.privacy_incidentsUpdateManyMutationInput,
    event: Omit<
      Prisma.privacy_incident_eventsUncheckedCreateInput,
      'incident_id' | 'actor_id'
    >,
    now: Date,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.privacy_incidents.updateMany({
        where: { id: row.id, version: row.version },
        data: { ...data, version: { increment: 1 }, updated_at: now },
      });
      if (updated.count !== 1) {
        throw new DomainException(
          ErrorCode.PRIVACY_INCIDENT_STATE_CONFLICT,
          'Stale version.',
          {
            refusal: 'STATE_CONFLICT',
          },
        );
      }
      await tx.privacy_incident_events.create({
        data: { ...event, incident_id: row.id, actor_id: actorId },
      });
      const fresh = await tx.privacy_incidents.findUniqueOrThrow({
        where: { id: row.id },
      });
      return this.view(fresh, now);
    });
  }

  async transition(
    actorId: string,
    incidentId: string,
    dto: PrivacyIncidentTransitionDto,
    key: string,
    now = new Date(),
  ) {
    const row = await this.authorize(
      actorId,
      incidentId,
      'HANDLE_INCIDENT',
      now,
    );
    const requestDigest = digest(dto);
    if (await this.replay(incidentId, key, requestDigest))
      return this.view(row, now);
    const facts = toFacts(row);
    // The account is verified only by evidence presented on the step out of
    // EVIDENCE; nothing else (and no client flag) marks it verified.
    const verified =
      facts.accountVerified ||
      (row.state === 'EVIDENCE' && !!dto.evidence_digest);
    const verdict = evaluateIncidentTransition(
      { ...facts, accountVerified: verified },
      dto.to,
      dto.baseVersion,
    );
    if (!verdict.allowed && verdict.refusal) {
      return this.refuse(
        incidentId,
        actorId,
        row.state,
        dto.to,
        verdict.refusal,
        verdict.unresolvedItems,
      );
    }
    const reopened = dto.to === 'ASSESSMENT' && row.state !== 'EVIDENCE';
    return this.commit(
      row,
      actorId,
      {
        state: dto.to,
        account_verified: verified,
        // Scope widening reopens assessment; prior notification facts stay in
        // the event history and are not edited.
        ...(reopened ? { notification_decision: Prisma.DbNull } : {}),
      },
      {
        kind: 'TRANSITION',
        from_state: row.state,
        to_state: dto.to,
        outcome: 'APPLIED',
        reason: dto.reason ?? null,
        evidence_digest: dto.evidence_digest ?? null,
        idempotency_key: key,
        request_digest: requestDigest,
      },
      now,
    );
  }

  async setItem(
    actorId: string,
    incidentId: string,
    dto: PrivacyIncidentItemDto,
    key: string,
    now = new Date(),
  ) {
    const row = await this.authorize(
      actorId,
      incidentId,
      'HANDLE_INCIDENT',
      now,
    );
    const requestDigest = digest(dto);
    if (await this.replay(incidentId, key, requestDigest))
      return this.view(row, now);
    if (dto.baseVersion !== row.version) {
      return this.refuse(
        incidentId,
        actorId,
        row.state,
        null,
        'STATE_CONFLICT',
        [],
      );
    }
    if (row.state === 'CLOSED') {
      return this.refuse(
        incidentId,
        actorId,
        row.state,
        null,
        'TRANSITION_NOT_ALLOWED',
        [],
      );
    }
    const items = { ...(row.tracked_items as object), [dto.item]: dto.status };
    const exceptions: Record<string, string> = {
      ...(row.item_exceptions as Record<string, string>),
    };
    if (dto.status === 'LAWFULLY_EXCEPTED' && dto.exception_ref) {
      exceptions[dto.item] = dto.exception_ref;
    } else {
      delete exceptions[dto.item];
    }
    return this.commit(
      row,
      actorId,
      {
        tracked_items: items,
        item_exceptions: exceptions,
        ...(dto.item === 'scope'
          ? { scope_uncertain: dto.status !== 'RESOLVED' }
          : {}),
      },
      {
        kind: 'ITEM',
        from_state: row.state,
        to_state: row.state,
        outcome: 'APPLIED',
        reason: `${dto.item}:${dto.status}`,
        idempotency_key: key,
        request_digest: requestDigest,
      },
      now,
    );
  }

  /** The competent authority's decision, recorded by a capable handler. */
  async recordDecision(
    actorId: string,
    incidentId: string,
    dto: PrivacyIncidentDecisionDto,
    key: string,
    now = new Date(),
  ) {
    this.requireCapability(actorId, 'privacy_incident.decision.record');
    const row = await this.authorize(
      actorId,
      incidentId,
      'HANDLE_INCIDENT',
      now,
    );
    const requestDigest = digest(dto);
    if (await this.replay(incidentId, key, requestDigest))
      return this.view(row, now);
    if (dto.baseVersion !== row.version) {
      return this.refuse(
        incidentId,
        actorId,
        row.state,
        null,
        'STATE_CONFLICT',
        [],
      );
    }
    if (row.state !== 'NOTIFICATION_DECISION') {
      return this.refuse(
        incidentId,
        actorId,
        row.state,
        null,
        'TRANSITION_NOT_ALLOWED',
        [],
      );
    }
    const decision = {
      authorityRef: dto.authority_ref,
      jurisdictionProfileVersion: dto.jurisdiction_profile_version,
      decision: dto.decision,
      recipients: dto.recipients,
      contentRef: dto.content_ref ?? null,
      decidedAt: now.toISOString(),
    };
    return this.commit(
      row,
      actorId,
      { notification_decision: decision },
      {
        kind: 'DECISION',
        from_state: row.state,
        to_state: row.state,
        outcome: 'APPLIED',
        // The decision facts survive a later reopen (which clears the live
        // column) in this append-only record.
        reason:
          `${dto.decision} by ${dto.authority_ref} under ${dto.jurisdiction_profile_version}; recipients=${dto.recipients.length}`.slice(
            0,
            1000,
          ),
        evidence_digest: digest(decision),
        idempotency_key: key,
        request_digest: requestDigest,
      },
      now,
    );
  }

  /** FR-013: issue a time-bounded, purpose-bound, audited grant. */
  async issueGrant(
    actorId: string,
    incidentId: string,
    dto: PrivacyIncidentGrantDto,
    key: string,
    now = new Date(),
  ) {
    this.requireCapability(actorId, 'privacy_incident.grant.issue');
    const incident = await this.prisma.privacy_incidents.findUnique({
      where: { id: incidentId },
    });
    if (!incident) throw notFound();
    const requestDigest = digest(dto);
    if (await this.replay(incidentId, key, requestDigest)) {
      const prior = await this.prisma.privacy_incident_access_grants.findUnique(
        {
          where: { intent_id: dto.intent_id },
        },
      );
      if (prior) return { grantId: prior.id, expiresAt: prior.expires_at };
    }
    // FR-013: the school-content scope of a grant must be derived from the
    // incident's recorded scope, never selected by the caller. The register has
    // no scope write path yet, so a content grant is refused and any body ids
    // are ignored (open question: content-scope derivation).
    if (dto.purposes.includes('READ_SCHOOL_CONTENT')) {
      throw new DomainException(
        ErrorCode.PRIVACY_INCIDENT_GRANT_INVALID,
        'Grant refused.',
        {
          reason: 'content_scope_not_derivable',
        },
      );
    }
    const contentScope: { tenantId: string; organizationId: string } | null =
      null;
    const check = validateIncidentGrant(
      {
        granteeId: dto.grantee_id,
        grantedBy: actorId,
        expiresAt: new Date(dto.expires_at),
        purposes: dto.purposes,
        contentScope,
      },
      now,
    );
    if (!check.valid) {
      throw new DomainException(
        ErrorCode.PRIVACY_INCIDENT_GRANT_INVALID,
        'Grant refused.',
        {
          reason: check.reason,
        },
      );
    }
    return this.prisma.$transaction(async (tx) => {
      const grant = await tx.privacy_incident_access_grants.create({
        data: {
          intent_id: dto.intent_id,
          incident_id: incidentId,
          grantee_id: dto.grantee_id,
          granted_by: actorId,
          purposes: dto.purposes,
          content_tenant_id: null,
          content_organization_id: null,
          reason: dto.reason,
          expires_at: new Date(dto.expires_at),
        },
      });
      await tx.privacy_incident_events.create({
        data: {
          incident_id: incidentId,
          kind: 'GRANT',
          outcome: 'APPLIED',
          actor_id: actorId,
          reason: `${dto.purposes.join(',')} until ${dto.expires_at}`,
          idempotency_key: key,
          request_digest: requestDigest,
        },
      });
      return { grantId: grant.id, expiresAt: grant.expires_at };
    });
  }
}
