// M-Pesa API Types
export interface MpesaConfig {
    consumerKey: string;
    consumerSecret: string;
    passkey: string;
    shortcode: string;
    environment: 'sandbox' | 'production';
    callbackUrl: string;
}

export interface MpesaSTKPushRequest {
    phoneNumber: string;
    amount: number;
    accountReference: string;
    transactionDesc: string;
}

export interface MpesaSTKPushResponse {
    MerchantRequestID: string;
    CheckoutRequestID: string;
    ResponseCode: string;
    ResponseDescription: string;
    CustomerMessage: string;
}

export interface MpesaCallbackMetadata {
    Item: Array<{
        Name: string;
        Value: string | number;
    }>;
}

export interface MpesaCallback {
    Body: {
        stkCallback: {
            MerchantRequestID: string;
            CheckoutRequestID: string;
            ResultCode: number;
            ResultDesc: string;
            CallbackMetadata?: MpesaCallbackMetadata;
        };
    };
}

export interface MpesaQueryRequest {
    BusinessShortCode: string;
    Password: string;
    Timestamp: string;
    CheckoutRequestID: string;
}

export interface MpesaQueryResponse {
    ResponseCode: string;
    ResponseDescription: string;
    MerchantRequestID: string;
    CheckoutRequestID: string;
    ResultCode: string;
    ResultDesc: string;
}

export interface MpesaAuthResponse {
    access_token: string;
    expires_in: string;
}

export interface PaymentStatus {
    status: 'pending' | 'completed' | 'failed' | 'cancelled';
    transactionId?: string;
    amount?: number;
    phoneNumber?: string;
    resultCode?: number;
    resultDesc?: string;
    mpesaReceiptNumber?: string;
}
