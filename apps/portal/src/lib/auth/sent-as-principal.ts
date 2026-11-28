import type { InternalAxiosRequestConfig } from "axios";
import { currentWebSessionPrincipal } from "@/lib/api/auth/web-session";

declare module "axios" {
  interface AxiosRequestConfig {
    /** The holder's user id when this request was FIRST sent; null when none was known yet (cold start). */
    _sentAsUserId?: string | null;
  }
}

/**
 * Records whom a request is sent as, once, at its first send (lib/auth/terminal-unauthorized-handler.ts). A replay
 * (`_retry`) or a resend keeps the first stamp: it is the principal the caller asked for.
 */
export function stampSentAs(config: InternalAxiosRequestConfig): void {
  if (config._retry === true || config._sentAsUserId !== undefined) return;
  config._sentAsUserId = currentWebSessionPrincipal()?.userId ?? null;
}

/**
 * Feature 42 FR-018 / feature 21 FR-019: the request was sent as a principal and another one holds the session now.
 * A refresh rotates the CURRENT holder's cookie, so replaying the request would send P's request as Q; the original
 * 401 is returned instead and is not Q's revocation. Unstamped or stamped null (sent before the status answer at
 * cold start), and with no holder now (a fenced or revoked session), it is not told apart: never refused here.
 */
export function isSentAsAnotherPrincipal(config: InternalAxiosRequestConfig | undefined): boolean {
  const sentAs = config?._sentAsUserId;
  if (typeof sentAs !== "string") return false;
  const holder = currentWebSessionPrincipal()?.userId;
  return holder !== undefined && holder !== sentAs;
}
