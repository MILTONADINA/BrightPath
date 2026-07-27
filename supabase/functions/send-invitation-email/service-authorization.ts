export interface InvitationEmailCaller {
  kind: "service" | "user" | "error";
}

/**
 * Invitation payloads contain a body-supplied recipient and URL, so a verified
 * tenant user is still an unsafe direct caller: they could send BrightPath-
 * branded phishing mail to an arbitrary address. Only an internal service
 * caller that has already passed authorizeSendCaller may dispatch this email.
 */
export function isInvitationEmailServiceCaller(
  caller: InvitationEmailCaller,
): boolean {
  return caller.kind === "service";
}
