import { Inject, Injectable, Logger } from '@nestjs/common';

/** Injection tokens for the approval record and the (provider-side) sink. */
export const PRODUCT_ANALYTICS_APPROVAL = Symbol('PRODUCT_ANALYTICS_APPROVAL');
export const PRODUCT_ANALYTICS_SINK = Symbol('PRODUCT_ANALYTICS_SINK');

/**
 * One inventoried event. Every reference must be present for the event to count as
 * approved: purpose, lawful basis and withdrawal path, the minor/sensitive
 * assessment, pseudonymization and re-identification analysis, provider/transfer,
 * sampling and retention (BP-PRODUCT-ANALYTICS-001, FR-016).
 */
export interface ProductAnalyticsEventApproval {
  id: string;
  purpose: string;
  lawfulBasisRef: string;
  withdrawalRef: string;
  minorSensitiveAssessmentRef: string;
  pseudonymizationRef: string;
  providerTransferRef: string;
  samplingRef: string;
  retentionRef: string;
}

/** The approved, versioned event inventory. Nothing in code supplies one. */
export interface ProductAnalyticsApproval {
  version: string;
  killSwitchEngaged: boolean;
  events: readonly ProductAnalyticsEventApproval[];
}

export interface ProductAnalyticsApprovalSource {
  current(): Promise<ProductAnalyticsApproval | null>;
}

/** What the sink may receive: an event id and the approval version, no identifier. */
export interface ProductAnalyticsEnvelope {
  eventId: string;
  approvalVersion: string;
}

export interface ProductAnalyticsSink {
  record(envelope: ProductAnalyticsEnvelope): Promise<void>;
}

/** Facts about the subject of an event that can only remove permission. */
export interface ProductAnalyticsSubject {
  withdrawn?: boolean;
  minor?: boolean;
  sensitive?: boolean;
}

export type ProductAnalyticsDecision =
  | 'ALLOWED'
  | 'NO_APPROVAL'
  | 'KILL_SWITCH'
  | 'EVENT_NOT_INVENTORIED'
  | 'APPROVAL_INCOMPLETE'
  | 'WITHDRAWN'
  | 'MINOR'
  | 'SENSITIVE';

/** The default source: no approval exists, so analytics stay disabled. */
export class NoProductAnalyticsApproval implements ProductAnalyticsApprovalSource {
  current(): Promise<null> {
    return Promise.resolve(null);
  }
}

/** The default sink: discards the envelope; no provider is bound. */
export class NoProductAnalyticsSink implements ProductAnalyticsSink {
  async record(): Promise<void> {}
}

function complete(event: ProductAnalyticsEventApproval): boolean {
  return [
    event.id,
    event.purpose,
    event.lawfulBasisRef,
    event.withdrawalRef,
    event.minorSensitiveAssessmentRef,
    event.pseudonymizationRef,
    event.providerTransferRef,
    event.samplingRef,
    event.retentionRef,
  ].every((value) => typeof value === 'string' && value.trim().length > 0);
}

/**
 * FR-016 (BP-PRODUCT-ANALYTICS-001). Optional product analytics are disabled until
 * an approved, complete event inventory exists, and a withdrawn, minor or sensitive
 * subject is never emitted even then. No core transaction, authorization, audit,
 * support or safety path may depend on it: `emit` never throws and never reports
 * a failure to its caller, so absence, opt-out or a provider outage is not a user
 * failure.
 */
@Injectable()
export class ProductAnalyticsGate {
  private readonly logger = new Logger(ProductAnalyticsGate.name);

  constructor(
    @Inject(PRODUCT_ANALYTICS_APPROVAL)
    private readonly approvals: ProductAnalyticsApprovalSource,
    @Inject(PRODUCT_ANALYTICS_SINK)
    private readonly sink: ProductAnalyticsSink,
  ) {}

  async decide(
    eventId: string,
    subject: ProductAnalyticsSubject = {},
  ): Promise<{ decision: ProductAnalyticsDecision; version: string | null }> {
    const approval = await this.approvals.current();
    if (!approval) return { decision: 'NO_APPROVAL', version: null };
    const version = approval.version;
    if (approval.killSwitchEngaged) return { decision: 'KILL_SWITCH', version };
    const event = approval.events.find((entry) => entry.id === eventId);
    if (!event) return { decision: 'EVENT_NOT_INVENTORIED', version };
    if (!complete(event)) return { decision: 'APPROVAL_INCOMPLETE', version };
    if (subject.withdrawn) return { decision: 'WITHDRAWN', version };
    if (subject.minor) return { decision: 'MINOR', version };
    if (subject.sensitive) return { decision: 'SENSITIVE', version };
    return { decision: 'ALLOWED', version };
  }

  /** Best effort. Returns whether an envelope was handed to the sink. */
  async emit(
    eventId: string,
    subject: ProductAnalyticsSubject = {},
  ): Promise<boolean> {
    try {
      const { decision, version } = await this.decide(eventId, subject);
      if (decision !== 'ALLOWED' || version === null) return false;
      await this.sink.record({ eventId, approvalVersion: version });
      return true;
    } catch {
      this.logger.warn('Product analytics unavailable; outcome unaffected');
      return false;
    }
  }
}
