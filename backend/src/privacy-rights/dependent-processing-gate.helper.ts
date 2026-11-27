/**
 * Feature 83 FR-008 / FR-017, US-83.5 / US-83.10
 * (BP-BLUEPRINT-0434-CONSENT-001, BP-RIGHTS-RESTRICT-001): the per-item stop
 * boundary for dependent jobs and provider dispatch.
 *
 * Called for ONE subject item immediately before a provider send. It answers a
 * closed verdict {run, code, exceptions[]}:
 *
 * 1. Restriction boundary (FR-017). Every active restriction for the subject
 *    inside the tenant (and school, when the caller knows it) is evaluated on
 *    its own through the pure `restrictionBoundary` policy. An exception admits
 *    the item only against the restriction that names it, for that exact
 *    operation (least privilege): one excepted restriction never excuses a
 *    second restriction that has no exception. Exceptions are returned by kind
 *    (SAFETY / LEGAL_HOLD / RECONCILIATION) and reference, never inferred.
 * 2. Queued consent re-check (FR-008), only when the item carries a consent
 *    purpose. The operation must be in the reviewed consent-purpose registry
 *    with the same purpose; the ledger is then re-read through
 *    ConsentQueuedRecheckService so only the scope captured at enqueue runs.
 *
 * DENY BY DEFAULT:
 * - neither the feature spec nor BLUEPRINT.md maps any notification category,
 *   SMS broadcast or push to a processing purpose or data class. An item whose
 *   purpose/data class is undeclared therefore STOPS whenever its subject has
 *   any active restriction in scope (PRIVACY.PURPOSE.UNDECLARED). OPEN
 *   QUESTION (owner/counsel): the purpose and data-class catalogue for
 *   notification categories (grade, fee, announcement, attendance) and SMS
 *   broadcasts, and which of them qualify for a SAFETY exception.
 * - the consent-purpose registry is empty, so any consent-carrying item stops
 *   with CONSENT.PURPOSE.UNREGISTERED.
 * - any lookup error stops the item (PRIVACY.GATE.LOOKUP_FAILED).
 *
 * Restriction reads are a STOP check: when the caller cannot name the school
 * the read is tenant-wide, which can only stop more items, never admit one or
 * disclose another school's row (the verdict carries no row id).
 *
 * Logs carry bounded tokens only (code, channel); no subject, tenant or row id.
 */
import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  ConsentQueuedRecheckService,
  QueuedConsentItem,
} from '../consents/consent-queued-recheck.service';
import {
  APPROVED_CONSENT_PURPOSES,
  CONSENT_PURPOSE_REGISTRY,
  ConsentPurposeEntry,
} from '../consents/consent-purpose-registry';
import type { ConsentDefect } from './consent-scope.helper';
import {
  RESTRICTION_EXCEPTION_KINDS,
  RestrictionExceptionKind,
  RestrictionView,
  restrictionBoundary,
} from './rights-fulfilment.helper';

export const DEPENDENT_DISPATCH_CHANNELS = [
  'notification',
  'sms',
  'email',
  'push',
] as const;
export type DependentDispatchChannel =
  (typeof DEPENDENT_DISPATCH_CHANNELS)[number];

/** Purpose and data class the dependent operation processes (declared). */
export interface DependentProcessingDeclaration {
  readonly operation: string;
  readonly purpose: string;
  readonly dataClasses: readonly string[];
}

/** Consent scope captured when the item was queued, plus its operation. */
export interface DependentConsentDeclaration extends QueuedConsentItem {
  readonly operation: string;
}

/** The privacy identity of one item about to be dispatched. */
export interface DependentDispatchSubject {
  /** processing_restrictions.subject_ref of the person processed. */
  readonly subjectRef: string;
  readonly organizationId?: string | null;
  /** Undeclared means: stop whenever any restriction is active in scope. */
  readonly processing?: DependentProcessingDeclaration | null;
  readonly consent?: DependentConsentDeclaration | null;
}

export interface DependentDispatchItem {
  readonly tenantId: string | null | undefined;
  readonly channel: DependentDispatchChannel;
  /** null: the dispatch is bound to no subject identity (raw destination). */
  readonly subject: DependentDispatchSubject | null;
}

