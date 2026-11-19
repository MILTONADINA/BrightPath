import { WebSessionError } from "@/lib/api/auth/web-session";
import { INVITATION_ACTION_COPY } from "@/components/staff/invitation-actions/invitation-actions-model";
import { INVITATION_ACCEPT_REFUSAL, INVITATION_LINK_REFUSAL } from "./acceptInvitationHelpers";
import { normalizeInvitationToken, readFragmentToken } from "./accept-invitation/invitationToken";

export function readInvitationLink(location: { search: string; hash: string }, params: { token?: string }) {
  // Link parameters, in canonical form, live in the real history entry; the
  // combined router + window + history URL is scanned so a location stub or a
  // `?...#...` fold cannot hide the setup artifact or the invitation token.
  // Search/hash parameters are scanned as SEPARATE segments (joined with '&')
  // so one segment's value can never run into the next.
  const docHash = typeof document === "undefined" ? "" : document.URL.match(/#.*$/)?.[0] ?? "";
  const urlish = [
    location.search,
    location.hash,
    typeof window === "undefined" ? "" : `${window.location.search}${window.location.hash}`,
    docHash,
  ].join("&");
  const setupMatch = urlish.match(/purpose=setup&token=([A-Za-z0-9_-]{43})/);
  const setupToken = setupMatch ? setupMatch[1] : null;
  const rawPathToken = params.token ?? null;
  const tokenMatches = [...urlish.matchAll(/[?&#]token=([^&#]+)/g)].map(([, t]) => t);
  const rawLegacyToken =
    tokenMatches.find((t) => t !== setupToken && t.length >= 8) ??
    rawPathToken ??
    null;
  const fragmentToken = readFragmentToken(location.hash) ?? readFragmentToken(window.location.hash);
  const normalizedLegacy = normalizeInvitationToken(rawLegacyToken);
  const token96 = fragmentToken ?? normalizedLegacy;
  return { setupToken, rawPathToken, rawLegacyToken, fragmentToken, token96 };
}

export function isExpired(iso: string | null | undefined): boolean {
  return !!iso && new Date(iso) < new Date();
}

/** Stage-tagged, identity-opaque refusals; transport stays retry-worded. */
export function ceremonyError(stage: "setup" | "sign_in" | "accept", error: unknown): string {
  if (stage === "accept") return INVITATION_ACCEPT_REFUSAL;
  if (error instanceof WebSessionError) {
    if (stage === "setup") {
      return error.failure === "unavailable" || error.failure === "disabled"
        ? error.message
        : INVITATION_LINK_REFUSAL;
    }
    return error.message;
  }
  return INVITATION_ACTION_COPY.errors.transport;
}
