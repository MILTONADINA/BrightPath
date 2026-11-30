import { setCsrfProof } from "./csrf-proof";
import { parseSessionStatus, parseSignedIn, type BffHttpResult } from "./bff-session-http";

/**
 * ADR-005: a sign-in the server answered with a session AFTER a sign-out began is discarded (the tab never shows it),
 * but its Set-Cookie has landed, so the browser holds a live session nobody can see. This revokes it, and only it:
 * the status probe must report the very handle the sign-in answered (the handle-bound CSRF proof equals), so a
 * later sign-in or another tab's rotation that replaced the cookie is never revoked here.
 */
export async function revokeStaleSignIn(run: {
  result: BffHttpResult;
  ended: boolean;
  ending: Promise<unknown> | null;
  status: () => Promise<BffHttpResult>;
  logout: () => Promise<unknown>;
}): Promise<void> {
  // The sign-in answer may be the not-enabled shape (ADR-007 §7): parse it as a sign-in, the probe as a status.
  const answered = run.result.status === 200 ? parseSignedIn(run.result.body) : null;
  if (!answered || !run.ended) return;
  await run.ending?.catch(() => undefined);
  const probe = await run.status();
  const held = probe.status === 200 ? parseSessionStatus(probe.body) : null;
  if (!held || held.csrfToken !== answered.csrfToken) return;
  setCsrfProof(held.csrfToken);
  await run.logout();
}
