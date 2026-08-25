export interface AccountSetupLinkResult {
  data: {
    properties: { action_link?: string | null } | null;
  } | null;
  error: unknown;
}

export interface AccountSetupSendResult {
  data: unknown;
  error: unknown;
}

export interface AccountSetupDeliveryClient {
  auth: {
    admin: {
      generateLink(params: {
        type: "recovery";
        email: string;
        options: { redirectTo: string };
      }): PromiseLike<AccountSetupLinkResult>;
    };
  };
  functions: {
    invoke(
      name: string,
      options: {
        headers: Record<string, string>;
        body: Record<string, string>;
      },
    ): PromiseLike<AccountSetupSendResult>;
  };
}

export interface AccountSetupDeliveryParams {
  accountId: string;
  tenantId: string;
  email: string;
  role: string;
  frontendUrl: string;
  serviceKey: string;
}

export class AccountSetupDeliveryError extends Error {
  constructor(
    readonly stage: "link" | "delivery",
    readonly certainty: "definite" | "in_doubt",
    message: string,
  ) {
    super(message);
    this.name = "AccountSetupDeliveryError";
  }
}

/**
 * Generate a supported Supabase recovery action link for an already-created
 * account and dispatch it through the service-only invitation mailer.
 * Simulation is not delivery: callers must compensate the account instead of
 * reporting a stranded user as successfully provisioned.
 */
export async function deliverAccountSetupLink(
  client: AccountSetupDeliveryClient,
  params: AccountSetupDeliveryParams,
): Promise<void> {
  if (!params.serviceKey) {
    throw new AccountSetupDeliveryError(
      "delivery",
      "definite",
      "Account setup service credential is unavailable",
    );
  }

  const email = params.email.trim().toLowerCase();
  let frontendUrl: URL;
  try {
    frontendUrl = new URL(params.frontendUrl);
  } catch {
    throw new AccountSetupDeliveryError(
      "link",
      "definite",
      "Account setup redirect URL is unavailable",
    );
  }
  if (frontendUrl.protocol !== "https:" && frontendUrl.protocol !== "http:") {
    throw new AccountSetupDeliveryError(
      "link",
      "definite",
      "Account setup redirect URL is unavailable",
    );
  }
  const redirectTo = `${frontendUrl.href.replace(/\/+$/, "")}/reset-password`;
  let linkResult: AccountSetupLinkResult;
  try {
    linkResult = await client.auth.admin.generateLink({
      type: "recovery",
      email,
      options: { redirectTo },
    });
  } catch {
    throw new AccountSetupDeliveryError(
      "link",
      "definite",
      "Account setup link generation failed",
    );
  }

  const actionLink = linkResult.data?.properties?.action_link;
  if (linkResult.error || !actionLink) {
    throw new AccountSetupDeliveryError(
      "link",
      "definite",
      "Account setup link generation failed",
    );
  }

  let sendResult: AccountSetupSendResult;
  try {
    sendResult = await client.functions.invoke("send-invitation-email", {
      body: {
        tenant_id: params.tenantId,
        email,
        invitation_url: actionLink,
        role: params.role,
      },
      headers: {
        Authorization: `Bearer ${params.serviceKey}`,
        "x-idempotency-key": `account-setup:${params.accountId}`,
      },
    });
  } catch {
    throw new AccountSetupDeliveryError(
      "delivery",
      "in_doubt",
      "Account setup email delivery failed",
    );
  }

  const acknowledgement = sendResult.data as {
    success?: boolean;
    simulation?: boolean;
    in_doubt?: boolean;
  } | null;
  if (sendResult.error) {
    throw new AccountSetupDeliveryError(
      "delivery",
      await deliveryFailureCertainty(sendResult.error),
      "Account setup email delivery failed",
    );
  }
  if (
    acknowledgement?.success !== true || acknowledgement.simulation === true
  ) {
    throw new AccountSetupDeliveryError(
      "delivery",
      acknowledgement?.in_doubt === true || acknowledgement === null
        ? "in_doubt"
        : "definite",
      "Account setup email delivery failed",
    );
  }
}

export async function deliveryFailureCertainty(
  error: unknown,
): Promise<"definite" | "in_doubt"> {
  if (!error || typeof error !== "object" || !("context" in error)) {
    // A nested invocation transport error may occur after the mailer/provider
    // accepted the request. Without an HTTP response, deletion is unsafe.
    return "in_doubt";
  }
  const context = (error as { context?: unknown }).context;
  if (!(context instanceof Response)) return "in_doubt";
  if (context.status === 409) return "in_doubt";
  // These statuses are emitted before provider acceptance (validation/auth/
  // configuration) or after an explicit provider rejection (502).
  if ([400, 401, 403, 422, 502].includes(context.status)) return "definite";
  // A nested delivery can return 503 after the provider accepted but its replay
  // completion write failed. Availability status alone cannot prove non-send.
  if (context.status === 503) return "in_doubt";
  return "in_doubt";
}

/**
 * Provisioning is successful only after secure setup delivery. Compensate only
 * failures proven to precede provider acceptance. An ambiguous response keeps
 * the account and its durable replay reservation intact for reconciliation.
 */
export async function deliverAccountSetupOrRollback(
  client: AccountSetupDeliveryClient,
  params: AccountSetupDeliveryParams,
  rollback: () => Promise<void>,
): Promise<void> {
  try {
    await deliverAccountSetupLink(client, params);
  } catch (error) {
    if (
      error instanceof AccountSetupDeliveryError &&
      error.certainty === "definite"
    ) {
      await rollback();
    }
    throw error;
  }
}
