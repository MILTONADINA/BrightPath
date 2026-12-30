import { Logger } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  AuthAbuseBudgetService,
  type BudgetCharge,
  type ChargeOutcome,
} from './auth-abuse-budget.service';
import { CEREMONY_HASH_KEY_VARIABLE } from './ceremony-lifetimes.config';
import { normalizeBudgetIdentifier } from '../common/session-custody/budget-identifier.helper';
import {
  recordCharge,
  releaseCharges,
  type BudgetRank,
} from '../common/session-custody/budget-ledger.helper';
import { recordBudgetRefusal } from '../common/session-custody/budget-refusal-signal.helper';
import type { ProductionSignalService } from '../audit/production-signal.service';
import { LOGIN_IDENTIFIER_CEILING_MULTIPLIER } from '../common/session-custody/login-budget.helper';

/**
 * FR-002 / US-05.2 / O-05-3 (J-C10, J-C22): durable, stateless route budgets
 * for the BFF password sign-in, charged BEFORE the provider password call.
 *
 * Three budgets, all configuration (no code defaults, FR-013 style):
 *   AUTH_PASSWORD_LOGIN_IDENTIFIER_LIMIT / _IDENTIFIER_WINDOW_SECONDS  per submitted identifier
 *   AUTH_PASSWORD_LOGIN_SOURCE_LIMIT     / _SOURCE_WINDOW_SECONDS      per source address
 *   AUTH_PASSWORD_LOGIN_GLOBAL_LIMIT     / _GLOBAL_WINDOW_SECONDS      one global ceiling
 * Planning values (D3-SESSION-NAT-BUDGETS, until LB-34 measures them) live in
 * the env template only: 5/900 s, 60/60 s, 300/60 s.
 *
 * CTO-LOGIN-BUDGET-001: AUTH_PASSWORD_LOGIN_IDENTIFIER_LIMIT is the strict
 * budget per (identifier, source address) pair; the identifier-only ceiling
 * across all addresses is LOGIN_IDENTIFIER_CEILING_MULTIPLIER times it (5 ->
 * 100 per 15 min). Charges run narrow to wide (pair, source, ceiling, global)
 * and stop at the first refusal; a refused attempt gives back every wider
 * counter an earlier guard charged, and a successful sign-in gives back all
 * of them (INV-SEC-123). So an anonymous third party naming a victim exhausts
 * only its own (victim, address) pair.
 *
 * The identifier and the source address reach storage only as keyed hashes
 * (AuthAbuseBudgetService). Budgets hold counters only: an exhausted budget
 * answers one generic 429, never disables an account and never ends sessions. Missing config or
 * a budget-store failure is degraded (the same generic throttle) and raises
 * an alert; it is never "no limit" and the error is never swallowed.
 */
export interface PasswordLoginBudgetConfig {
  identifierLimit: number;
  identifierWindowSeconds: number;
  sourceLimit: number;
  sourceWindowSeconds: number;
  globalLimit: number;
  globalWindowSeconds: number;
  /** Raw keyed-hash key (AUTH_CEREMONY_HASH_KEY). Never serialize. */
  hashKey: Buffer;
}

export type PasswordLoginBudgetConfigResult =
  | { ok: true; config: PasswordLoginBudgetConfig }
  | { ok: false; invalid: readonly string[] };

type Env = Readonly<Record<string, string | undefined>>;

const POSITIVE_INT = /^[1-9][0-9]{0,8}$/;
const BASE64URL = /^[A-Za-z0-9_-]+$/;
const MIN_KEY_BYTES = 32;

export const PASSWORD_LOGIN_BUDGET_VARIABLES = [
  'AUTH_PASSWORD_LOGIN_IDENTIFIER_LIMIT',
  'AUTH_PASSWORD_LOGIN_IDENTIFIER_WINDOW_SECONDS',
  'AUTH_PASSWORD_LOGIN_SOURCE_LIMIT',
  'AUTH_PASSWORD_LOGIN_SOURCE_WINDOW_SECONDS',
  'AUTH_PASSWORD_LOGIN_GLOBAL_LIMIT',
  'AUTH_PASSWORD_LOGIN_GLOBAL_WINDOW_SECONDS',
] as const;

type BudgetVariable = (typeof PASSWORD_LOGIN_BUDGET_VARIABLES)[number];

export function loadPasswordLoginBudgetConfig(
  env: Env,
): PasswordLoginBudgetConfigResult {
  const bad: string[] = [];
  const int = (name: BudgetVariable): number => {
    const raw = env[name];
    if (raw === undefined || !POSITIVE_INT.test(raw)) {
      bad.push(name);
      return 0;
    }
    return Number(raw);
  };
  const rawKey = env[CEREMONY_HASH_KEY_VARIABLE];
  let hashKey = Buffer.alloc(0);
  if (rawKey === undefined || !BASE64URL.test(rawKey)) {
    bad.push(CEREMONY_HASH_KEY_VARIABLE);
  } else {
    hashKey = Buffer.from(rawKey, 'base64url');
    if (hashKey.length < MIN_KEY_BYTES) bad.push(CEREMONY_HASH_KEY_VARIABLE);
  }
  const config: PasswordLoginBudgetConfig = {
    identifierLimit: int('AUTH_PASSWORD_LOGIN_IDENTIFIER_LIMIT'),
    identifierWindowSeconds: int(
      'AUTH_PASSWORD_LOGIN_IDENTIFIER_WINDOW_SECONDS',
    ),
    sourceLimit: int('AUTH_PASSWORD_LOGIN_SOURCE_LIMIT'),
    sourceWindowSeconds: int('AUTH_PASSWORD_LOGIN_SOURCE_WINDOW_SECONDS'),
    globalLimit: int('AUTH_PASSWORD_LOGIN_GLOBAL_LIMIT'),
    globalWindowSeconds: int('AUTH_PASSWORD_LOGIN_GLOBAL_WINDOW_SECONDS'),
    hashKey,
  };
  // INV-SEC-123: a source rate at or above the global rate lets one address
  // spend the whole platform ceiling; that is unconfigured (fails closed).
  if (
    bad.length === 0 &&
    BigInt(config.sourceLimit) * BigInt(config.globalWindowSeconds) >=
      BigInt(config.globalLimit) * BigInt(config.sourceWindowSeconds)
  ) {
    bad.push('AUTH_PASSWORD_LOGIN_SOURCE_LIMIT');
  }
  if (bad.length > 0) return { ok: false, invalid: bad };
  return { ok: true, config: Object.freeze(config) };
}

