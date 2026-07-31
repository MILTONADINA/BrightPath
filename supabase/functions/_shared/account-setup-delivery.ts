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
  email: string;
  role: string;
  frontendUrl: string;
  serviceKey: string;
}

export class AccountSetupDeliveryError extends Error {
  constructor(readonly stage: "link" | "delivery", message: string) {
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
      "Account setup redirect URL is unavailable",
    );
  }
  if (frontendUrl.protocol !== "https:" && frontendUrl.protocol !== "http:") {
    throw new AccountSetupDeliveryError(
      "link",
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
      "Account setup link generation failed",
    );
  }

  const actionLink = linkResult.data?.properties?.action_link;
  if (linkResult.error || !actionLink) {
    throw new AccountSetupDeliveryError(
      "link",
      "Account setup link generation failed",
    );
  }

  let sendResult: AccountSetupSendResult;
  try {
    sendResult = await client.functions.invoke("send-invitation-email", {
      headers: { Authorization: `Bearer ${params.serviceKey}` },
      body: {
        email,
        invitation_url: actionLink,
        role: params.role,
      },
    });
  } catch {
    throw new AccountSetupDeliveryError(
      "delivery",
      "Account setup email delivery failed",
    );
  }

  const acknowledgement = sendResult.data as {
    success?: boolean;
    simulation?: boolean;
  } | null;
  if (
    sendResult.error || acknowledgement?.success !== true ||
    acknowledgement.simulation === true
  ) {
    throw new AccountSetupDeliveryError(
      "delivery",
      "Account setup email delivery failed",
    );
  }
}

/**
 * Provisioning is successful only after secure setup delivery. Any generation
 * or delivery failure invokes the caller's resource-aware compensation before
 * the failure propagates to the per-row tally.
 */
export async function deliverAccountSetupOrRollback(
  client: AccountSetupDeliveryClient,
  params: AccountSetupDeliveryParams,
  rollback: () => Promise<void>,
): Promise<void> {
  try {
    await deliverAccountSetupLink(client, params);
  } catch (error) {
    await rollback();
    throw error;
  }
}
