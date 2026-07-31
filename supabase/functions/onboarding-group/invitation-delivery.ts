interface InvitationFunctionsClient {
  functions: {
    invoke: (
      name: string,
      options: {
        headers: Record<string, string>;
        body: Record<string, string>;
      },
    ) => Promise<{ data: unknown; error: unknown }>;
  };
}

interface PrincipalInvitation {
  email: string;
  token: string;
  schoolName: string;
  frontendUrl: string;
}

export interface InvitationDeliveryResult {
  delivered: boolean;
  error?: string;
}

/**
 * Dispatch a persisted principal invitation through the service-only sender.
 * supabase-js resolves nested-function failures as `{ error }`, so both that
 * channel and the sender's application-level success flag must be checked.
 */
export async function dispatchPrincipalInvitation(
  client: InvitationFunctionsClient,
  serviceKey: string,
  invitation: PrincipalInvitation,
): Promise<InvitationDeliveryResult> {
  const frontendUrl = invitation.frontendUrl.replace(/\/+$/, "");

  try {
    const { data, error } = await client.functions.invoke(
      "send-invitation-email",
      {
        headers: { Authorization: `Bearer ${serviceKey}` },
        body: {
          email: invitation.email.toLowerCase(),
          invitation_url: `${frontendUrl}/accept-invitation?token=${
            encodeURIComponent(invitation.token)
          }`,
          role: "principal",
          school_name: invitation.schoolName,
        },
      },
    );
    const acknowledged = data as { success?: boolean } | null;
    if (error || acknowledged?.success !== true) {
      return { delivered: false, error: "Invitation delivery failed" };
    }
    return { delivered: true };
  } catch {
    return { delivered: false, error: "Invitation delivery failed" };
  }
}
