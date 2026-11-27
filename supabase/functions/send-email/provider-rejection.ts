export interface DefiniteEmailProviderRejection {
  status: 502;
  body: { success: false; error: string };
}

export interface EmailProviderRejection {
  retryable: boolean;
  status: 502 | 503;
  body: { success: false; retryable: boolean; error: string };
}

/** Explicit 408/429/5xx responses prove no acceptance but invite a retry. */
export function emailProviderRejection(
  provider: "Resend" | "SendGrid",
  providerStatus: number,
): EmailProviderRejection {
  const retryable = providerStatus === 408 || providerStatus === 429 ||
    providerStatus >= 500;
  return {
    retryable,
    status: retryable ? 503 : 502,
    body: {
      success: false,
      retryable,
      error: `${provider} rejected the email request`,
    },
  };
}

/** A received non-2xx response proves the provider rejected this attempt. */
export function definiteEmailProviderRejection(
  provider: "Resend" | "SendGrid" | "AWS SES",
): DefiniteEmailProviderRejection {
  return {
    status: 502,
    body: {
      success: false,
      error: `${provider} rejected the email request`,
    },
  };
}

/** AWS SDK 4xx responses are definite rejections; transport/5xx errors are not. */
export function definiteSesRejection(
  error: unknown,
): DefiniteEmailProviderRejection | null {
  const status = error && typeof error === "object" && "$metadata" in error
    ? (error as { $metadata?: { httpStatusCode?: unknown } }).$metadata
      ?.httpStatusCode
    : undefined;
  return typeof status === "number" && status >= 400 && status < 500
    ? definiteEmailProviderRejection("AWS SES")
    : null;
}
