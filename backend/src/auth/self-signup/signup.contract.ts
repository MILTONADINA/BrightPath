import type { Prisma } from '@prisma/client';
import type { SignupCrypto } from './signup-crypto.helper';
import type { SignupStore } from './signup.store';

export interface SignupDependencies {
  store: Pick<
    SignupStore,
    | 'charge'
    | 'reserve'
    | 'readEmail'
    | 'read'
    | 'readChallenge'
    | 'issue'
    | 'claim'
    | 'complete'
  >;
  provider: SignupProvider;
  mail: SignupMail;
  crypto: SignupCrypto;
  environment: () => Readonly<Record<string, string | undefined>>;
  floorMs?: number;
}

export type SignupAction = 'register' | 'confirm';
export type SignupState = 'creating' | 'pending' | 'confirming' | 'confirmed';
export interface SignupPolicy {
  version: string;
  challenge_ttl_seconds: number;
  registration_ttl_seconds: number;
  attempt_limit: number;
  resend_cooldown_seconds: number;
  window_seconds: number;
  register_address: number;
  register_mailbox: number;
  register_global: number;
  confirm_address: number;
  confirm_mailbox: number;
  confirm_global: number;
}
export interface SignupRegistration {
  id: string;
  email: string;
  subject_id: string;
  state: SignupState;
  policy_version: string;
  creation_digest: string | null;
  expires_at: Date;
  challenge_id: string | null;
  code_digest: string | null;
  code_expires_at: Date | null;
  issued_at: Date | null;
  attempts: number;
  verified_at: Date | null;
}
export interface SignupSql {
  query<T extends object>(statement: Prisma.Sql): Promise<T[]>;
}
export interface SignupDatabase {
  transaction<T>(run: (sql: SignupSql) => Promise<T>): Promise<T>;
}
export interface SignupSubject {
  id: string;
  email: string;
  confirmed: boolean;
}
/** Never adopt by email, return credentials, send provider mail or create a grant. */
export interface SignupProvider {
  create(input: { id: string; email: string; password: string }): Promise<void>;
  read(id: string): Promise<SignupSubject | null>;
  confirm(id: string): Promise<void>;
}
export interface SignupDeliverySource {
  challengeId: string;
  email: string;
  expiresAt: Date;
}
export interface SignupMail {
  send(source: SignupDeliverySource, code: string): Promise<void>;
}
export interface SignupBudgetSubjects {
  address: string;
  mailbox: string;
}
export interface SignupAccepted {
  accepted: true;
  challenge_id: string;
}
export const SELF_SIGNUP_RUNTIME = Symbol('SELF_SIGNUP_RUNTIME');
