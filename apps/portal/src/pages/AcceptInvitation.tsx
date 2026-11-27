/**
 * Invitation landing: `/accept#t=<token>` (feature 96 O-96-3, the link form
 * the backend emits) and the legacy forms `/accept-invitation?token=...` and
 * `/accept-invitation/<token>`.
 *
 * O-21-2 / DC-3: the plaintext-token lookup and acceptance endpoints are
 * server-denied, so this page calls nothing. It forwards the token, in memory
 * only and always in the URL fragment (never a query string, storage or a log),
 * to the identity acceptance page /identity/accept (US-21.3, FR-019, FR-026),
 * which accepts through POST /identity/invitations/accept or shows the one
 * generic refusal. A fragment is never sent to a server.
 */
import { Navigate, useLocation, useParams } from "react-router-dom";

export const IDENTITY_ACCEPT_PATH = "/identity/accept";

/** Token from `#t=`, then the legacy `?token=` query, then a `/:token` path. */
export function readInvitationLinkToken(
  hash: string,
  search: string,
  pathToken: string | undefined,
): string | null {
  const fromHash = new URLSearchParams(hash.replace(/^#/, "")).get("t");
  const fromQuery = new URLSearchParams(search).get("token");
  return fromHash || fromQuery || pathToken || null;
}

/**
 * The ACCOUNT_SETUP marker the emailed invitation link carries
 * (`#t=<token>&purpose=setup`). It is forwarded with the token: the accept page
 * needs it to run the BFF setup ceremony before sign-in and acceptance.
 */
function readInvitationLinkPurpose(hash: string): "setup" | null {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  return params.get("purpose") === "setup" ? "setup" : null;
}

export default function AcceptInvitation() {
  const { hash, search } = useLocation();
  const { token: pathToken } = useParams<{ token?: string }>();
  const token = readInvitationLinkToken(hash, search, pathToken);
  const purpose = readInvitationLinkPurpose(hash);
  const fragment = new URLSearchParams(token ? { t: token } : {});
  if (purpose) fragment.set("purpose", purpose);
  const target = token
    ? `${IDENTITY_ACCEPT_PATH}#${fragment.toString()}`
    : IDENTITY_ACCEPT_PATH;
  return <Navigate to={target} replace />;
}
