// Shared jest setup (referenced by BOTH the unit config in package.json and
// the e2e config in jest-e2e.json): polyfill a WebSocket global.
//
// auth.module.ts creates a Supabase client at module-init time, and
// @supabase/realtime-js's getWebSocketConstructor() THROWS if there is no
// WebSocket global — which crashes any suite that instantiates the Auth module
// (auth.module.spec, search.service.spec) or boots the full app (every e2e
// suite) before a single test runs.
//
// The CI runner is Node 20, which has no built-in WebSocket global (that
// landed as a stable global in Node 22); prod/local run Node 24, where the
// global exists, so this only bites in CI. The backend never opens a realtime
// channel during these tests (they exercise HTTP endpoints / DI wiring), so the
// constructor is never actually instantiated — a no-op stub is enough to let
// module init succeed without pulling in an extra dependency.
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
