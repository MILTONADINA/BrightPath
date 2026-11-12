/**
 * Legacy invitation landing (/accept-invitation?token=...).
 *
 * O-21-2 / DC-3: the plaintext-token lookup and acceptance endpoints are
 * server-denied, so this page no longer calls them, creates an account or
 * signs anyone in. It forwards the link, query string unchanged and in memory
 * only (never stored or logged), to the identity acceptance page
 * /identity/accept (US-21.3, FR-019, FR-026), which shows either the one
 * acceptance or the one generic refusal. A legacy link's token does not match
 * the identity token shape, so it lands on that generic refusal.
 */
import { Navigate, useLocation } from "react-router-dom";

export const IDENTITY_ACCEPT_PATH = "/identity/accept";

export default function AcceptInvitation() {
  const { search } = useLocation();
  return <Navigate to={`${IDENTITY_ACCEPT_PATH}${search}`} replace />;
}
