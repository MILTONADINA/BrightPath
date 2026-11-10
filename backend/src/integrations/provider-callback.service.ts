import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ProductionSignalService } from '../audit/production-signal.service';
import {
  findProviderOperationContract,
  PROVIDER_CALLBACK_CATALOGUE,
  PROVIDER_CALLBACK_CATALOGUE_TOKEN,
  resolveCallbackAdmission,
  type ProviderOperationContract,
} from './provider-callback-contract.helper';
import {
  NoProviderCallbackKeys,
  NoProviderCallbackProfile,
  PROVIDER_CALLBACK_KEY_PORT,
  PROVIDER_CALLBACK_PROFILE_PORT,
  type ProviderCallbackKeyPort,
  type ProviderCallbackProfilePort,
} from './provider-callback-receipt.helper';
import { verifyProviderCallback } from './provider-callback-verifier.helper';
import {
  isPrismaUniqueViolation,
  loadRoutingCandidates,
} from './provider-callback-routing.helper';
import { persistVerifiedCallback } from './provider-callback-receipt-store.helper';

export interface ProviderCallbackAck {
  status: number;
  body: { received: true; state: string; result: unknown };
}

/**
 * Feature 55 FR-001..FR-005 / US-55.1 - provider callback primitive.
 *
 * Order: admission (closed catalogue + migration-enabled contract row +
 * signed profile; public-route metadata is never consulted) -> raw-byte
 * verification with server-derived routing -> ONE transaction committing the
 * receipt, any reconciliation record and the audit fact -> acknowledgement.
 * Every verification failure is the same PROVIDER.CALLBACK.REJECTED; a store
 * failure is a retryable PROVIDER.CALLBACK.UNAVAILABLE, never a success ack.
 */
@Injectable()
export class ProviderCallbackService {
  private readonly logger = new Logger('ProviderCallback');
  private readonly catalogue: readonly ProviderOperationContract[];
  private readonly keys: ProviderCallbackKeyPort;
  private readonly profile: ProviderCallbackProfilePort;

  constructor(
    private readonly prisma: PrismaService,
    private readonly signals: ProductionSignalService,
    @Optional() @Inject(PROVIDER_CALLBACK_CATALOGUE_TOKEN) catalogue?: readonly ProviderOperationContract[],
    @Optional() @Inject(PROVIDER_CALLBACK_KEY_PORT) keys?: ProviderCallbackKeyPort,
    @Optional() @Inject(PROVIDER_CALLBACK_PROFILE_PORT) profile?: ProviderCallbackProfilePort,
  ) {
    this.catalogue = catalogue ?? PROVIDER_CALLBACK_CATALOGUE;
    this.keys = keys ?? new NoProviderCallbackKeys();
    this.profile = profile ?? new NoProviderCallbackProfile();
  }

  async receive(
    providerOperation: string,
    rawBody: unknown,
    headers: Record<string, string | string[] | undefined>,
    nowMs = Date.now(),
  ): Promise<ProviderCallbackAck> {
    const contract = await this.admit(providerOperation);
    const label = this.signalOperation(contract.providerOperation);

    const candidates = await loadRoutingCandidates(this.prisma, this.keys, contract);
    const verdict = verifyProviderCallback({ contract, rawBody, headers, candidates, nowMs });
    if (!verdict.ok) {
      // Internal reason code only; never body, signature, headers or IP.
      this.logger.warn(
        JSON.stringify({ event: 'provider.callback.rejected', operation: label, reason: verdict.reason }),
      );
      this.signals.record('provider_callback_total', { operation: label, outcome: 'rejected' });
      this.signals.record('auth_denial_total', { surface: 'callback' });
      if (verdict.reason === 'signature')
        this.signals.record('provider_callback_body_mutation_suspected_total', { operation: label });
      throw this.rejected();
    }

    const outcome = await this.persist(contract, verdict, rawBody as Buffer, nowMs);
    if (outcome.kind === 'replay') {
      this.logger.warn(
        JSON.stringify({ event: 'provider.callback.rejected', operation: label, reason: 'replay_nonce' }),
      );
      this.signals.record('provider_callback_total', { operation: label, outcome: 'rejected' });
      throw this.rejected();
    }
    this.signals.record('provider_callback_total', { operation: label, outcome: outcome.outcome });
    this.signals.record('provider_callback_ack_latency', { operation: label }, Math.max(0, Date.now() - nowMs));
    return { status: contract.acknowledgement.status, body: outcome.body };
  }

  private async admit(providerOperation: string): Promise<ProviderOperationContract> {
    const contract = findProviderOperationContract(this.catalogue, providerOperation);
    // Code-level disable answers before any database read (O-53-4).
    if (!contract || !contract.enabled) throw this.disabled();
    const profileAdmits = this.profile.admits(contract.providerOperation, contract.contractVersion);
    if (!profileAdmits) throw this.disabled();
    const row = await this.prisma.provider_operation_contracts.findUnique({
      where: {
        provider_operation_contract_version: {
          provider_operation: contract.providerOperation,
          contract_version: contract.contractVersion,
        },
      },
      select: { enabled: true },
    });
    const admission = resolveCallbackAdmission({
      contract,
      contractRowEnabled: row?.enabled === true,
      profileAdmits,
    });
    if (admission !== 'admitted') throw this.disabled();
    return contract;
  }

  private async persist(
    contract: ProviderOperationContract,
    verdict: Extract<ReturnType<typeof verifyProviderCallback>, { ok: true }>,
    rawBody: Buffer,
    nowMs: number,
  ) {
    const run = () =>
      this.prisma.$transaction((tx) =>
        persistVerifiedCallback(tx, contract, verdict, rawBody, new Date(nowMs)),
      );
    try {
      try {
        return await run();
      } catch (error) {
        // Concurrent identical delivery: the loser re-reads the winner's row.
        if (isPrismaUniqueViolation(error)) return await run();
        throw error;
      }
    } catch {
      this.signals.record('provider_callback_total', {
        operation: this.signalOperation(contract.providerOperation),
        outcome: 'unavailable',
      });
      throw new DomainException(
        ErrorCode.PROVIDER_CALLBACK_UNAVAILABLE,
        'Callback not accepted; retry later',
      );
    }
  }

  private signalOperation(op: string): string {
    return op === 'resend.email.delivery-status' || op === 'fixture.payment.settlement' ? op : 'other';
  }

  private rejected(): DomainException {
    return new DomainException(ErrorCode.PROVIDER_CALLBACK_REJECTED, 'Callback rejected');
  }

  private disabled(): DomainException {
    return new DomainException(ErrorCode.RELEASE_OPERATION_DISABLED, 'Operation is not enabled');
  }
}
