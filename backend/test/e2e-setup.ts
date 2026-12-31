// The boot validation requires a dedicated event-feed cursor key (FR-005 /
// O-26-1). A test literal, used only when the caller's environment has none.
process.env.EVENT_FEED_CURSOR_SECRET ??=
  'e2e-event-feed-cursor-placeholder-32ch';

// E2E jest setup: polyfill a WebSocket global (dormant defence-in-depth).
//
// auth.module.ts creates a Supabase client at module-init time, and
// @supabase/realtime-js's getWebSocketConstructor() THROWS if there is no
// WebSocket global — which would crash every e2e suite before a single test
// runs (`app` ends up undefined → `app.close()` in afterAll then throws).
//
// CI now runs Node 24 (same as prod/local), which has a built-in WebSocket
// global, so this stub is normally a no-op. It is kept only as a guard in case
// the e2e job is ever pinned back to a Node < 22 runner: it lets module init
// succeed without pulling in an extra dependency. NOTE: do NOT wire this into
// the unit jest config — under Node < 22 the never-connecting stub makes
// @supabase/realtime-js retry-loop and starve the 2-worker unit run (it hung
// response-format.spec for 146s). The real fix is the Node 24 runner.
if (typeof (globalThis as { WebSocket?: unknown }).WebSocket === 'undefined') {
  class WebSocketStub {
    onopen: unknown = null;
    onclose: unknown = null;
    onmessage: unknown = null;
    onerror: unknown = null;
    readonly readyState = 3; // CLOSED
    close(): void {}
    send(): void {}
    addEventListener(): void {}
    removeEventListener(): void {}
  }
  (globalThis as { WebSocket?: unknown }).WebSocket = WebSocketStub;
}
