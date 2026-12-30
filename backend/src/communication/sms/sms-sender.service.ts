import { Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EntitlementsService } from '../../entitlements/entitlements.service';
import { SmsRecipient } from './sms-recipients.service';
import type { SmsDispatchContext } from './sms-dispatch-governance.helper';
import {
  AfricasTalkingSmsAdapter,
  createAfricasTalkingClientFromEnv,
} from './sms-provider-adapter';
import type {
  AfricasTalkingClient,
  SmsProviderAdapter,
} from './sms-provider-adapter';
import { admitSms, SmsProviderGate } from './sms-provider-decision-gate.helper';
import { CommunicationProviderAdmissionService } from '../communication-provider-admission.service';
import { DependentProcessingGate } from '../../privacy-rights/dependent-processing-gate.helper';
import type { SendSmsResult } from './sms-sender-types.helper';
export type { SendSmsResult } from './sms-sender-types.helper';
import {
  withSmsBudgetLock,
  type DirectSmsDispatch,
  type SmsEffectState,
} from './sms-budget-lock.helper';
import { dispatchDirectSms } from './sms-sender-dispatch.helper';

@Injectable()
export class SmsSenderService {
  private readonly logger = new Logger(SmsSenderService.name);
  africastalking: AfricasTalkingClient | null =
    createAfricasTalkingClientFromEnv();
  private readonly admission: CommunicationProviderAdmissionService;
  constructor(
    private prisma: PrismaService,
    private readonly entitlements: EntitlementsService,
    private readonly privacyGate: DependentProcessingGate,
    private readonly gate?: SmsProviderGate,
    @Optional() admission?: CommunicationProviderAdmissionService,
  ) {
    // FR-015: fail-closed even where a module has not registered the service.
    this.admission =
      admission ?? new CommunicationProviderAdmissionService(prisma);
  }

  /** The configured provider behind the adapter interface; null when none is configured. */
  outboundAdapter(): SmsProviderAdapter | null {
    return this.africastalking
      ? new AfricasTalkingSmsAdapter(this.africastalking)
      : null;
  }

  /** FR-023: a tenant's direct send runs under its budget row lock (sms-budget-lock.helper.ts). */
  async sendSms(
    recipients: SmsRecipient[],
    message: string,
    senderId?: string,
    tenantId?: string,
    dispatchContext?: SmsDispatchContext,
    organizationId?: string | null,
  ): Promise<SendSmsResult[]> {
    // FR-022 / feature 73 FR-017: an installed provider SDK must not open an
    // ungoverned send path. Admitted before the budget lock so a refusal
    // (PROVIDER.OPERATION.NOT_ADMITTED / PROVIDER.EVIDENCE.STALE) is thrown to the
    // caller and never reported as an unavailable budget.
    await admitSms(this.gate, this.africastalking, tenantId, dispatchContext);
    const state: SmsEffectState = { effected: false };
    const args = {
      recipients,
      message,
      senderId,
      dispatchContext,
      organizationId,
      state,
    };
    if (!tenantId) return this.dispatch({ ...args, budgetClient: this.prisma });
    return withSmsBudgetLock<SendSmsResult[]>(
      this.prisma,
      tenantId,
      state,
      (error) => recipients.map(() => ({ success: false, error })),
      (tx) => this.dispatch({ ...args, tenantId, budgetClient: tx }),
    );
  }

  private dispatch(
    d: DirectSmsDispatch<SmsRecipient, SmsDispatchContext>,
  ): Promise<SendSmsResult[]> {
    return dispatchDirectSms(
      {
        prisma: this.prisma,
        logger: this.logger,
        africastalking: this.africastalking,
        admission: this.admission,
        privacyGate: this.privacyGate,
        entitlements: this.entitlements,
      },
      d,
    );
  }
}