export type DependentProcessingCode =
  | 'PRIVACY.DISPATCH.ADMITTED'
  | 'PRIVACY.DISPATCH.SUBJECT_UNBOUND'
  | 'PRIVACY.RESTRICTION.ACTIVE'
  | 'PRIVACY.PURPOSE.UNDECLARED'
  | 'PRIVACY.SCOPE.UNRESOLVED'
  | 'PRIVACY.GATE.LOOKUP_FAILED'
  | 'CONSENT.PURPOSE.UNREGISTERED'
  | 'CONSENT.QUEUE.SCOPE_CHANGED'
  | ConsentDefect;

export interface NamedProcessingException {
  readonly source: 'RESTRICTION' | 'CONSENT';
  readonly kind: RestrictionExceptionKind | 'LAWFUL_EXCEPTION';
  readonly ref: string;
}

export interface DependentProcessingVerdict {
  readonly run: boolean;
  readonly code: DependentProcessingCode;
  readonly exceptions: readonly NamedProcessingException[];
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function stop(code: DependentProcessingCode): DependentProcessingVerdict {
  return { run: false, code, exceptions: [] };
}

type RawException = { kind?: unknown; ref?: unknown; operation?: unknown };

/** Malformed exception JSON never admits anything (it is dropped). */
export function parseRestrictionExceptions(
  raw: unknown,
): RestrictionView['exceptions'] {
  if (!Array.isArray(raw)) return [];
  return (raw as RawException[]).flatMap((e) =>
    e &&
    typeof e.kind === 'string' &&
    (RESTRICTION_EXCEPTION_KINDS as readonly string[]).includes(e.kind) &&
    typeof e.ref === 'string' &&
    e.ref.length > 0 &&
    typeof e.operation === 'string' &&
    e.operation.length > 0
      ? [
          {
            kind: e.kind as RestrictionExceptionKind,
            ref: e.ref,
            operation: e.operation,
          },
        ]
      : [],
  );
}

/**
 * Pure FR-017 evaluation over the ACTIVE restrictions already read for one
 * subject. Each restriction is judged alone so an exception is least-privilege.
 */
export function evaluateRestrictions(
  restrictions: readonly RestrictionView[],
  processing: DependentProcessingDeclaration | null | undefined,
  at: Date,
): DependentProcessingVerdict {
  const active = restrictions.filter(
    (r) =>
      r.effectiveFrom.getTime() <= at.getTime() &&
      (r.liftedAt === null || at.getTime() < r.liftedAt.getTime()),
  );
  if (active.length === 0) {
    return { run: true, code: 'PRIVACY.DISPATCH.ADMITTED', exceptions: [] };
  }
  if (
    !processing ||
    processing.purpose.length === 0 ||
    processing.operation.length === 0 ||
    processing.dataClasses.length === 0
  ) {
    return stop('PRIVACY.PURPOSE.UNDECLARED');
  }
  const exceptions: NamedProcessingException[] = [];
  for (const r of active) {
    const verdict = restrictionBoundary([r], { ...processing, at });
    if (!verdict.proceed) return stop('PRIVACY.RESTRICTION.ACTIVE');
    if (verdict.exceptionRef) {
      const named = r.exceptions.find(
        (e) =>
          e.operation === processing.operation &&
          e.ref === verdict.exceptionRef,
      );
      if (!named) return stop('PRIVACY.RESTRICTION.ACTIVE');
      exceptions.push({
        source: 'RESTRICTION',
        kind: named.kind,
        ref: named.ref,
      });
    }
  }
  return { run: true, code: 'PRIVACY.DISPATCH.ADMITTED', exceptions };
}

@Injectable()
export class DependentProcessingGate {
  private readonly logger = new Logger(DependentProcessingGate.name);
  private readonly registry: readonly ConsentPurposeEntry[];

  constructor(
    private readonly prisma: PrismaService,
    private readonly consent: ConsentQueuedRecheckService,
    @Optional()
    @Inject(CONSENT_PURPOSE_REGISTRY)
    registry?: readonly ConsentPurposeEntry[],
  ) {
    this.registry = registry ?? APPROVED_CONSENT_PURPOSES;
  }

  /** Never throws: every failure is a closed stop verdict. */
  async check(
    item: DependentDispatchItem,
    at: Date = new Date(),
  ): Promise<DependentProcessingVerdict> {
    let verdict: DependentProcessingVerdict;
    try {
      verdict = await this.evaluate(item, at);
    } catch {
      verdict = stop('PRIVACY.GATE.LOOKUP_FAILED');
    }
    if (!verdict.run) {
      this.logger.log(
        `dependent_processing_skipped code=${verdict.code} channel=${item.channel}`,
      );
    } else if (verdict.exceptions.length > 0) {
      const kinds = verdict.exceptions.map((e) => e.kind).join(',');
      this.logger.log(
        `dependent_processing_excepted kinds=${kinds} channel=${item.channel}`,
      );
    }
    return verdict;
  }

