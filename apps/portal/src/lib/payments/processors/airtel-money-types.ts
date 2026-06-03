// Airtel Money API Types
export interface AirtelMoneyConfig {
    clientId: string;
    clientSecret: string;
    environment: 'sandbox' | 'production';
    callbackUrl: string;
}

export interface AirtelAuthResponse {
    access_token: string;
    expires_in: number;
    token_type: string;
}

export interface AirtelPaymentRequest {
    phoneNumber: string;
    amount: number;
    reference: string;
    transactionId: string;
}

export interface AirtelPaymentResponse {
    data: {
        transaction: {
            airtel_money_id: string;
            id: string;
            status: string;
        };
    };
    status: {
        code: string;
        message: string;
        result_code: string;
        response_code: string;
        success: boolean;
    };
}

export interface AirtelCallback {
    transaction: {
        id: string;
        status_code: string;
        airtel_money_id: string;
        message: string;
    };
}

export const AIRTEL_ENDPOINTS = {
    sandbox: {
        auth: 'https://openapi.airtel.africa/auth/oauth2/token',
        payment: 'https://openapi.airtel.africa/standard/v1/disbursements',
        collection: 'https://openapi.airtel.africa/merchant/v1/payments',
    },
    production: {
        auth: 'https://openapi.airtel.africa/auth/oauth2/token',
        payment: 'https://openapi.airtel.africa/standard/v1/disbursements',
        collection: 'https://openapi.airtel.africa/merchant/v1/payments',
    },
};