/** Rank of each charge in {@link passwordLoginCharges}, narrow to wide. */
export const PASSWORD_LOGIN_CHARGE_RANKS: readonly BudgetRank[] = [
  'pair',
  'address',
  'ceiling',
  'global',
];

/**
 * Budget charges for one attempt, NARROW TO WIDE (INV-SEC-123). The clear
 * values are hashed downstream.
 */
export function passwordLoginCharges(
  config: PasswordLoginBudgetConfig,
  identifier: unknown,
  source: string,
): BudgetCharge[] {
  // Keyed lookup only: the identifier is never stored, logged or linked.
  const subject =
    typeof identifier === 'string' ? normalizeBudgetIdentifier(identifier) : '';
  return [
    {
      scope: 'password-login:pair',
      subject: `${subject}\u0000${source}`,
      limit: config.identifierLimit,
      windowSeconds: config.identifierWindowSeconds,
    },
    {
      scope: 'password-login:source',
      subject: source,
      limit: config.sourceLimit,
      windowSeconds: config.sourceWindowSeconds,
    },
    {
      scope: 'password-login:identifier-ceiling',
      subject,
      limit: config.identifierLimit * LOGIN_IDENTIFIER_CEILING_MULTIPLIER,
      windowSeconds: config.identifierWindowSeconds,
    },
    {
      scope: 'password-login:global',
      subject: '',
      limit: config.globalLimit,
      windowSeconds: config.globalWindowSeconds,
    },
  ];
}

/** The single generic throttle answer: exhaustion and degradation look alike. */
export function passwordLoginThrottled(): DomainException {
  return new DomainException(
    ErrorCode.AUTH_CEREMONY_BUDGET_EXHAUSTED,
    'Too many sign-in attempts. Try again later.',
  );
}

export const PASSWORD_LOGIN_BUDGET_ALERT =
  'auth.password_login.budget_degraded';
/** Names the refusing ceiling only; never an identifier, address or digest. */
export const PASSWORD_LOGIN_BUDGET_REFUSED =
  'auth.password_login.budget_refused';

/**
 * Charges every password-login budget. Resolves when the attempt may reach
 * the provider; otherwise throws the generic 429. Never fails open.
 */
export class PasswordLoginBudget {
  private readonly logger = new Logger('PasswordLoginBudget');

  constructor(
    private readonly budgets: Pick<
      AuthAbuseBudgetService,
      'chargeOrdered' | 'release'
    >,
    private readonly configResult: PasswordLoginBudgetConfigResult,
    private readonly signals?: Pick<ProductionSignalService, 'record'>,
  ) {}

  static fromPrisma(
    prisma: PrismaService,
    env: Env,
    signals?: Pick<ProductionSignalService, 'record'>,
  ): PasswordLoginBudget {
    return new PasswordLoginBudget(
      new AuthAbuseBudgetService(prisma),
      loadPasswordLoginBudgetConfig(env),
      signals,
    );
  }

  /**
   * `req` carries the request-scoped ledger shared with the global login
   * budget guard; `res` receives the true Retry-After of a refusal.
   */
  async admit(
    identifier: unknown,
    source: string,
    req: object = {},
    res?: { setHeader?: (name: string, value: string) => unknown },
  ): Promise<void> {
    if (!this.configResult.ok) {
      // Variable NAMES only; never a value, identifier or address.
      this.logger.error(
        `${PASSWORD_LOGIN_BUDGET_ALERT} reason=config invalid=${this.configResult.invalid.join(',')}`,
      );
      throw passwordLoginThrottled();
    }
    const config = this.configResult.config;
    let outcome: ChargeOutcome;
    try {
      outcome = await this.budgets.chargeOrdered(
        config,
        passwordLoginCharges(config, identifier, source),
      );
    } catch {
      // Store failure: conservative generic throttling plus an alert. The
      // error is handled (converted), not swallowed into "no limit".
      this.logger.error(`${PASSWORD_LOGIN_BUDGET_ALERT} reason=store`);
      throw passwordLoginThrottled();
    }
    for (const [i, ticket] of outcome.tickets.entries()) {
      recordCharge(req, {
        rank: PASSWORD_LOGIN_CHARGE_RANKS[i],
        release: () => this.budgets.release([ticket]),
      });
    }
    if (!outcome.allowed) {
      const refusedRank: BudgetRank =
        outcome.refusedAt === null
          ? 'pair'
          : PASSWORD_LOGIN_CHARGE_RANKS[outcome.refusedAt];
      if (outcome.retryAfterSeconds !== null) {
        res?.setHeader?.('Retry-After', String(outcome.retryAfterSeconds));
      }
      // Hand back what earlier guards charged beyond the refusing counter.
      await releaseCharges(req, refusedRank);
      recordBudgetRefusal(this.signals, refusedRank);
      this.logger.warn(
        `${PASSWORD_LOGIN_BUDGET_REFUSED} ceiling=${refusedRank}`,
      );
      throw passwordLoginThrottled();
    }
  }
}
