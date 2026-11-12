/**
 * Feature 42 FR-011 / FR-018 / US-42.5: state for BffSessionsPanel.
 * Holds only the allowlisted projection from bff-sessions-client.ts.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { BFF_COPY } from "@/lib/web-session/bff-session-types";
import type {
  BffSessionItem,
  BffSessionListResult,
  BffSessionRevokeResult,
  BffSessionsClient,
} from "@/lib/web-session/bff-sessions-client";

export type SessionsListPhase = "loading" | "ready" | "disabled" | "error";
export type SessionsEnded = null | "revoked" | "unconfirmed";

export interface SessionsMessage {
  severity: "success" | "info" | "warning" | "error";
  text: string;
}

export const SESSIONS_COPY = {
  listDisabled: "Your session list is not available right now. You can still sign out everywhere.",
  listError: "Your sessions could not be loaded. Try again.",
  listOffline: "You are offline. Reconnect to see your sessions.",
  listDenied: "You do not have permission to view sessions.",
  empty: "No other active sessions.",
  revoked: "That device has been signed out.",
  notFound: "That session was not found. It may have already ended.",
  oneDisabled: "Signing out a single device is not available right now.",
  allDisabled: "Signing out everywhere is not available right now.",
  unconfirmed: "We could not confirm the sign-out. Refresh the list to check.",
  denied: "You do not have permission to do this.",
  error: "Something went wrong. Try again.",
} as const;

function listFailure(result: Exclude<BffSessionListResult, { kind: "ok" }>): string {
  switch (result.kind) {
    case "reauth":
      return BFF_COPY.reauth;
    case "denied":
      return SESSIONS_COPY.listDenied;
    case "throttled":
      return BFF_COPY.throttled;
    case "disabled":
      return SESSIONS_COPY.listDisabled;
    case "unavailable":
      if (result.reason === "offline") return SESSIONS_COPY.listOffline;
      if (result.reason === "degraded") return BFF_COPY.degraded;
      return SESSIONS_COPY.listError;
  }
}

function revokeMessage(result: BffSessionRevokeResult, all: boolean): SessionsMessage {
  switch (result.outcome) {
    case "revoked":
      return { severity: "success", text: SESSIONS_COPY.revoked };
    case "not_found":
      return { severity: "warning", text: SESSIONS_COPY.notFound };
    case "disabled":
      return { severity: "info", text: all ? SESSIONS_COPY.allDisabled : SESSIONS_COPY.oneDisabled };
    case "unconfirmed":
      return { severity: "warning", text: SESSIONS_COPY.unconfirmed };
    case "denied":
      return { severity: "error", text: SESSIONS_COPY.denied };
    case "throttled":
      return { severity: "warning", text: BFF_COPY.throttled };
    default:
      return { severity: "error", text: SESSIONS_COPY.error };
  }
}

export function useBffSessions(client: BffSessionsClient) {
  const [items, setItems] = useState<BffSessionItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [phase, setPhase] = useState<SessionsListPhase>("loading");
  const [listMessage, setListMessage] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [busy, setBusy] = useState<"one" | "all" | null>(null);
  const [ended, setEnded] = useState<SessionsEnded>(null);
  const [message, setMessage] = useState<SessionsMessage | null>(null);
  const mounted = useRef(true);
  const busyRef = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const load = useCallback(
    async (cursor: string | null) => {
      if (cursor) setLoadingMore(true);
      else setPhase("loading");
      const result = await client.list({ cursor });
      if (!mounted.current) return;
      setLoadingMore(false);
      if (result.kind === "ok") {
        setItems((prior) => (cursor ? [...prior, ...result.page.items] : result.page.items));
        setNextCursor(result.page.nextCursor);
        setListMessage(null);
        setPhase("ready");
        return;
      }
      if (cursor) {
        setMessage({ severity: "error", text: listFailure(result) });
        return;
      }
      setItems([]);
      setNextCursor(null);
      setListMessage(listFailure(result));
      setPhase(result.kind === "disabled" ? "disabled" : "error");
    },
    [client],
  );

  useEffect(() => {
    void load(null);
  }, [load]);

  const finish = useCallback(
    (result: BffSessionRevokeResult, all: boolean) => {
      if (!mounted.current) return;
      busyRef.current = false;
      setBusy(null);
      if (result.sessionEnded) {
        // Content is locked: nothing of the prior list stays on screen.
        setItems([]);
        setNextCursor(null);
        setEnded(result.outcome === "unconfirmed" ? "unconfirmed" : "revoked");
        return;
      }
      setMessage(revokeMessage(result, all));
      if (result.outcome === "revoked" || result.outcome === "not_found") void load(null);
    },
    [load],
  );

  const revokeOne = useCallback(
    async (item: BffSessionItem) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setBusy("one");
      setMessage(null);
      finish(await client.revoke(item), false);
    },
    [client, finish],
  );

  const revokeAll = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy("all");
    setMessage(null);
    finish(await client.revokeAll(), true);
  }, [client, finish]);

  return {
    items,
    nextCursor,
    phase,
    listMessage,
    loadingMore,
    busy,
    ended,
    message,
    reload: () => void load(null),
    loadMore: () => (nextCursor ? void load(nextCursor) : undefined),
    revokeOne,
    revokeAll,
    dismissMessage: () => setMessage(null),
  };
}