  private async evaluate(
    item: DependentDispatchItem,
    at: Date,
  ): Promise<DependentProcessingVerdict> {
    const subject = item.subject;
    // OPEN QUESTION: a dispatch addressed only to a raw destination (phone
    // number with no subject identity) cannot be matched to a restriction.
    // It is admitted as SUBJECT_UNBOUND, an explicit and countable code.
    if (!subject) {
      return {
        run: true,
        code: 'PRIVACY.DISPATCH.SUBJECT_UNBOUND',
        exceptions: [],
      };
    }
    if (!item.tenantId) return stop('PRIVACY.SCOPE.UNRESOLVED');
    const restricted = UUID_RE.test(subject.subjectRef)
      ? evaluateRestrictions(
          await this.loadRestrictions(item.tenantId, subject, at),
          subject.processing,
          at,
        )
      : // subject_ref is a uuid column: a non-uuid subject has no row.
        {
          run: true,
          code: 'PRIVACY.DISPATCH.ADMITTED' as const,
          exceptions: [],
        };
    if (!restricted.run || !subject.consent) return restricted;
    const consented = await this.recheckConsent(
      item.tenantId,
      subject.organizationId ?? null,
      subject.consent,
      at,
    );
    if (!consented.run) return consented;
    return {
      run: true,
      code: 'PRIVACY.DISPATCH.ADMITTED',
      exceptions: [...restricted.exceptions, ...consented.exceptions],
    };
  }

  private async loadRestrictions(
    tenantId: string,
    subject: DependentDispatchSubject,
    at: Date,
  ): Promise<RestrictionView[]> {
    const org = subject.organizationId ?? null;
    const rows = await this.prisma.processing_restrictions.findMany({
      where: {
        tenant_id: tenantId,
        subject_ref: subject.subjectRef,
        effective_from: { lte: at },
        AND: [
          { OR: [{ lifted_at: null }, { lifted_at: { gt: at } }] },
          // Tenant-wide restrictions (no school) always apply; a school's
          // own restrictions apply to that school. Unknown school: all rows.
          ...(org
            ? [{ OR: [{ organization_id: org }, { organization_id: null }] }]
            : []),
        ],
      },
      select: {
        id: true,
        purpose: true,
        data_classes: true,
        effective_from: true,
        lifted_at: true,
        exceptions: true,
      },
      orderBy: { created_at: 'asc' },
      // Bounded read. A subject with more rows than this stops (fail closed).
      take: 101,
    });
    if (rows.length > 100) throw new Error('restriction read over bound');
    return rows.map((r) => ({
      id: r.id,
      purpose: r.purpose,
      dataClasses: r.data_classes,
      effectiveFrom: r.effective_from,
      liftedAt: r.lifted_at,
      exceptions: parseRestrictionExceptions(r.exceptions),
    }));
  }

  private async recheckConsent(
    tenantId: string,
    organizationId: string | null,
    consent: DependentConsentDeclaration,
    at: Date,
  ): Promise<DependentProcessingVerdict> {
    const entry = this.registry.find((e) => e.operation === consent.operation);
    if (
      !entry ||
      entry.purpose !== consent.purpose ||
      entry.audience !== consent.audience
    ) {
      return stop('CONSENT.PURPOSE.UNREGISTERED');
    }
    // The consent ledger is school-scoped: without the school captured at
    // enqueue the grant cannot be read under its own predicate.
    if (!organizationId) return stop('PRIVACY.SCOPE.UNRESOLVED');
    const verdict = await this.consent.recheck(
      { tenantId, organizationId },
      consent,
      at,
    );
    if (!verdict.run) return stop(verdict.code);
    if (verdict.basis === 'CONSENT') {
      return { run: true, code: 'PRIVACY.DISPATCH.ADMITTED', exceptions: [] };
    }
    // A lawful exception must be named; an unnamed one never admits.
    if (!verdict.exceptionRef) return stop('CONSENT.QUEUE.SCOPE_CHANGED');
    return {
      run: true,
      code: 'PRIVACY.DISPATCH.ADMITTED',
      exceptions: [
        {
          source: 'CONSENT',
          kind: 'LAWFUL_EXCEPTION',
          ref: verdict.exceptionRef,
        },
      ],
    };
  }
}
