# Runbook: login outage

| | |
| --- | --- |
| Severity | SEV1 when no staff member can sign in during school hours; SEV2 when some can |
| Journeys | J1 first, then everything behind it |
| Alerts | A05 (login canary), A12 (429s), A13/A14 (BFF health, once emitted) |
| Governing text | ADR-005 (BFF session), `BFF_SESSION_STORAGE_SPEC.md` (HTTP request boundary), `AUTH-WEB-AC-009` |
| Last proven | not yet; first rehearsal is the tabletop in `../INCIDENT_TABLETOP.md` |

## The path a sign-in takes

```text
staff browser -> portal origin (static, Vercel)
              -> /api/* rewrite (same origin, before the SPA fallback)
              -> backend function (Vercel)
                   -> BFF routes /api/v1/auth/web-session/{login,current,csrf,refresh,logout}
                       -> Supabase Auth  /auth/v1/token   (password and refresh grants)
                       -> Postgres       bff_* tables     (sessions, attempts, events)
```

Every cookie request must carry the exact portal `Origin`, `Sec-Fetch-Site:
same-origin`, `Sec-Fetch-Mode: cors|same-origin` and `Sec-Fetch-Dest: empty`;
unsafe methods also need `X-BP-CSRF`. Missing signals fail closed. The cookie is
`__Host-bp_session` (`Secure`, `HttpOnly`, `Path=/`, no `Domain`), so it exists
only over HTTPS on the exact host.

## Confirm and classify

Do the three checks of `README.md` ("first five minutes"), then match the
**login request's** result (browser network tab, or the canary):

| Observation | Likely cause | Next |
| --- | --- | --- |
| Portal `/` is not 200 | portal deployment or domain problem | `BACKEND_5XX.md`, portal rollback |
| `/api/v1/health` returns HTML, 404 or the SPA | the `/api/:path*` rewrite is missing or points at the wrong backend (it must precede the SPA fallback) | check the portal Vercel configuration against the release receipt; roll the **portal** back |
| `/api/v1/health` is 5xx or times out | backend down | `BACKEND_5XX.md` |
| Login 503 with `"code":"RELEASE_AUTHORITY_UNAVAILABLE"` | the release envelope denies the operation | `RELEASE_ENVELOPE_503.md` |
| Login 503, message "Web session sign-in is disabled" | `BFF_WEB_SESSION_ENABLED` is not exactly `true` | confirm the variable *name and its presence* (never print the value) in the production environment; redeploy |
| Whole API 5xx right after a deploy, logs say `Invalid BFF web session configuration: <NAME>` | a `BFF_*` value is malformed; an enabled runtime refuses to start | fix the named variable or unset `BFF_WEB_SESSION_ENABLED`; redeploy. The message names the variable, never its value |
| Login 503 with a generic unavailability message (not the disabled message, not the envelope code) | provider transport failure or timeout (Supabase Auth outage, paused project) or the BFF store cannot reach Postgres. The BFF maps transport, timeout, rate-limit and malformed-response failures to generic unavailability | Supabase status page and project state; if paused or the pooler says tenant not found: `DATABASE_DOWN.md` |
| Login 401 for every valid account, health fine | the provider is rejecting the server's own key or URL (`SUPABASE_URL`, `BFF_PROVIDER_API_KEY` wrong, rotated or from another project) or the accounts were changed | compare the variable **names and the project they point at** with the release receipt, never print values; correct and redeploy |
| Login refused for every user (expect 403) | exact-origin mismatch (`BFF_PORTAL_ORIGIN` differs from the real host: domain change, preview URL) **or** a network that strips Fetch Metadata headers | try the same account on mobile data. Works there: a school proxy or filter is stripping `Sec-Fetch-*`; ask the school's IT to allow them, or sign in from another network meanwhile. Fails everywhere: fix the origin variable |
| Login 429 | the login route allows 5 requests a minute per client address and a whole school shares one address | ask staff to sign in one at a time for ten minutes; this is a design limit to raise in code (gap G6), never to bypass |
| Login succeeds, next call 401 or the page loops | cookie not kept (not HTTPS, a proxy stripping `Set-Cookie` on the rewrite, wrong host) or the session was revoked | browser devtools (cookie present? `Secure`, `HttpOnly`); run the canary; check for a recent revoke-all |
| Login 403 or 402 for one user only | live account rows: forced password change, MFA required, expired subscription | these are **by design** denials, not an outage; handle as support |
| Only one school network fails | filter, captive portal, or throttling by address | as the 403 row |

## Mitigate

1. **Restore the last known-good pair.** The portal and the backend must be
   rolled to a recorded pair (the release receipt lists both deployment ids and
   the commit). A portal older than the backend's contract fails in ways that
   look like login faults. Backend rollback rules are in `BACKEND_5XX.md` section
   "Roll back": never below the rollback floor, environment variables are not
   rolled back, crons revert.
2. **Disable cookie authentication** (kill switch, loses nothing else): remove
   `BFF_WEB_SESSION_ENABLED` and redeploy. The BFF routes answer 503, the intake
   becomes inert, and Bearer clients are unaffected. The portal then shows the
   explicit auth-unavailable state; staff use the paper fallback. **Do not**
   re-enable a browser-persisted provider session (ADR-005, "Migration and
   recovery").
3. **Revoke every session** when theft or a restore is possible. For all
   principals (verified on the production-matching engine against synthetic
   sessions; run as the table owner in the SQL editor):

   ```sql
   SELECT public.bff_revoke_all(user_id) FROM public.bff_session_principals;
   ```

   For one person: `SELECT public.bff_revoke_all('<user uuid>');`. Each call bumps
   the principal's epoch, revokes active and refreshing sessions, erases their
   credential envelopes and writes an `ALL_REVOKED` event. Everyone signs in
   again. There is no operator endpoint yet (gap G4).
4. **Provider outage**: wait for Supabase, tell the school the next update time,
   keep the paper fallback open. Nothing in the repository can sign staff in
   without the provider.

## Verify recovery

Canary green three times in a row; two real staff accounts sign in and load a
page; `GET /api/v1/auth/web-session/current` from a signed-in browser returns the
principal. Watch A05 and A13 for 30 minutes.

## Evidence to keep

`X-Request-Id` of three failing and three succeeding requests; the response
status and `code` of each; the network-tab headers with cookie and token values
removed; the Vercel log share links; the deployment ids before and after; the
Supabase status page entry if any; the times of the school's first and last
report.

## After

If the cause was configuration, add the variable name to the cutover checklist's
verification step. If it was the rate limit or a filtering proxy, record it in
`LB-34` (rate-limit calibration) and in the school's onboarding note.
