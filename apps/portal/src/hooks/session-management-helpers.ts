export interface Session {
  id: string;
  user_id: string;
  created_at: string;
  updated_at: string;
  // R57: the backend (GET /security/sessions/:id/details) emits last_active_at;
  // the prior last_activity_at was never populated for real sessions, so the
  // session pages read undefined -> format(new Date(undefined)) crashed.
  last_active_at: string;
  ip_address?: string;
  user_agent?: string;
  device_type?: "desktop" | "mobile" | "tablet" | "unknown";
  browser?: string;
  os?: string;
  location?: string;
  is_current: boolean;
}

export interface SessionSettings {
  idle_timeout_minutes: number;
  absolute_timeout_hours: number;
  remember_me_days: number;
  max_concurrent_sessions: number;
  require_2fa_after_days: number;
  enforcement?: {
    session_policy: boolean;
    notes?: string[];
  };
}

export const DEFAULT_SESSION_SETTINGS: SessionSettings = {
  idle_timeout_minutes: 30,
  absolute_timeout_hours: 24,
  remember_me_days: 30,
  max_concurrent_sessions: 5,
  require_2fa_after_days: 7,
  enforcement: { session_policy: false },
};

// ============================================
// Device Detection Utilities
// ============================================

export type SessionDeviceType = NonNullable<Session["device_type"]>;

export function parseUserAgent(ua?: string): { device: SessionDeviceType; browser: string; os: string } {
  if (!ua) return { device: "unknown", browser: "Unknown", os: "Unknown" };
  const match = <T extends string>(pairs: [RegExp, T][], fallback: T): T =>
    pairs.find(([re]) => re.test(ua))?.[1] ?? fallback;
  const device = match<SessionDeviceType>(
    [
      [/tablet|ipad/i, "tablet"],
      [/mobile|mobi|android|iphone/i, "mobile"],
      [/windows|macintosh|x11|cros|linux/i, "desktop"],
    ],
    "unknown",
  );
  // Edge/iOS UAs also contain "Chrome"/"Safari"; check the more specific token first.
  const browser = match(
    [[/edge/i, "Edge"], [/chrome/i, "Chrome"], [/firefox/i, "Firefox"], [/safari/i, "Safari"]],
    "Unknown",
  );
  const os = match(
    [[/windows/i, "Windows"], [/macintosh|mac os/i, "macOS"], [/android/i, "Android"], [/iphone|ipad/i, "iOS"], [/linux/i, "Linux"]],
    "Unknown",
  );
  return { device, browser, os };
}
