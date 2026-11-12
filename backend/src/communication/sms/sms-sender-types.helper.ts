/** Provider-facing types for SmsSenderService (extracted to keep it under cap). */
export interface SendSmsResult {
  success: boolean;
  messageId?: string;
  cost?: string;
  error?: string;
  /**
   * Feature 83 FR-008/FR-017: true when the dependent-processing gate stopped
   * this recipient before the provider send; `error` then holds the closed
   * gate code. A skipped recipient was never attempted.
   */
  skipped?: boolean;
}

export interface AfricasTalkingRecipient {
  number?: string;
  status?: string;
  messageId?: string;
  cost?: string;
}

export interface AfricasTalkingClient {
  SMS: {
    send: (options: {
      to: string[];
      message: string;
      from?: string;
    }) => Promise<{
      SMSMessageData: {
        Message: string;
        Recipients?: AfricasTalkingRecipient[];
      };
    }>;
  };
}
