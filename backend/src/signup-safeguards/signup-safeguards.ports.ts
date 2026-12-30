import type { Prisma } from '@prisma/client';
import type { QueryResultRow } from 'pg';

/** Internal ports only. No HTTP route or school-session authority is created. */
export interface SignupSql {
  /** A tagged `Prisma.sql` statement (INV-SEC-033): SQL text is never built.
   * Every uuid and jsonb parameter is cast in the statement, because Prisma
   * sends a string as text. */
  query<R extends QueryResultRow>(
    statement: Prisma.Sql,
  ): Promise<{ rows: R[] }>;
}
export interface SignupDatabase {
  transaction<T>(work: (sql: SignupSql) => Promise<T>): Promise<T>;
}
export interface SignupIdentityPort {
  /** Keyed, domain-separated digest; never an unkeyed mailbox/IP hash. */
  digest(
    kind: 'address' | 'mailbox' | 'device' | 'school',
    value: string,
  ): string;
  /** Server-owned device handle, not a browser fingerprint or arbitrary header. */
  device(handle: string): Promise<string>;
  /** Live mailbox proof, bound to this registration, not email equality. */
  verifiedOwner(registrationId: string): Promise<{
    subjectId: string;
    mailboxDigest: string;
  }>;
  /** Server readback of a school already bound to this verified founder. */
  schoolBinding(registrationId: string): Promise<{
    tenantId: string;
    schoolId: string;
    schoolIdentity: string;
  }>;
}
export interface SignupDeliveryPort {
  /** Private delivery custody; never return the continuation in an HTTP reply. */
  deliver(input: {
    mailbox: string;
    continuation: string;
    expiresAt: Date;
  }): Promise<void>;
}
export interface SignupOperatorPort {
  /** Must check a live operator grant + fresh bound proof; labels are insufficient. */
  authorize(input: {
    actorId: string;
    reason: string;
    schoolDigest: string;
    mailboxDigest: string;
  }): Promise<void>;
}
export interface SignupPractice {
  practice: boolean;
  releaseRestricted: boolean;
}
export function assertSignupPractice(runtime: SignupPractice): void {
  if (!runtime.practice || runtime.releaseRestricted) {
    throw new Error('SIGNUP_SAFEGUARDS_PRACTICE_ONLY');
  }
}
export type SignupStep =
  'confirm_email' | 'school_details' | 'quote' | 'payment_pending' | 'complete';
export interface SignupCheckpoint {
  quoteRef: string | null;
  paymentAttemptRef: string | null;
}
export interface SignupTrialClaim {
  id: string;
  registration_id: string;
  school_digest: string;
  mailbox_digest: string;
  policy_version: string;
  sms_allowance: number;
  sms_used: number;
}
export interface SignupRegistration extends QueryResultRow {
  id: string;
  mailbox_digest: string;
  policy_version: string;
  subject_id: string | null;
  tenant_id: string | null;
  school_id: string | null;
  step: SignupStep;
  checkpoint: SignupCheckpoint;
  revision: number;
  expires_at: Date;
  status: 'pending' | 'expired';
}
export const SIGNUP_CONTINUATION_REPLY = Object.freeze({ accepted: true });
