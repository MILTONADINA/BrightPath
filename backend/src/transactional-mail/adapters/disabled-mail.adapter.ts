import type {
  TransactionalMailOutcome,
  TransactionalMailPort,
} from '../transactional-mail.port';

/** The default: no provider is enabled, so nothing is ever sent or simulated. */
export class DisabledMailAdapter implements TransactionalMailPort {
  readonly provider = 'disabled' as const;
  readonly enabled = false;

  send(): Promise<TransactionalMailOutcome> {
    return Promise.resolve({ status: 'DISABLED' });
  }
}
