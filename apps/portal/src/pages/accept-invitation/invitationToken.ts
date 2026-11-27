import { useEffect } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

/**
 * Feature 96 O-96-3 (decided): the invitation link is `/accept#t=<token>`.
 * A URL fragment is never sent to any server by the browser (no access log,
 * no Referer, no proxy), so the portal reads the token here and posts it in a
 * request BODY only (POST /onboarding/invitation/preview and .../accept).
 *
 * The legacy forms `/accept-invitation?token=<token>` and
 * `/accept-invitation/<token>` keep working only as a fallback: the token is
 * moved into the fragment and the history entry is replaced, so it is never
 * re-sent in a path or query (the legacy path route is removed at the
 * OWNER-INVITE-001 cutover).
 */

/** Same shape the backend DTO accepts (Feature96InvitationPreviewDto). */
export const INVITATION_TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;

export const INVITATION_FRAGMENT_KEY = "t";

export function normalizeInvitationToken(
  raw: string | null | undefined,
): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  return INVITATION_TOKEN_PATTERN.test(trimmed) ? trimmed : null;
}

/** Read `t` from a fragment such as `#t=abc` (other fragment keys ignored). */
export function readFragmentToken(hash: string | null | undefined): string | null {
  if (!hash) return null;
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  return normalizeInvitationToken(params.get(INVITATION_FRAGMENT_KEY));
}

export function toInvitationFragment(token: string): string {
  return `#${INVITATION_FRAGMENT_KEY}=${token}`;
}

/** Remove the legacy `token` query parameter, keeping any other parameter. */
export function stripLegacyTokenQuery(search: string): string {
  const params = new URLSearchParams(search);
  params.delete("token");
  const rest = params.toString();
  return rest ? `?${rest}` : "";
}

/** Remove a trailing `/<token>` path segment from a legacy path-token URL. */
export function stripLegacyTokenPath(pathname: string, token: string): string {
  const suffix = `/${token}`;
  if (!pathname.endsWith(suffix)) return pathname;
  const stripped = pathname.slice(0, -suffix.length);
  return stripped || "/";
}

export interface LegacyTokenSource {
  pathToken: string | null;
  queryToken: string | null;
}

export function readLegacyToken(
  pathToken: string | null | undefined,
  search: string,
): LegacyTokenSource {
  return {
    pathToken: pathToken ?? null,
    queryToken: new URLSearchParams(search).get("token"),
  };
}

/**
 * The invitation token for this page, read from the fragment. When the page
 * was opened through a legacy path/query link, the URL is rewritten in place
 * (history replace) so the token only remains in the fragment.
 */
export function useInvitationFragmentToken(): string | null {
  const location = useLocation();
  const navigate = useNavigate();
  const params = useParams<{ token?: string }>();
  const { pathToken, queryToken } = readLegacyToken(params.token, location.search);
  const legacyRaw = pathToken ?? queryToken;
  const fragmentToken = readFragmentToken(location.hash);
  const legacyToken = normalizeInvitationToken(legacyRaw);

  useEffect(() => {
    if (!legacyRaw) return;
    const pathname = pathToken
      ? stripLegacyTokenPath(location.pathname, pathToken)
      : location.pathname;
    const token = fragmentToken ?? legacyToken;
    void navigate(
      {
        pathname,
        search: stripLegacyTokenQuery(location.search),
        hash: token ? toInvitationFragment(token) : "",
      },
      { replace: true },
    );
  }, [
    legacyRaw,
    pathToken,
    fragmentToken,
    legacyToken,
    location.pathname,
    location.search,
    navigate,
  ]);

  return fragmentToken ?? legacyToken;
}
