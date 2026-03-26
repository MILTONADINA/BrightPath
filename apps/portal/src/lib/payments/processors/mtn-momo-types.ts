// MTN MoMo API Types
export interface MtnMomoConfig {
    subscriptionKey: string;
    apiUser: string;
    apiKey: string;
    environment: 'sandbox' | 'production';
    callbackUrl: string;
    targetEnvironment: string; // 'sandbox' or production country code
}

export interface MtnAuthResponse {
    access_token: string;
    token_type: string;
    expires_in: number;
}

export interface MtnPaymentRequest {
    amount: string;
    currency: string;
    externalId: string;
    payer: {
        partyIdType: 'MSISDN';
        partyId: string;
    };
    payerMessage: string;
    payeeNote: string;
}

export interface MtnPaymentResponse {
    referenceId: string;
}

export interface MtnPaymentStatus {
    amount: string;
    currency: string;
    financialTransactionId: string;
    externalId: string;
    payer: {
        partyIdType: string;
        partyId: string;
    };
    status: 'PENDING' | 'SUCCESSFUL' | 'FAILED';
    reason?: string;
}

export const MTN_ENDPOINTS = {
    sandbox: {
        base: 'https://sandbox.momodeveloper.mtn.com',
        collection: '/collection/v1_0',
    },
    production: {
        base: 'https://proxy.momoapi.mtn.com',
        collection: '/collection/v1_0',
    },
};
