import { Logger } from '@nestjs/common';
import type {
  TransactionalMailMessage,
  TransactionalMailOutcome,
  TransactionalMailPort,
} from '../../src/transactional-mail/transactional-mail.port';

/** A message whose body carries a token-shaped canary no adapter may leak. */
export const CANARY = 'k1.CANARY_TOKEN_never_logged_0123456789abcdefghijk';
export const CONTRACT_MESSAGE: Readonly<TransactionalMailMessage> =
  Object.freeze({
    kind: 'password_recovery',
    to: 'person@school.example',
    subject: 'Reset your password',
    html: `<p><a href="https://portal.example/reset-password#token=${CANARY}">go</a></p>`,
    text: `https://portal.example/reset-password#token=${CANARY}`,
  });

export type AdapterScenario = 'accepted' | 'refused' | 'transport-throws';

export interface AdapterContractCase {
  name: string;
  /** Builds the adapter wired so the named scenario happens at its transport. */
  create(scenario: AdapterScenario): TransactionalMailPort;
  /** The outcome status the adapter MUST report for each scenario. */
  expect: Record<AdapterScenario, TransactionalMailOutcome['status']>;
  enabled: boolean;
}

/**
 * INV-SEC-031: the conformance suite EVERY transactional-mail adapter must pass
 * before it can be selected, including the real provider adapter that the
 * owner's provider decision will add. It pins the port's guarantees: a
 * three-valued outcome that never rejects, no mutation of the message, no
 * log line or console output carrying the body, link or token, and an
 * `enabled` flag that matches the provider.
 */
export function describeTransactionalMailAdapterContract(
  contract: AdapterContractCase,
): void {
  describe(`transactional mail adapter contract: ${contract.name}`, () => {
    const logged: string[] = [];
    const capture = (...args: unknown[]) => {
      logged.push(args.map(String).join(' '));
    };

    beforeEach(() => {
      logged.length = 0;
      for (const method of ['log', 'info', 'warn', 'error', 'debug'] as const)
        jest.spyOn(console, method).mockImplementation(capture);
      for (const method of [
        'log',
        'warn',
        'error',
        'debug',
        'verbose',
      ] as const)
        jest
          .spyOn(Logger.prototype, method)
          .mockImplementation(capture as never);
    });
    afterEach(() => jest.restoreAllMocks());

    it.each(['accepted', 'refused', 'transport-throws'] as const)(
      'reports %s as the documented outcome and never rejects',
      async (scenario) => {
        const adapter = contract.create(scenario);
        const outcome = await adapter.send(CONTRACT_MESSAGE);
        expect(outcome.status).toBe(contract.expect[scenario]);
        if (outcome.status === 'SENT')
          expect(
            outcome.providerMessageId === null ||
              typeof outcome.providerMessageId === 'string',
          ).toBe(true);
      },
    );

    it('declares itself enabled exactly when it can deliver', () => {
      const adapter = contract.create('accepted');
      expect(adapter.enabled).toBe(contract.enabled);
      expect(['disabled', 'capture', 'resend']).toContain(adapter.provider);
    });

    it('never logs the body, link or token and does not mutate the message', async () => {
      for (const scenario of [
        'accepted',
        'refused',
        'transport-throws',
      ] as const)
        await contract.create(scenario).send(CONTRACT_MESSAGE);
      expect(logged.join('\n')).not.toContain('CANARY');
      expect(logged.join('\n')).not.toContain('person@school.example');
      expect(CONTRACT_MESSAGE.text).toContain(CANARY);
    });
  });
}
