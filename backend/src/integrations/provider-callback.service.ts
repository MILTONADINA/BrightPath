import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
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
  callbackAcknowledged,
  callbackDisabled,
  callbackRejected,
  callbackUnavailable,
} from './provider-callback-outcome.helper';
import { isPrismaUniqueViolation } from './provider-callback-routing.helper';
import { persistVerifiedCallback } from './provider-callback-receipt-store.helper';
import { loadGovernedRoutingCandidates } from './governed-callback-routing.helper';
import {
  GOVERNED_CALLBACK_ROUTES,
  NO_GOVERNED_CALLBACK_ROUTES,
  type GovernedCallbackRoutes,
} from './governed-callback-routes.helper';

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
    @Optional()
    @Inject(PROVIDER_CALLBACK_CATALOGUE_TOKEN)
    catalogue?: readonly ProviderOperationContract[],
    @Optional()
    @Inject(PROVIDER_CALLBACK_KEY_PORT)
    keys?: ProviderCallbackKeyPort,
    @Optional()
    @Inject(PROVIDER_CALLBACK_PROFILE_PORT)
    profile?: ProviderCallbackProfilePort,
    @Optional()
    @Inject(GOVERNED_CALLBACK_ROUTES)
    private readonly governedRoutes?: GovernedCallbackRoutes,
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
    const candidates = await loadGovernedRoutingCandidates(
      this.prisma,
      this.keys,
      contract,
      this.governedRoutes ?? NO_GOVERNED_CALLBACK_ROUTES,
      headers,
    );
    const verdict = verifyProviderCallback({
      contract,
      rawBody,
      headers,
      candidates,
      nowMs,
    });
    if (!verdict.ok) {
      throw callbackRejected(
        this.logger,
        this.signals,
        providerOperation,
        verdict.reason,
      );
    }
    const outcome = await this.persist(
      contract,
      verdict,
      rawBody as Buffer,
      nowMs,
    );
    if (outcome.kind === 'replay') {
      throw callbackRejected(
        this.logger,
        this.signals,
        providerOperation,
        'replay_nonce',
      );
    }
    callbackAcknowledged(
      this.signals,
      providerOperation,
      outcome.outcome,
      nowMs,
    );
    return { status: contract.acknowledgement.status, body: outcome.body };
  }

  /** Code + profile admission only (no I/O): disabled answers before any read. */
  assertCodeAdmitted(providerOperation: string): ProviderOperationContract {
    const contract = findProviderOperationContract(
      this.catalogue,
      providerOperation,
    );
    if (!contract || !contract.enabled) throw callbackDisabled();
    if (
      !this.profile.admits(contract.providerOperation, contract.contractVersion)
    )
      throw callbackDisabled();
    return contract;
  }

  private async admit(
    providerOperation: string,
  ): Promise<ProviderOperationContract> {
    const contract = this.assertCodeAdmitted(providerOperation);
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
      profileAdmits: true, // asserted by assertCodeAdmitted
    });
    if (admission !== 'admitted') throw callbackDisabled();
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
        persistVerifiedCallback(
          tx,
          contract,
          verdict,
          rawBody,
          new Date(nowMs),
        ),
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
      throw callbackUnavailable(this.signals, contract.providerOperation);
    }
  }
}
