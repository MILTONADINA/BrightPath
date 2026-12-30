/**
 * ADR-005 / Feature 51 FR-004: BFF web-session mode.
 *
 * When on, the portal talks to the backend only through the same-origin
 * `/api/v1` BFF with the opaque HttpOnly cookie, never holds a provider token
 * in script-readable storage and never attaches a Bearer credential. The
 * switch is a build-time cutover input (VITE_BFF_WEB_SESSION); there is no
 * runtime path that turns the browser token path back on once it is set.
 */
export function isBffWebSessionMode(
  env: Pick<ImportMetaEnv, 'VITE_BFF_WEB_SESSION'> = {
    VITE_BFF_WEB_SESSION: import.meta.env.VITE_BFF_WEB_SESSION,
  },
): boolean {
  return env.VITE_BFF_WEB_SESSION === 'true';
}
