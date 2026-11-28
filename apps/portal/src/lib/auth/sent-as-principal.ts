import type { InternalAxiosRequestConfig } from "axios";
import { currentSessionHolderId, currentSignInGeneration, currentWebSessionPrincipal } from "@/lib/api/auth/web-session";

declare module "axios" {
  interface AxiosRequestConfig {
    /** The session holder's user id when this request was FIRST sent; null when none was known (cold start). */
    _sentAsUserId?: string | null;
  }
}

/**
 * Records whom a request is sent as, once, at its first send (lib/auth/terminal-unauthorized-handler.ts). A replay
 * (`_retry`) or a resend keeps the first stamp: it is the principal the caller asked for. The holder is the principal
 * whose cookie this browser holds, so a request sent while the state is `unavailable` (a lost or 5xx status answer)
 * is still stamped with it, never with null.
 */
export function stampSentAs(config: InternalAxiosRequestConfig): void {
  if (config._retry === true || config._sentAsUserId !== undefined) return;
  config._sentAsUserId = currentSessionHolderId();
}

/**
 * Feature 42 FR-018 / feature 21 FR-019: the request was sent as a principal and another one holds the session now.
 * A refresh rotates the CURRENT holder's cookie, so replaying the request would send P's request as Q; the original
 * 401 is returned instead and is not Q's revocation. Stamped null (no holder was known when it was sent: cold start
 * before the status answer, or a fenced session), whom it was sent as is unknown: once a sign-in has replaced the
 * session since its first send (`_signInGeneration`) it is refused too. With no holder now, never refused here.
 */
export function isSentAsAnotherPrincipal(config: InternalAxiosRequestConfig | undefined): boolean {
  const holder = currentWebSessionPrincipal()?.userId;
  const sentAs = config?._sentAsUserId;
  if (holder === undefined || sentAs === undefined) return false;
  if (sentAs !== null) return holder !== sentAs;
  const sentUnder = config?._signInGeneration;
  return typeof sentUnder === "number" && sentUnder !== currentSignInGeneration();
}
