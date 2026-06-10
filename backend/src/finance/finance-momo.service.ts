import { Injectable } from '@nestjs/common';
import axios from 'axios';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';

type MoMoResult = {
  success: boolean;
  transaction_id?: string;
  error_message?: string;
  status: 'pending' | 'completed' | 'failed';
};

/**
 * MTN / Airtel mobile-money initiation — config-driven (gateway = 'mtn'|'airtel').
 * Reads the encrypted collection_url + api_key from the gateway settings and POSTs
 * the request-to-pay. Fully built; fails gracefully until credentials are supplied.
 */
@Injectable()
export class FinanceMomoService {
  constructor(private readonly gateways: FinanceGatewaySettingsService) {}

  async initiate(
    userId: string,
    gateway: 'mtn' | 'airtel',
    dto: { phone: string; amount: number; reference: string },
  ): Promise<MoMoResult> {
    const cfg = await this.gateways.get(userId, gateway);
    // envelope: intentional 200 — payment-initiation outcome is a domain
    // result ({success,status,error_message}) that clients poll/display;
    // a failed request-to-pay is data, not an HTTP transport error.
    if (!cfg || !cfg.is_enabled || !cfg.collection_url) {
      return {
        success: false,
        status: 'failed',
        error_message: 'Gateway not configured',
      };
    }
    try {
      const res = await axios.post(
        cfg.collection_url as string,
        {
          amount: dto.amount,
          phone: dto.phone,
          externalId: dto.reference,
          payerMessage: 'Fee payment',
        },
        {
          headers: {
            Authorization: `Bearer ${cfg.api_key as string}`,
            ...(cfg.subscription_key
              ? { 'Ocp-Apim-Subscription-Key': cfg.subscription_key as string }
              : {}),
          },
          timeout: 15000,
        },
      );
      const data = res.data as { transactionId?: string; reference?: string };
      return {
        success: true,
        status: 'pending',
        transaction_id: data.transactionId ?? data.reference ?? dto.reference,
      };
    } catch (e) {
      // envelope: intentional 200 — see note above (domain payment result).
      return {
        success: false,
        status: 'failed',
        error_message:
          (e as { message?: string })?.message ?? 'Initiation failed',
      };
    }
  }
}
